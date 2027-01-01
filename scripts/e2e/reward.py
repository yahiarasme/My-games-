"""Fakka match reward end to end: one full match, then the confirmed receipt on the results screen.

Real SQL behind the stand-in, 3 human guests, rollout switches on for this database only (earning and
dispatch). The delivery worker is run by hand the way pg_cron runs it. Needs VITE_FAKKA=on in
.env.local. Run after scripts/e2e/reset-db.sh.
"""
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


sql("update game_types set is_enabled = true where id = 'common'")
sql("""with q as (
   insert into questions(game_type, prompt, difficulty, status, options, pack_id)
   select 'common', 'إيه المشترك بين الكلمات دي؟', 'easy', 'published', '["تفاح","موز","برتقال","عنب"]',
          (select id from question_packs where name = 'طلّع المشترك – الدفعة الأولى') returning id)
   insert into private_answer_keys(question_id, accepted_answers)
   select id, '[{"answer":"فاكهة","aliases":["فواكه"]}]'::jsonb from q""")
sql("update app_private.shop_rollout set enabled = true")
sql("update app_private.match_rollout set earning = true, dispatch = true")

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name):
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ar",
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        expected = ("websocket", "realtime", "status of 400", "status of 404")
        page.on("console", lambda m: m.type == "error" and not any(x in m.text.lower() for x in expected)
                and errors.append(f"{name} console: {m.text}"))
        return page

    host, g1, g2 = phone("host"), phone("g1"), phone("g2")
    host.goto(BASE)
    host.get_by_placeholder("مثلًا: يحيى").fill("هند")
    host.get_by_role("button", name="الصورة قشطة").click()
    host.get_by_role("button", name="يلا نلعب").click()
    host.get_by_role("button", name="لمّ الشلة").click()
    host.get_by_role("button", name="طلّع المشترك").first.click()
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
    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    for pg in (host, g1, g2):
        expect(pg.locator("#answer")).to_be_visible(timeout=10_000)
        pg.locator("#answer").fill("فاكهة")
        pg.get_by_role("button", name="ابعت").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=10_000)
    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    host.get_by_role("button", name=re.compile("مين كسب؟|سؤال الحسم")).click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("بنحسب مكافأتك")).to_be_visible(timeout=15_000)
    ok("match finished; every phone shows the pending line and no coins yet")
    assert sql("select count(*) from wallet_ledger") == "0"

    sql("call app_private.deliver_match_rewards()")
    n = sql("select count(*) from wallet_ledger where kind='match'")
    assert n == "3", n
    for pg in (host, g1, g2):
        pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    btn = host.get_by_role("button", name=re.compile("لمّيت"))
    expect(btn).to_be_visible(timeout=70_000)
    host.screenshot(path=f"{OUT}/reward-01-final.png")
    btn.click()
    expect(host.get_by_text("هدية الترحيب")).to_be_visible()
    expect(host.get_by_role("button", name=re.compile("شاهد إعلان"))).to_have_count(0)
    host.wait_for_timeout(2800)
    host.screenshot(path=f"{OUT}/reward-02-receipt.png")
    assert not host.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    ok("confirmed receipt: welcome line shown, no ad or fixture controls, no overflow")
    host.get_by_role("button", name="كمّل").click()
    expect(host.get_by_role("button", name=re.compile("لمّيت"))).to_be_visible()
    # A second worker run changes nothing.
    sql("call app_private.deliver_match_rewards()")
    assert sql("select count(*) from wallet_ledger where kind='match'") == "3"
    assert sql("select count(*) from app_private.reconcile_wallets()") == "0"
    ok("receipt closes, re-running the worker pays nothing twice, wallets reconcile")
    assert not errors, errors
    ok("no page errors")
    browser.close()
print("ALL REWARD E2E CHECKS PASSED")
