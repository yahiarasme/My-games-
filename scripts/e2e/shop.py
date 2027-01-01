"""Fakka shop end to end (rollout switches on for this database only).

Real SQL behind the stand-in. Phone A buys and equips frames from a funded wallet, B sees A's frame
in the room, then A's title badge, a double tap buys once, nothing negative, equip survives reload, no overflow at 320 and
390. Needs VITE_FAKKA=on in .env.local. Run after scripts/e2e/reset-db.sh.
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


def no_overflow(page, label):
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "overflow: " + label


sql("update app_private.shop_rollout set enabled = true")
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name, width=390):
        ctx = browser.new_context(viewport={"width": width, "height": 844}, device_scale_factor=2, locale="ar",
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        expected = ("websocket", "realtime", "status of 400", "status of 404")  # 404: stand-in lacks the testers-only bots RPC
        page.on("console", lambda m: m.type == "error" and not any(x in m.text.lower() for x in expected)
                and errors.append(f"{name} console: {m.text}"))
        return page

    def sign_in(page, name, avatar):
        page.goto(BASE)
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button", name="الصورة " + avatar).click()
        page.get_by_role("button", name="يلا نلعب").click()
        page.get_by_role("button", name="لمّ الشلة").wait_for()

    a, b = phone("a"), phone("b")
    sign_in(a, "هند", "قشطة")
    uid = sql("select id from public.player_profiles where display_name = 'هند'")

    # No money yet: chip reads 0 once a wallet exists, so seed 70 like a first match without a win.
    sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'e2e-fund-1', 70)")
    a.reload()
    expect(a.get_by_label("رصيدك ٧٠ فكّة، افتح الكشك")).to_be_visible()
    ok("home shows the confirmed balance 70")
    no_overflow(a, "home with chip")

    # The coin goes straight to the shop.
    a.get_by_label("رصيدك ٧٠ فكّة، افتح الكشك").click()
    a.wait_for_url(re.compile(r"/shop$"))
    expect(a.get_by_role("heading", name="الكشك")).to_be_visible()
    expect(a.locator("main li button")).to_have_count(6)
    no_overflow(a, "shop 390")
    a.wait_for_function("[...document.images].every(i => i.complete)")
    a.screenshot(path=f"{OUT}/shop-live.png")
    ok("the coin opens the shop with six frames")

    # Its two icons: how to earn (server quotas) and the history (server ledger).
    a.get_by_role("button", name="ألمّ فكّة إزاي؟").click()
    expect(a.get_by_role("heading", name="ألمّ فكّة إزاي؟")).to_be_visible()
    expect(a.get_by_role("list", name="مكافآت الماتشات").get_by_text("الجاية")).to_have_count(1)
    expect(a.get_by_text("اتفرّجت على إعلان")).to_have_count(0)
    a.wait_for_timeout(300)
    a.screenshot(path=f"{OUT}/shop-earn.png")
    a.get_by_label("اقفل ألمّ فكّة إزاي؟").click()
    a.get_by_role("button", name="سجل العمليات").click()
    expect(a.get_by_role("heading", name="سجل العمليات")).to_be_visible()
    expect(a.get_by_text("اتفرّجت على إعلان")).to_be_visible()
    a.wait_for_timeout(300)
    a.screenshot(path=f"{OUT}/shop-history.png")
    a.get_by_label("اقفل سجل العمليات").click()
    ok("earning and history open from the shop header")

    # Insufficient: exact deficit, earning route keeps the item.
    a.get_by_role("button", name=re.compile("إطار الشاي")).click()
    expect(a.get_by_text("فاضلك ٥ فكّة").first).to_be_visible()
    a.get_by_role("button", name="ألمّ فكّة", exact=True).click()
    expect(a.get_by_text("ألمّ فكّة إزاي؟")).to_be_visible()
    assert a.get_by_text("جرّب أكسب").count() == 0 and a.get_by_text("اتفرّج على إعلان").count() == 0
    ok("deficit shown, earning methods hide fixtures and ads")
    a.get_by_role("button", name=re.compile("رجوع لـ")).click()
    expect(a.get_by_role("heading", name="إطار الشاي")).to_be_visible()
    # Server refuses a debit it cannot cover even if the client were bypassed.
    assert sql(f"select balance from public.wallets where profile_id = '{uid}'") == "70"

    # Top up (simulating a match payout), reopen and buy with a double tap.
    sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'e2e-fund-2', 5)")
    a.get_by_label("اقفل", exact=True).click()
    a.reload()
    a.get_by_role("button", name=re.compile("إطار الشاي")).click()
    buy = a.get_by_role("button", name="اشتريه بـ ٧٥ فكّة")
    expect(buy).to_be_enabled()
    buy.dblclick()
    expect(a.get_by_text("الإطار بقى بتاعك!")).to_be_visible()
    # The celebration must not restyle the frame's own pieces: its ring stays full size.
    ring = a.locator(".prize .frame-base")
    ring.wait_for()
    assert ring.evaluate("e => e.offsetWidth") > 80
    expect(a.locator(".coin-flight")).to_have_count(0)
    assert sql(f"select count(*) from public.wallet_inventory where profile_id = '{uid}'") == "1"
    assert sql(f"select balance from public.wallets where profile_id = '{uid}'") == "0"
    assert sql("select count(*) from app_private.reconcile_wallets()") == "0"
    assert sql("select count(*) from app_private.reconcile_inventory()") == "0"
    ok("double tap bought once, balance 0, ledger reconciles")
    a.get_by_role("button", name="البسه دلوقتي").click()
    expect(a.get_by_text("لبست الإطار")).to_be_visible()
    a.get_by_role("button", name="تمام").click()

    # Persistence across reload and the profile entry.
    a.reload()
    assert sql(f"select sku from public.wallet_equipped where profile_id = '{uid}'") == "frame-tea"
    expect(a.locator('[data-frame="frame-tea"]').first).to_be_visible()
    a.goto(BASE + "/shop/inventory")
    expect(a.get_by_role("heading", name="مقتنياتي")).to_be_visible()
    expect(a.get_by_text("لابسه دلوقتي").first).to_be_visible()
    a.screenshot(path=f"{OUT}/inventory-live.png")
    ok("owned and equipped frame survive reload")

    # Room-mates see only the equipped frame.
    a.goto(BASE)
    a.get_by_role("button", name="لمّ الشلة").click()
    a.get_by_role("button", name="الأقرب صح").first.click()
    a.get_by_role("button", name="يلا بينا").click()
    a.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    code = a.url.rsplit("/", 1)[1]
    b.goto(f"{BASE}/r/{code}")
    b.get_by_placeholder("مثلًا: يحيى").fill("سارة")
    b.get_by_role("button", name="الصورة طعمية").click()
    b.get_by_role("button", name="احفظ وادخل اللعبة").click()
    expect(b.locator('[data-frame="frame-tea"]').first).to_be_visible(timeout=15000)
    b.wait_for_function("[...document.images].every(i => i.complete)")
    b.screenshot(path=f"{OUT}/room-frame.png")
    assert b.locator("text=رصيد").count() == 0
    ok("room-mate B sees A's frame; B shows no wallet")

    # Remove: B's view refreshes without polling for animation, A keeps ownership.
    a2 = a.context.new_page()
    a2.goto(BASE + "/shop/inventory")
    a2.get_by_role("button", name="شيل الإطار").click()
    expect(a2.get_by_text("البس من غير إطار")).to_be_hidden(timeout=10000)
    assert sql(f"select count(*) from public.wallet_equipped where profile_id = '{uid}'") == "0"
    assert sql(f"select count(*) from public.wallet_inventory where profile_id = '{uid}'") == "1"
    expect(b.locator('[data-frame="frame-tea"]')).to_have_count(0, timeout=20000)
    ok("removing the frame updates the other phone; ownership kept")

    # Titles: rows of badges, bought and worn, then seen by the room-mate under the name.
    sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'e2e-fund-3', 50)")
    a2.goto(BASE + "/shop")
    a2.get_by_role("tab", name="ألقاب").click()
    expect(a2.locator("main li [data-title]")).to_have_count(5)
    a2.get_by_role("button", name=re.compile("مولّعها")).click()
    expect(a2.locator("dialog figure [data-title]")).to_be_visible()  # their own row, wearing it
    a2.get_by_role("button", name="اشتريه بـ ٥٠ فكّة").click()
    expect(a2.get_by_text("اللقب بقى بتاعك!")).to_be_visible()
    a2.get_by_role("button", name="البسه دلوقتي").click()
    expect(a2.get_by_text("لبست اللقب")).to_be_visible()
    assert sql(f"select sku from public.wallet_equipped where profile_id = '{uid}' and slot = 'title'") == "title-mewalaaha"
    expect(b.locator('[data-title="title-mewalaaha"]')).to_be_visible(timeout=20000)
    b.screenshot(path=f"{OUT}/room-title.png")
    no_overflow(b, "lobby with a title")
    a2.goto(BASE + "/shop/inventory")
    a2.get_by_role("button", name="شيل اللقب").click()
    expect(b.locator('[data-title]')).to_have_count(0, timeout=20000)
    assert sql(f"select count(*) from public.wallet_inventory where profile_id = '{uid}'") == "2"
    ok("room-mate sees the title badge; removing it updates them and keeps ownership")

    # Narrow phone.
    n = phone("narrow", 320)
    sign_in(n, "منى", "قشطة")
    n.goto(BASE + "/shop")
    n.get_by_role("heading", name="الكشك").wait_for()
    # A new player has no Fakka yet and can still read how to earn it.
    n.get_by_role("button", name="ألمّ فكّة إزاي؟").wait_for()
    no_overflow(n, "shop 320")
    n.get_by_role("tab", name="ألقاب").click()
    no_overflow(n, "titles 320")
    n.get_by_role("button", name="ألمّ فكّة إزاي؟").click()
    expect(n.get_by_text("هدية أول ماتش")).to_be_visible()
    n.wait_for_timeout(500)
    no_overflow(n, "earn 320")
    n.screenshot(path=f"{OUT}/shop-320.png")
    ok("no overflow at 320")
    browser.close()

assert not errors, errors
print("SHOP E2E PASSED")
