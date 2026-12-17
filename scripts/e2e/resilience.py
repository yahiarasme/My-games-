"""Resilience e2e: closing the whole browser, coming back by code, weak 3G, offline through a deadline,
and an answer that arrives too late on a slow link."""
import re
import shutil
import subprocess
import sys
import time

import os
PG = ["psql", "-h", os.environ.get("PGHOST", "/tmp/pg"), "-p", os.environ.get("PGPORT", "54329"),
      "-U", os.environ.get("PGUSER", "postgres"), "-d", os.environ.get("E2E_DB", "lamma_e2e"), "-tAc"]
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
SHOTS_DIR = os.environ.get("E2E_SHOTS", "/tmp/lamma-shots")
os.makedirs(SHOTS_DIR, exist_ok=True)
from playwright.sync_api import expect, sync_playwright

BASE = "http://localhost:5173"
PROFILE = os.path.join(SHOTS_DIR, "g1-profile")
results = []


def sql(q):
    return subprocess.check_output(
        PG + [q], text=True
    ).strip()


def ok(label):
    results.append(label)
    print("ok -", label, flush=True)


def weak(ctx, page, latency_ms, down_kbps, up_kbps):
    cdp = ctx.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.emulateNetworkConditions", {
        "offline": False, "latency": latency_ms,
        "downloadThroughput": down_kbps * 1024 / 8, "uploadThroughput": up_kbps * 1024 / 8,
    })
    return cdp


shutil.rmtree(PROFILE, ignore_errors=True)
VIEW = dict(viewport={"width": 390, "height": 844}, locale="ar", is_mobile=True, has_touch=True)

with sync_playwright() as p:
    chrome = dict(executable_path=CHROME, args=["--no-sandbox"])
    browser = p.chromium.launch(**chrome)

    hctx = browser.new_context(**VIEW); host = hctx.new_page()
    g2ctx = browser.new_context(**VIEW); g2 = g2ctx.new_page()

    def open_g1():
        ctx = p.chromium.launch_persistent_context(PROFILE, **chrome, **VIEW)
        return ctx, (ctx.pages[0] if ctx.pages else ctx.new_page())

    g1ctx, g1 = open_g1()

    # Setup: host creates, g1 joins by link, g2 joins on a weak 3G link.
    host.goto(BASE)
    host.get_by_placeholder("مثلًا: يحيى").fill("هند")
    host.get_by_role("button", name="الصورة قشطة").click()
    host.get_by_role("button", name="يلا نلعب").click()
    host.get_by_role("button", name="استضف لعبة").click()
    host.get_by_role("button", name="الأقرب صح").first.click()
    host.get_by_role("button", name="3 جولات").click()
    host.get_by_role("button", name="20 ث").click()
    host.get_by_role("button", name="أنشئ غرفة").click()
    host.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    code = host.url.rsplit("/", 1)[1]

    g1.goto(f"{BASE}/r/{code}")
    g1.get_by_placeholder("مثلًا: يحيى").fill("سارة")
    g1.get_by_role("button", name="احفظ وادخل اللعبة").click()
    expect(g1.get_by_text("بانتظار المضيف ليبدأ اللعبة")).to_be_visible(timeout=10_000)

    g2.goto(f"{BASE}/r/{code}")  # load the app normally, then degrade the link
    weak(g2ctx, g2, latency_ms=1200, down_kbps=400, up_kbps=150)
    g2.get_by_placeholder("مثلًا: يحيى").fill("عمر")
    t0 = time.time()
    g2.get_by_role("button", name="احفظ وادخل اللعبة").click()
    expect(g2.get_by_text("بانتظار المضيف ليبدأ اللعبة")).to_be_visible(timeout=30_000)
    ok(f"weak 3G (1.2 s latency, 400 kbps): joined in {time.time() - t0:.1f}s")

    expect(host.get_by_text("(3/20)")).to_be_visible(timeout=15_000)
    time.sleep(1)
    host.get_by_role("button", name=re.compile("ابدأ")).click()
    for pg in (host, g1):
        expect(pg.get_by_text("الجولة 1 من 3")).to_be_visible(timeout=10_000)
    t0 = time.time()
    expect(g2.get_by_text("الجولة 1 من 3")).to_be_visible(timeout=20_000)
    ok(f"weak 3G player saw the question {time.time() - t0:.1f}s after the others")

    # A) Close the WHOLE browser mid-round with a typed draft, reopen from the room link.
    g1.locator("#answer").fill("1234")
    g1.get_by_role("button", name="قيمة 3", exact=True).click()
    time.sleep(0.5)
    g1ctx.close()
    time.sleep(2)
    g1ctx, g1 = open_g1()
    g1.goto(f"{BASE}/r/{code}")
    expect(g1.get_by_text("الجولة 1 من 3")).to_be_visible(timeout=10_000)
    expect(g1.locator("#answer")).to_have_value("1234")
    ok("browser fully closed and reopened: same player, typed draft restored")
    g1.get_by_role("button", name="أرسل الإجابة").click()
    expect(g1.get_by_role("button", name="وصلت إجابتك ✓")).to_be_visible(timeout=10_000)

    # Weak player submits; confirmation must arrive despite latency.
    g2.locator("#answer").fill("500")
    g2.get_by_role("button", name="قيمة 3", exact=True).click()
    t0 = time.time()
    g2.get_by_role("button", name="أرسل الإجابة").click()
    expect(g2.get_by_role("button", name="وصلت إجابتك ✓")).to_be_visible(timeout=30_000)
    ok(f"weak 3G submit confirmed in {time.time() - t0:.1f}s")
    host.locator("#answer").fill("700")
    host.get_by_role("button", name="قيمة 3", exact=True).click()
    host.get_by_role("button", name="أرسل الإجابة").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة الجولة 1 من 3")).to_be_visible(timeout=30_000)
    ok("all three see round 1 results, including the weak link")

    # B) Round 2: g1 answers, closes the browser, comes back via the HOME page + code.
    host.get_by_role("button", name="التالي", exact=True).click()
    host.get_by_role("button", name="الجولة التالية").click()
    expect(g1.get_by_text("الجولة 2 من 3")).to_be_visible(timeout=10_000)
    g1.locator("#answer").fill("42")
    g1.get_by_role("button", name="قيمة 2", exact=True).click()
    g1.get_by_role("button", name="أرسل الإجابة").click()
    expect(g1.get_by_role("button", name="وصلت إجابتك ✓")).to_be_visible(timeout=10_000)
    g1ctx.close()
    g1ctx, g1 = open_g1()
    g1.goto(BASE)
    g1.get_by_role("button", name="انضم لغرفة").click()
    g1.get_by_placeholder("ABC234").fill(code)
    g1.get_by_role("button", name="انضم للغرفة").click()
    expect(g1.get_by_role("button", name="وصلت إجابتك ✓")).to_be_visible(timeout=10_000)
    players = sql(f"select count(*) from players p join rooms r on r.id=p.room_id where r.code='{code}'")
    assert players == "3", players
    ok("back via home page + code: same player, answer still confirmed, no duplicate player (3 total)")

    # C) Weak player goes fully offline through the deadline, then returns.
    expect(g2.get_by_text("الجولة 2 من 3")).to_be_visible(timeout=20_000)
    g2ctx.set_offline(True)
    host.locator("#answer").fill("43")
    host.get_by_role("button", name="قيمة 2", exact=True).click()
    host.get_by_role("button", name="أرسل الإجابة").click()
    sql(f"update rounds set deadline_at = now() - interval '3 seconds' from rooms m where m.id = rounds.room_id and m.code='{code}' and round_number=2")
    expect(host.get_by_text("نتيجة الجولة 2 من 3")).to_be_visible(timeout=15_000)
    expect(g2.get_by_text("لا يوجد اتصال بالإنترنت", exact=False)).to_be_visible(timeout=10_000)
    g2.screenshot(path=f"{SHOTS_DIR}/r-offline.png")
    host.get_by_role("button", name="التالي", exact=True).click()
    host.get_by_role("button", name="الجولة التالية").click()
    time.sleep(2)
    g2ctx.set_offline(False)
    t0 = time.time()
    expect(g2.get_by_text("الجولة 3 من 3")).to_be_visible(timeout=30_000)
    ok(f"offline through a deadline + next round: caught up to the current round {time.time() - t0:.1f}s after reconnecting")

    expect(g2.get_by_role("button", name="قيمة 1، مستخدمة")).to_be_disabled()
    expect(g2.get_by_role("button", name="قيمة 2", exact=True)).to_have_attribute("aria-pressed", "true")

    # D) Answer sent on a very slow link that lands after deadline + grace.
    # The request itself reaches the server 4 s later; the deadline is 1 s away (+1 s grace).
    open(os.environ.get("E2E_DELAY_FILE", "/tmp/lamma-delay-submit-ms"), "w").write("4000")
    sql(f"update rounds set deadline_at = now() + interval '1 second' from rooms m where m.id = rounds.room_id and m.code='{code}' and round_number=3")
    g2.locator("#answer").fill("9")
    g2.get_by_role("button", name="أرسل الإجابة").click()
    # Either the question screen says it arrived too late, or the results screen (if the round
    # revealed first) tells the player their answer did not arrive.
    expect(g2.get_by_text("انتهى وقت الجولة قبل وصول إجابتك", exact=False)
           .or_(g2.get_by_text("لم نتأكد بعد من وصول إجابتك", exact=False))
           .or_(g2.locator('li[aria-current="true"]').get_by_text("لم يُجب"))).to_be_visible(timeout=30_000)
    g2.screenshot(path=f"{SHOTS_DIR}/r-late.png")
    os.remove(os.environ.get("E2E_DELAY_FILE", "/tmp/lamma-delay-submit-ms"))
    late = sql(f"select count(*) from submissions s join rounds r on r.id=s.round_id join rooms m on m.id=r.room_id where m.code='{code}' and r.round_number=3 and s.raw_answer='9'")
    assert late == "0", late
    ok("answer arriving after deadline + 1 s grace is rejected and the player is told why")
    expect(g2.get_by_text("نتيجة الجولة 3 من 3")).to_be_visible(timeout=30_000)
    ok("slow player still lands on the results")

    browser.close()
    g1ctx.close()

print(f"RESILIENCE PASSED ({len(results)} checks)")
