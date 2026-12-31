"""Rewarded ads end to end against real SQL (rollout on for this database only).

Direct ad in the shop, early close, no fill, lost connection, Google's adapter against a fake script,
and doubling a match receipt while the host starts the next match. Needs VITE_FAKKA=on and
VITE_ADSENSE_CLIENT=ca-pub-test in .env.local. Run after reset-db.sh with a fresh stand-in.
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
# Follows the documented Ad Placement API order. The ad is a normal element, so an open <dialog> would hide it.
FAKE_GOOGLE = """
(() => {
  const run = o => {
    if (o.onReady) return setTimeout(o.onReady, 50)
    if (window.__nofill) return setTimeout(() => o.adBreakDone({breakStatus: 'noAdPreloaded'}), 50)
    setTimeout(() => o.beforeReward(() => {
      o.beforeAd()
      const b = document.createElement('button')
      b.textContent = 'fake google ad'; b.style = 'position:fixed;inset:0;z-index:99999;background:#222;color:#fff'
      b.onclick = () => { b.remove(); o.adViewed(); o.adBreakDone({breakStatus: 'viewed'}) }
      document.body.append(b)
    }), 50)
  }
  const q = window.adsbygoogle || []; window.adsbygoogle = {push: run}; q.forEach(run)
})()"""


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


def ok(label):
    print("ok -", label, flush=True)


sql("update game_types set is_enabled = true where id = 'common'")
sql("""with q as (
   insert into questions(game_type, prompt, difficulty, status, options, pack_id)
   select 'common', 'إيه المشترك؟', 'easy', 'published', '["تفاح","موز","برتقال","عنب"]',
          (select id from question_packs where name = 'طلّع المشترك – الدفعة الأولى') returning id)
   insert into private_answer_keys(question_id, accepted_answers)
   select id, '[{"answer":"فاكهة","aliases":[]}]'::jsonb from q""")
sql("update app_private.shop_rollout set enabled = true")
sql("update app_private.match_rollout set earning = true, dispatch = true")

errors = []
expect.set_options(timeout=12_000)  # the simulated ad runs for 6 seconds
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name):
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ar", is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.set_default_timeout(15_000)
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        page.route("https://pagead2.googlesyndication.com/**", lambda r: r.fulfill(content_type="text/javascript", body=FAKE_GOOGLE))
        return page

    a, b = phone("a"), phone("b")

    def btn(page, name, **kw):
        return page.get_by_role("button", name=name, **kw)

    a.goto(BASE)
    a.get_by_placeholder("مثلًا: يحيى").fill("هند")
    btn(a, "الصورة قشطة").click()
    btn(a, "يلا نلعب").click()
    btn(a, "لمّ الشلة").wait_for()
    uid = sql("select id from player_profiles where display_name = 'هند'")
    money = lambda: sql(f"select coalesce((select balance from wallets where profile_id = '{uid}'), 0)")
    usage = lambda: sql(f"select ads_used || '/' || ads_reserved from wallet_daily_usage where profile_id = '{uid}'")
    earn = "ألمّ فكّة إزاي؟"
    watch = re.compile("شاهد إعلان وخد ٢٠ فكّة")

    a.goto(BASE + "/shop")
    btn(a, earn).click()
    expect(a.get_by_text("العب مع صحابك")).to_be_visible()
    expect(btn(a, watch)).to_have_count(0)
    ok("no ad offer while ads are off")

    sql("update app_private.ad_rollout set enabled = true, provider = 'test', confirm = 'client'")
    a.reload()
    btn(a, earn).click()
    a.wait_for_timeout(700)
    a.screenshot(path=f"{OUT}/ads-1-offer.png")
    btn(a, watch).click()
    expect(a.get_by_text("الإعلان جاهز")).to_be_visible()
    a.wait_for_timeout(300)
    a.screenshot(path=f"{OUT}/ads-2-ready.png")
    btn(a, "شغّل الإعلان").click()
    btn(a, "اقفل الإعلان").click()
    expect(a.get_by_text("قفلت الإعلان قبل ما يخلص")).to_be_visible()
    a.wait_for_timeout(300)
    assert (money(), usage()) == ("0", "0/0"), (money(), usage())
    ok("closing early pays nothing and gives the slot back")

    # The connection drops while the ad plays.
    btn(a, watch).click()
    btn(a, "شغّل الإعلان").click()
    a.context.set_offline(True)
    expect(a.get_by_text("بنراجع الإعلان")).to_be_visible()
    assert money() == "0"
    a.context.set_offline(False)
    expect(a.get_by_text("مكافأة الإعلان وصلت!")).to_be_visible(timeout=20_000)
    assert (money(), usage()) == ("20", "1/0"), (money(), usage())
    expect(a.get_by_label("رصيدك ٢٠ فكّة").first).to_be_attached()
    a.screenshot(path=f"{OUT}/ads-3-credited.png")
    ok("an ad watched before the connection dropped is paid once it returns")

    # Google adapter.
    sql("update app_private.ad_rollout set provider = 'google-h5'")
    a.evaluate("window.__nofill = true")
    btn(a, watch).click()
    expect(a.get_by_text("الإعلان محمّلش")).to_be_visible()
    a.wait_for_timeout(300)
    assert usage() == "1/0", usage()
    a.evaluate("window.__nofill = false")
    btn(a, watch).click()
    btn(a, "شغّل الإعلان").click()
    assert a.locator("dialog[open]").count() == 0
    a.wait_for_timeout(5_000)  # the server refuses completion faster than min_watch
    btn(a, "fake google ad").click()
    expect(a.get_by_text("مكافأة الإعلان وصلت!")).to_be_visible()
    assert (money(), usage()) == ("40", "2/0"), (money(), usage())
    ok("google adapter: no fill frees the slot, a viewed ad is not covered and pays")

    # A match, then the host starts the next one while B doubles.
    sql("update app_private.ad_rollout set provider = 'test'")
    a.goto(BASE)
    btn(a, "لمّ الشلة").click()
    btn(a, "طلّع المشترك").first.click()
    btn(a, "يلا بينا").click()
    a.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    b.goto(a.url)
    b.get_by_placeholder("مثلًا: يحيى").fill("سارة")
    btn(b, "الصورة طعمية").click()
    btn(b, "احفظ وادخل اللعبة").click()
    expect(a.get_by_text("(2/20)")).to_be_visible()
    room = sql("select id from rooms order by created_at desc limit 1")
    btn(a, re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    for pg in (a, b):
        pg.locator("#answer").fill("فاكهة")
        btn(pg, "ابعت").click()
    btn(a, "شوف الترتيب", exact=True).click()
    btn(a, re.compile("مين كسب؟|سؤال الحسم|السؤال اللي بعده")).click()
    expect(b.get_by_text("بنحسب مكافأتك")).to_be_visible()
    sql("call app_private.deliver_match_rewards()")
    b.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    btn(b, re.compile("لمّيت")).click()
    ub = sql("select id from player_profiles where display_name = 'سارة'")
    base, extra = sql(f"select delta || '|' || doubleable from wallet_ledger where profile_id = '{ub}' and kind = 'match'").split("|")
    double = btn(b, re.compile("شاهد إعلان وخد .* كمان"))
    expect(double).to_be_visible()
    b.wait_for_timeout(2_800)
    b.screenshot(path=f"{OUT}/ads-4-double.png")
    double.click()
    btn(b, "شغّل الإعلان").click()
    btn(a, "واحدة كمان؟").click()
    btn(a, re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    a.locator("#answer").wait_for()
    expect(b.get_by_text("إعلان تجريبي")).to_be_visible()
    expect(b.get_by_text("إعلان تجريبي")).to_have_count(0, timeout=10_000)
    b.wait_for_timeout(1_000)
    got = sql(f"select balance from wallets where profile_id = '{ub}'")
    assert int(got) == int(base) + int(extra), (got, base, extra)
    parent = sql(f"select count(*) from wallet_ledger d join wallet_ledger m on m.receipt_id = d.parent_receipt where d.profile_id = '{ub}' and m.kind = 'match'")
    assert parent == "1", parent
    phase = sql(f"select phase || session_number from rooms where id = '{room}'")
    assert phase.endswith("2"), phase
    expect(btn(b, re.compile("لمّيت"))).to_have_count(0)
    expect(b.locator("#answer")).to_be_visible()
    b.screenshot(path=f"{OUT}/ads-5-next-match.png")
    ok(f"next match started mid-ad: B lands in the current room ({phase}) and the old receipt is doubled once")

    assert sql("select count(*) from app_private.reconcile_ads()") == "0"
    assert sql("select count(*) from app_private.reconcile_wallets()") == "0"
    assert not errors, errors
    ok("counters, attempts and ledger reconcile; no page errors")
    browser.close()
print("ALL ADS E2E CHECKS PASSED")
