"""Fakka shop when the network misbehaves (rollout switches on for this database only).

Real SQL behind the stand-in. The browser loses chosen answers: a refresh after a confirmed purchase,
equip or remove, or the answer to the change itself after the server committed it. Then the player
signs out and a new guest uses the same tab. Needs VITE_FAKKA=on in .env.local. Run after
scripts/e2e/reset-db.sh.
"""
import os
import re
import subprocess

from playwright.sync_api import expect, sync_playwright

PG = ["psql", "-h", os.environ.get("PGHOST", "/tmp/pg"), "-p", os.environ.get("PGPORT", "54329"),
      "-U", os.environ.get("PGUSER", "postgres"), "-d", os.environ.get("E2E_DB", "qeshta_e2e"), "-tAc"]
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
BASE = "http://localhost:5173"


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


def ok(label):
    print("ok -", label, flush=True)


sql("update app_private.shop_rollout set enabled = true")
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    page = browser.new_context(viewport={"width": 390, "height": 844}, locale="ar", is_mobile=True, has_touch=True).new_page()
    page.set_default_timeout(10_000)
    page.on("pageerror", lambda e: errors.append(str(e)))

    down = set()  # requests that never reach the server
    lost = set()  # requests the server commits but whose answer is dropped, once each

    def network(route):
        fn = route.request.url.rsplit("/", 1)[1]
        if route.request.method != "POST":
            return route.continue_()
        if fn in down:
            return route.abort()
        if fn in lost:
            lost.discard(fn)
            assert route.fetch().ok
            return route.abort()
        route.continue_()

    page.route("**/rest/v1/rpc/*", network)

    def sign_up(name):
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button", name="الصورة قشطة").click()
        page.get_by_role("button", name="يلا نلعب").click()

    def balance(n):
        expect(page.get_by_label(re.compile(f"^رصيدك {n} فكّة")).first).to_be_visible()

    def done():
        page.get_by_role("button", name="تمام").click()

    def item(name):
        page.get_by_role("button", name=re.compile(name)).first.click()

    page.goto(BASE)
    sign_up("هند")
    page.get_by_role("button", name="لمّ الشلة").wait_for()
    uid = sql("select id from public.player_profiles where display_name = 'هند'")
    sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'e2e-recovery', 160)")
    owned = f"select count(*) from public.wallet_inventory where profile_id = '{uid}'"
    worn = f"select coalesce((select sku from public.wallet_equipped where profile_id = '{uid}'), '-')"
    page.goto(BASE + "/shop")
    balance("١٦٠")

    # Purchase confirmed, refresh fails.
    item("إطار الشاي")
    down.add("list_catalog")
    page.get_by_role("button", name="اشتريه بـ ٧٥ فكّة").click()
    expect(page.get_by_text("الإطار بقى بتاعك!")).to_be_visible()
    expect(page.get_by_text("رصيدك دلوقتي")).to_contain_text("٨٥")
    ok("a confirmed purchase shows balance 85 although the refresh failed")

    # Equip confirmed, refresh fails.
    page.get_by_role("button", name="البسه دلوقتي").click()
    expect(page.get_by_text("لبست الإطار")).to_be_visible()
    done()
    balance("٨٥")
    expect(page.get_by_role("button", name=re.compile("إطار الشاي.*لابسه دلوقتي"))).to_be_visible()
    ok("a confirmed equip stays on although the refresh failed")

    # Home agrees even when its own reads fail.
    down.add("get_wallet")
    page.get_by_role("button", name="رجوع للرئيسية").click()
    balance("٨٥")
    expect(page.locator('[data-frame="frame-tea"]').first).to_be_visible()
    down.discard("get_wallet")
    ok("home shows the same balance and frame while offline reads fail")
    page.goto(BASE + "/shop")  # the read is still down: a fresh page cannot invent anything
    expect(page.get_by_text("الكشك محمّلش.")).to_be_visible()
    down.clear()
    page.get_by_role("button", name="جرّب تاني").click()
    balance("٨٥")

    # Remove: answer lost, server read confirms it.
    item("إطار الشاي")
    lost.add("equip_item")
    page.get_by_role("button", name="شيل الإطار").click()
    expect(page.get_by_role("button", name="البسه", exact=True).or_(page.get_by_text("شيلت الإطار"))).to_be_visible()
    assert sql(worn) == "-"
    page.get_by_label("اقفل", exact=True).click()
    ok("a remove whose answer was lost is recognised from the server")

    # Equip: answer and refresh both lost, then retried.
    item("إطار الشاي")
    lost.add("equip_item")
    down.add("list_catalog")
    page.get_by_role("button", name="البسه", exact=True).click()
    expect(page.get_by_role("alert")).to_be_visible()
    page.get_by_role("button", name="البسه", exact=True).click()
    expect(page.get_by_text("لبست الإطار")).to_be_visible()
    assert sql(worn) == "frame-tea"
    done()
    down.clear()
    ok("an equip with no confirmation shows an error and the retry succeeds")

    # Purchase: answer and refresh both lost, then retried. Charged once.
    item("إطار النيل")
    lost.add("purchase_item")
    down.add("list_catalog")
    page.get_by_role("button", name="اشتريه بـ ٧٥ فكّة").click()
    expect(page.get_by_role("alert")).to_be_visible()
    assert sql(owned) == "2"
    page.get_by_role("button", name="جرّب تاني").click()
    expect(page.get_by_text("الإطار بقى بتاعك!")).to_be_visible()
    expect(page.get_by_text("رصيدك دلوقتي")).to_contain_text("١٠")
    assert sql(f"select balance from public.wallets where profile_id = '{uid}'") == "10"
    assert sql(f"select count(*) from public.wallet_ledger where profile_id = '{uid}' and kind = 'purchase'") == "2"
    assert sql("select count(*) from app_private.reconcile_wallets()") == "0"
    assert sql("select count(*) from app_private.reconcile_inventory()") == "0"
    done()
    down.clear()
    ok("a purchase with a lost answer is charged once after the retry")

    # Same tab, another player. Linking keeps the identity, signing out does not.
    page.goto(BASE + "/profile/edit")
    page.get_by_role("button", name="اربط حساب Google").click()
    expect(page.get_by_role("button", name="تسجيل الخروج")).to_be_visible()
    page.goto(BASE)
    expect(page.locator('[data-frame="frame-tea"]').first).to_be_visible()
    balance("١٠")
    page.evaluate("history.pushState({}, '', '/profile/edit'); dispatchEvent(new PopStateEvent('popstate'))")
    page.get_by_role("button", name="تسجيل الخروج").click()
    down.update({"list_catalog", "get_wallet"})  # nothing may refresh the new player's view for us
    expect(page.get_by_role("heading", name="نورت قِشطة!")).to_be_visible()
    page.get_by_placeholder("مثلًا: يحيى").fill("منى")
    page.get_by_role("button", name="الصورة قشطة").click()
    page.get_by_role("button", name="يلا نلعب").click()
    page.wait_for_url(re.compile(r"/profile$"))
    page.evaluate("history.pushState({}, '', '/'); dispatchEvent(new PopStateEvent('popstate'))")
    page.get_by_role("button", name="لمّ الشلة").wait_for()
    page.wait_for_timeout(1000)
    assert sql("select count(*) from public.player_profiles where display_name = 'منى'") == "1"
    expect(page.locator("[data-frame]")).to_have_count(0)
    expect(page.get_by_label(re.compile("^رصيدك"))).to_have_count(0)
    ok("a new player in the same tab never sees the previous frame or balance")
    browser.close()

assert not errors, errors
print("SHOP RECOVERY E2E PASSED")
