"""Sticker experience end to end (shop switch on for this database only): buy, wear, replace, persist, react.

Phone A (host) buys a sticker in الكشك, uses it from the bought-sheet, swaps stickers from مقتنياتي, survives a reload
and a stale second tab, then reacts with it in a المتكرر غلط room where B and C own nothing and still see it.
Needs VITE_FAKKA=on in .env.local. Run after scripts/e2e/reset-db.sh.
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
sql("update questions set status='draft' where game_type='unique_answer' and prompt not like 'اذكر دولة عضوًا%'")
sql("""with extra as (
       insert into questions(game_type, prompt, difficulty, status)
       values ('unique_answer', 'دولة عربية للاختبار', 'easy', 'published') returning id)
       insert into private_answer_keys(question_id, accepted_answers)
       select extra.id, k.accepted_answers from extra, private_answer_keys k
       join questions q on q.id = k.question_id where q.prompt like 'اذكر دولة عضوًا%' limit 1""")

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name, width=390):
        ctx = browser.new_context(viewport={"width": width, "height": 844}, device_scale_factor=2, locale="ar",
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        expected = ("websocket", "realtime", "status of 400", "status of 404")
        page.on("console", lambda m: m.type == "error" and not any(x in m.text.lower() for x in expected)
                and errors.append(f"{name} console: {m.text}"))
        return page

    a, b, c = phone("a"), phone("b"), phone("c")
    a.goto(BASE)
    a.get_by_placeholder("مثلًا: يحيى").fill("هند")
    a.get_by_role("button", name="الصورة قشطة").click()
    a.get_by_role("button", name="يلا نلعب").click()
    a.get_by_role("button", name="لمّ الشلة").wait_for()
    uid = sql("select id from public.player_profiles where display_name = 'هند'")
    sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'e2e-st-1', 250)")

    def equipped():
        return sql(f"select coalesce(string_agg(kind, ',' order by slot), '') from public.sticker_equipped where profile_id = '{uid}'")

    # --- Shop: the الاستيكرات tab, an animated preview, a purchase and the two actions.
    a.goto(BASE + "/shop")
    # The shutter opens on every visit, and gets out of the way by itself.
    shutter = a.locator("[data-shutter]")
    expect(shutter).to_have_count(1)
    expect(shutter).to_have_count(0, timeout=3000)
    a.reload()
    expect(a.locator("main li button")).to_have_count(6)
    expect(shutter).to_have_count(1)
    shutter.click(position={"x": 200, "y": 300})
    expect(shutter).to_have_count(0, timeout=300)
    a.get_by_role("button", name="مقتنياتي", exact=True).click()
    a.get_by_role("button", name="الكشك").click()
    expect(a.locator("main li button")).to_have_count(6)
    assert shutter.count() == 0, "stepping back from the inventory is not a new visit"
    ok("the shutter opens on every visit, a tap skips it, and coming back from the inventory does not replay it")
    # Swiping sideways moves between the tabs (they read right to left, so dragging right brings the next one in).
    touch = a.context.new_cdp_session(a)

    def swipe(dx, dy=0):
        x, y = 200, 520
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(1, 6):
            touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * i / 5, "y": y + dy * i / 5}]})
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        a.wait_for_timeout(350)

    def tab_is(name):
        expect(a.get_by_role("tab", name=name)).to_have_attribute("aria-selected", "true")

    tab_is("إطارات")
    swipe(80, 60)
    tab_is("إطارات")  # mostly vertical: a scroll, not a swipe
    swipe(120)
    tab_is("ألقاب")
    swipe(120)
    tab_is("الاستيكرات")
    swipe(120)
    tab_is("الدخلات")
    swipe(120)
    tab_is("الاحتفالات")
    swipe(120)
    tab_is("الاحتفالات")
    swipe(-120)
    tab_is("الدخلات")
    swipe(-120)
    tab_is("الاستيكرات")
    swipe(-120)
    tab_is("ألقاب")
    swipe(-120)
    tab_is("إطارات")
    swipe(-120)
    tab_is("إطارات")
    ok("swipe left and right moves between the shop tabs and stops at both ends")
    # The page follows the finger before it is released, with the next tab beside it, and goes back on a short pull.
    def finger(kind, x=None):
        touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if x is None else [{"x": x, "y": 520}]})
        a.wait_for_timeout(40)
    finger("touchStart", 150)
    for x in (170, 200, 230):
        finger("touchMove", x)
    a.wait_for_timeout(60)
    pages = a.locator("main [inert]")
    expect(pages).to_have_count(4)
    pulled = a.locator("main ul").first.evaluate("e => new DOMMatrix(getComputedStyle(e.parentElement.parentElement).transform).m41")
    assert pulled == 80, pulled
    no_overflow(a, "mid swipe")
    a.screenshot(path=f"{OUT}/shop-pulled.png")
    finger("touchEnd")
    expect(pages).to_have_count(0)
    tab_is("إطارات")
    ok("the page follows the finger and a short pull goes back")
    a.get_by_role("tab", name="الاستيكرات").click()
    def hear(scope, name, kind):
        with a.expect_response(lambda r: r.url.endswith(f"/sounds/reaction-{kind}.mp3")) as sound:
            scope.get_by_role("button", name=f"اسمع الصوت، {name}", exact=True).click()
        assert sound.value.ok
        expect(a.get_by_role("dialog")).to_have_count(0)

    expect(a.locator("main li").get_by_text("اسمع الصوت", exact=True)).to_have_count(6)
    hear(a, "يا نهار أبيض", "chicken")
    no_overflow(a, "stickers tab")
    a.wait_for_timeout(500)
    a.screenshot(path=f"{OUT}/stickers-shop.png")
    a.get_by_role("button", name=re.compile("^يا نهار أبيض")).click()
    expect(a.get_by_role("heading", name="يا نهار أبيض")).to_be_visible()
    a.wait_for_timeout(500)
    a.screenshot(path=f"{OUT}/stickers-preview.png")
    a.get_by_role("button", name="اشتريه بـ ١٠٠ فكّة").click()
    expect(a.get_by_text("الستيكر بقى بتاعك!")).to_be_visible()
    expect(a.get_by_role("button", name="استخدمه دلوقتي")).to_be_visible()
    expect(a.get_by_role("button", name="خليه في مقتنياتي")).to_be_visible()
    a.wait_for_timeout(300)
    a.screenshot(path=f"{OUT}/stickers-bought.png")
    assert equipped() == "", "buying must not equip"
    assert sql(f"select balance from public.wallets where profile_id = '{uid}'") == "150"
    ok("sticker preview, one charge of 100, nothing equipped by buying")

    # --- "خليه في مقتنياتي" just closes; the sticker waits in the drawer.
    a.get_by_role("button", name="خليه في مقتنياتي").click()
    a.get_by_role("button", name="مقتنياتي", exact=True).click()
    expect(a.get_by_role("heading", name="استيكراتك في اللعب")).to_be_visible()
    expect(a.get_by_role("heading", name="باقي استيكراتك")).to_be_visible()
    row = a.locator("h2", has_text="استيكراتك في اللعب").locator("xpath=following-sibling::ul[1]/li")
    expect(row).to_have_text(["حرام عليك", "عفارم عليك", "أحلى فتي"])
    rest = a.locator("h2", has_text="باقي استيكراتك").locator("xpath=following-sibling::ul[1]/li")
    expect(rest).to_have_text(["يا نهار أبيض"])
    hear(row.first, "حرام عليك", "pro")
    rest.first.get_by_role("button", name="اسمع الصوت، يا نهار أبيض").click()
    expect(a.get_by_role("dialog")).to_have_count(0)
    assert equipped() == ""
    no_overflow(a, "inventory stickers")
    a.screenshot(path=f"{OUT}/stickers-inventory.png", full_page=True)
    ok("inventory: three worn in order, the new one in the rest grid")

    # --- Replace: an unworn sticker asks «هتبدّله بمين؟».
    rest.first.get_by_role("button").first.click()
    expect(a.get_by_role("heading", name="هتبدّله بمين؟")).to_be_visible()
    a.wait_for_timeout(300)
    a.screenshot(path=f"{OUT}/stickers-replace-incoming.png")
    a.get_by_role("button", name="بدّل عفارم عليك").click()
    expect(a.get_by_role("heading", name="هتبدّله بمين؟")).not_to_be_visible()
    expect(row).to_have_text(["حرام عليك", "يا نهار أبيض", "أحلى فتي"])
    expect(rest).to_have_text(["عفارم عليك"])
    a.wait_for_timeout(250)
    a.screenshot(path=f"{OUT}/stickers-after-replace.png")
    assert equipped() == "chicken"
    ok("replaced in place, order kept, the free sticker went to the rest grid")

    # --- Persistence across a reload.
    a.goto(BASE + "/shop/inventory")
    expect(a.get_by_role("heading", name="استيكراتك في اللعب")).to_be_visible()
    expect(row).to_have_text(["حرام عليك", "يا نهار أبيض", "أحلى فتي"])
    ok("equipment survives a reload")

    # --- A worn sticker asks «اختار استيكر مكانه»; a stale second tab is refused and refreshed.
    stale = a.context.new_page()
    stale.goto(BASE + "/shop/inventory")
    expect(stale.get_by_role("heading", name="استيكراتك في اللعب")).to_be_visible()
    a.locator("h2", has_text="استيكراتك في اللعب").locator("xpath=following-sibling::ul[1]/li").nth(1).get_by_role("button").first.click()
    expect(a.get_by_role("heading", name="اختار استيكر مكانه")).to_be_visible()
    a.screenshot(path=f"{OUT}/stickers-replace-slot.png")
    a.get_by_role("dialog").get_by_role("button", name="عفارم عليك").click()
    expect(a.get_by_role("heading", name="اختار استيكر مكانه")).not_to_be_visible()
    expect(row).to_have_text(["حرام عليك", "عفارم عليك", "أحلى فتي"])
    assert equipped() == ""
    # The stale tab still shows chicken in slot 2. Meanwhile another device puts chicken in slot 1.
    srow = stale.locator("h2", has_text="استيكراتك في اللعب").locator("xpath=following-sibling::ul[1]/li")
    expect(srow).to_have_text(["حرام عليك", "يا نهار أبيض", "أحلى فتي"])
    sql(f"insert into public.sticker_equipped(profile_id, slot, kind) values ('{uid}', 1, 'chicken')")
    srow.nth(0).get_by_role("button").first.click()
    stale.get_by_role("dialog").get_by_role("button", name="عفارم عليك").click()
    expect(stale.get_by_role("alert")).to_contain_text("ستيكراتك اتغيّرت")
    stale.screenshot(path=f"{OUT}/stickers-stale.png")
    assert equipped() == "chicken", "a stale request must not overwrite the newer choice"
    expect(stale.get_by_role("heading", name="اختار استيكر مكانه")).to_be_visible()
    stale.get_by_role("dialog").get_by_role("button", name="حرام عليك").click()
    expect(srow).to_have_text(["حرام عليك", "عفارم عليك", "أحلى فتي"])
    assert equipped() == ""
    stale.close()
    ok("worn sticker replaced from the slot sheet; a stale tab gets a clear error and the fresh state")

    # --- Never three of the same, never an empty slot, whatever the database holds.
    assert sql("select count(*) from app_private.reconcile_stickers()") == "0"
    a.goto(BASE + "/shop/inventory")
    expect(row).to_have_count(3)
    for w in (320, 390):
        a.set_viewport_size({"width": w, "height": 844})
        no_overflow(a, f"inventory {w}")
    a.set_viewport_size({"width": 390, "height": 844})
    ok("always three stickers, no overflow at 320 and 390")

    # --- Drag by the grip: a rest sticker onto a worn tile, then a worn sticker onto a rest tile.
    def centre(loc):
        box = loc.bounding_box()
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    def drag(handle, target, shot=None):
        hx, hy = centre(handle)
        a.mouse.move(hx, hy)
        a.mouse.down()
        tx, ty = centre(target)
        a.mouse.move((hx + tx) / 2, (hy + ty) / 2, steps=6)
        a.mouse.move(tx, ty, steps=6)
        if shot:
            a.wait_for_timeout(150)
            a.screenshot(path=f"{OUT}/{shot}.png")
        a.mouse.up()

    a.evaluate("window.scrollTo(0, [...document.querySelectorAll('h2')].find(h => h.textContent.includes('استيكراتك في اللعب')).getBoundingClientRect().top + scrollY - 70)")
    a.wait_for_timeout(200)
    worn = a.locator("[data-drop-slot]")
    pool = a.locator("[data-drop-kind]")
    assert equipped() == ""
    drag(pool.first.get_by_role("button", name=re.compile("^اسحب")), worn.nth(2), "stickers-dragging")
    expect(row).to_have_text(["حرام عليك", "عفارم عليك", "يا نهار أبيض"])
    expect(rest).to_have_text(["أحلى فتي"])
    assert equipped() == ",".join(["chicken"]) or sql(f"select string_agg(slot::text || kind, ',' order by slot) from public.sticker_equipped where profile_id = '{uid}'") == "3chicken"
    drag(worn.nth(2).get_by_role("button", name=re.compile("^اسحب")), pool.first, "stickers-dragging-back")
    expect(row).to_have_text(["حرام عليك", "عفارم عليك", "أحلى فتي"])
    assert equipped() == ""
    # Dropping on nothing changes nothing.
    hx, hy = centre(pool.first.get_by_role("button", name=re.compile("^اسحب")))
    a.mouse.move(hx, hy); a.mouse.down(); a.mouse.move(hx, hy - 400, steps=5); a.mouse.up()
    expect(row).to_have_text(["حرام عليك", "عفارم عليك", "أحلى فتي"])
    ok("drag by the grip swaps a rest sticker with a worn one, both ways; a stray drop does nothing")

    # --- Empty drawer shows the shortcut back to the shop's sticker tab.
    sql(f"delete from public.sticker_equipped where profile_id = '{uid}'")
    fresh = phone("fresh")
    fresh.goto(BASE)
    fresh.get_by_placeholder("مثلًا: يحيى").fill("نور")
    fresh.get_by_role("button", name="الصورة طعمية").click()
    fresh.get_by_role("button", name="يلا نلعب").click()
    fresh.get_by_role("button", name="لمّ الشلة").wait_for()
    fresh.goto(BASE + "/shop/inventory")
    fresh.get_by_role("button", name="اكتشف استيكرات جديدة").click()
    expect(fresh.get_by_role("tab", name="الاستيكرات")).to_have_attribute("aria-selected", "true")
    fresh.screenshot(path=f"{OUT}/stickers-discover.png")
    ok("empty drawer links straight to the stickers tab")

    # --- Multiplayer: A reacts with the sticker it wears; B and C own nothing and still see it.
    a.goto(BASE + "/shop/inventory")
    a.locator("h2", has_text="باقي استيكراتك").locator("xpath=following-sibling::ul[1]/li").filter(has_text="يا نهار أبيض").get_by_role("button").first.click()
    a.get_by_role("button", name="بدّل عفارم عليك").click()
    expect(row).to_have_text(["حرام عليك", "يا نهار أبيض", "أحلى فتي"])
    a.goto(BASE)
    a.get_by_role("button", name="لمّ الشلة").click()
    a.get_by_role("button", name="المتكرر غلط").first.click()
    a.get_by_role("button", name="يلا بينا").click()
    a.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    code = a.url.rsplit("/", 1)[1]
    for page, name, avatar in ((b, "سارة", "طعمية"), (c, "عمر", "شاي صعيدي")):
        page.goto(f"{BASE}/r/{code}")
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button", name=f"الصورة {avatar}").click()
        page.get_by_role("button", name="احفظ وادخل اللعبة").click()
        expect(page.get_by_text("مستنيين الكبير يبدأ")).to_be_visible()
    expect(a.get_by_text("(3/20)")).to_be_visible(timeout=10_000)
    a.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    for pg, text in ((a, "مِصْر"), (b, "جمهورية مصر العربية"), (c, "فرنسا")):
        expect(pg.locator("#answer")).to_be_visible(timeout=10_000)
        pg.locator("#answer").fill(text)
        pg.get_by_role("button", name="ابعت").click()
    for pg in (a, b, c):
        expect(pg.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=10_000)
    a.get_by_role("button", name="تفاعل مع إجابة سارة").click(delay=550)
    picker = a.get_by_role("dialog")
    expect(picker).to_be_visible()
    expect(picker.get_by_role("button")).to_have_text(["حرام عليك", "يا نهار أبيض", "أحلى فتي"])
    a.screenshot(path=f"{OUT}/stickers-picker.png")
    picker.get_by_role("button", name="يا نهار أبيض", exact=True).click()
    for pg in (b, c):
        expect(pg.locator(".reaction-chip")).to_contain_text("يا نهار أبيض 1", timeout=10_000)
    assert sql("select count(*) from public.wallet_inventory where profile_id <> '" + uid + "' and sku like 'reaction-%'") == "0"
    b.wait_for_timeout(400)
    b.screenshot(path=f"{OUT}/stickers-seen-by-guest.png", full_page=True)
    ok("B and C, who own no stickers, see A's premium reaction")

    # The picker of a player who owns nothing is the free three.
    b.get_by_role("button", name="تفاعل مع إجابة هند").click(delay=550)
    expect(b.get_by_role("dialog").get_by_role("button")).to_have_text(["حرام عليك", "عفارم عليك", "أحلى فتي"])
    ok("a player with no stickers still has the free three")

    assert not errors, errors
    ok("no console errors")
    browser.close()
