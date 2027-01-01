"""End-to-end run of امشي مع الأغلبية: 3 phones, choices, refresh, live answers after choosing, vote bars, everyone alone."""
import os
import re
import subprocess

from playwright.sync_api import expect, sync_playwright

PG = ["psql", "-h", os.environ.get("PGHOST", "/tmp/pg"), "-p", os.environ.get("PGPORT", "54329"),
      "-U", os.environ.get("PGUSER", "postgres"), "-d", os.environ.get("E2E_DB", "qeshta_e2e"), "-tAc"]
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
OUT = os.environ.get("E2E_SHOTS", "/tmp/qeshta-shots")
os.makedirs(OUT, exist_ok=True)
BASE = "http://localhost:5173"


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


def ok(label):
    print("ok -", label, flush=True)


# The testers-only switch is covered by supabase/tests/majority.test.sql. Here guests host,
# so the game is opened for this database only. Two questions in the starter pack, no spare final.
sql("update game_types set is_enabled = true where id = 'majority'")
for prompt in ("أحسن مشروب في الشتا؟", "أحلى وقت في اليوم؟"):
    sql(f"""with q as (
       insert into questions(game_type, prompt, difficulty, status, options, pack_id)
       select 'majority', '{prompt}', 'easy', 'published', '["شاي","قهوة","سحلب","كاكاو"]',
              (select id from question_packs where name = 'امشي مع الأغلبية – الدفعة الأولى') returning id)
       insert into private_answer_keys(question_id) select id from q""")

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name):
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ar",
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        expected = ("websocket", "realtime", "status of 400")
        page.on("console", lambda m: m.type == "error" and not any(x in m.text.lower() for x in expected)
                and errors.append(f"{name} console: {m.text}"))
        return page

    host, g1, g2 = phone("host"), phone("g1"), phone("g2")

    host.goto(BASE)
    host.get_by_placeholder("مثلًا: يحيى").fill("هند")
    host.get_by_role("button", name="الصورة قشطة").click()
    host.get_by_role("button", name="يلا نلعب").click()
    host.get_by_role("button", name="لمّ الشلة").click()
    host.get_by_role("button", name="امشي مع الأغلبية").first.click()
    host.get_by_role("button", name="يلا بينا").click()
    host.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    code = host.url.rsplit("/", 1)[1]
    for page, name, avatar in ((g1, "سارة", "طعمية"), (g2, "عمر", "شاي صعيدي")):
        page.goto(f"{BASE}/r/{code}")
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button", name=f"الصورة {avatar}").click()
        page.get_by_role("button", name="احفظ وادخل اللعبة").click()
        expect(page.get_by_text("مستنيين الكبير يبدأ")).to_be_visible()
    expect(host.get_by_text("(3/20)")).to_be_visible(timeout=10_000)
    ok(f"room {code} created for امشي مع الأغلبية; two guests joined")

    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    for pg in (host, g1, g2):
        expect(pg.get_by_role("radio")).to_have_count(4, timeout=10_000)
        expect(pg.get_by_role("button", name="ثبّت اختياري")).to_be_disabled()
    order = [host.get_by_role("radio").nth(i).inner_text() for i in range(4)]
    assert order == [g1.get_by_role("radio").nth(i).inner_text() for i in range(4)], "same option order for everyone"
    expect(host.get_by_text("السؤال 1 من 2")).to_be_visible()
    ok("4 options in the same order on every phone; sending needs a choice")

    # g2 picks, refreshes: the choice survives as a draft (not sent).
    g2.get_by_role("radio", name="قهوة").click()
    expect(g2.get_by_role("radio", name="قهوة")).to_have_attribute("aria-checked", "true")
    g2.wait_for_timeout(600)
    g2.reload()
    expect(g2.get_by_role("radio", name="قهوة")).to_have_attribute("aria-checked", "true", timeout=10_000)
    ok("a picked option survives a refresh as a draft")

    host.get_by_role("radio", name="شاي").click()
    host.get_by_role("button", name="قيمة 2", exact=True).click()
    host.screenshot(path=f"{OUT}/majority-01-question.png")
    host.get_by_role("button", name="ثبّت اختياري").click()
    expect(host.get_by_role("region", name="الإجابات لحد دلوقتي").get_by_text("هند")).to_be_visible(timeout=10_000)
    g1.get_by_role("radio", name="سحلب").click()
    g1.get_by_role("radio", name="شاي").click()
    g1.get_by_role("button", name="ثبّت اختياري").click()
    live = g1.get_by_role("region", name="الإجابات لحد دلوقتي")
    expect(live.get_by_text("2/3")).to_be_visible(timeout=10_000)
    expect(live.get_by_text("هند")).to_be_visible()
    expect(g2.get_by_text("هند")).to_have_count(0)
    host.screenshot(path=f"{OUT}/majority-02-waiting.png")
    ok("after sending: live choices of everyone who answered; players still choosing see none")

    g2.get_by_role("button", name="ثبّت اختياري").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=10_000)
    bars = host.get_by_role("list", name="الأصوات").get_by_role("listitem")
    expect(bars).to_have_count(4)
    expect(bars.first).to_have_attribute("aria-label", re.compile(r"^شاي: 2 .*الأغلبية"))
    expect(host.get_by_text("خالف تُعرف 😎")).to_have_count(1)
    expect(g2.locator('li[aria-current="true"]').get_by_text("خالف تُعرف 😎")).to_be_visible()
    expect(host.locator('li[aria-current="true"] [aria-label="2 نقطة"]')).to_be_visible()
    expect(host.get_by_role("button", name=re.compile("تعديل حكم"))).to_have_count(0)
    host.wait_for_timeout(900)
    host.screenshot(path=f"{OUT}/majority-03-reveal.png", full_page=True)
    ok("reveal: tea wins with 2, the host's pick 2 pays, the lone coffee gets «خالف تُعرف», no host review")

    g1.reload()
    expect(g1.get_by_role("list", name="الأصوات")).to_be_visible(timeout=10_000)
    ok("a refresh lands back on the reveal")

    host.get_by_role("button", name="شوف الترتيب").click()
    host.get_by_role("button", name="عاللي بعده").click()
    for pg, choice in ((host, "شاي"), (g1, "قهوة"), (g2, "سحلب")):
        expect(pg.get_by_role("radio")).to_have_count(4, timeout=10_000)
        pg.get_by_role("radio", name=choice).click()
        pg.get_by_role("button", name="ثبّت اختياري").click()
    expect(host.get_by_text("كل واحد في حتة! محدش كسب المرة دي")).to_be_visible(timeout=10_000)
    expect(host.get_by_text("الأغلبية 👑")).to_have_count(0)
    expect(host.get_by_text("خالف تُعرف 😎")).to_have_count(0)
    host.screenshot(path=f"{OUT}/majority-04-all-alone.png", full_page=True)
    ok("everyone alone: nobody wins, no crowns, no «alone» tags")

    host.get_by_role("button", name="شوف الترتيب").click()
    host.get_by_role("button", name=re.compile("مين كسب؟|سؤال الحسم")).click()
    expect(g1.get_by_text(re.compile("هند")).first).to_be_visible(timeout=10_000)
    g1.screenshot(path=f"{OUT}/majority-05-final.png")
    ok("no spare question: straight to the final standings")

    assert not errors, errors
    ok("no page errors")
    browser.close()
print("ALL MAJORITY E2E CHECKS PASSED")
