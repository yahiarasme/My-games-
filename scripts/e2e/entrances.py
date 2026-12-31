"""Five lobby entrances in one slot: buying, switching, one shared queue, openings, mute, reduced motion.

Run with the local stand-in and a fresh disposable database, VITE_FAKKA=on. The parts (shop, lobby, openings) do not
depend on each other: name one or more to run only those, each against its own database.
"""
import os
import re
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect

base = os.getenv("E2E_BASE", "http://127.0.0.1:5173")
shots = os.getenv("E2E_SHOTS", "/tmp/qeshta-shots")
os.makedirs(shots, exist_ok=True)
TUK, ZAFFA, SILENT, STAR, BIKER = "entrance-tuktuk", "entrance-zaffa", "entrance-silent", "entrance-superstar", "entrance-biker"
LENGTH = {TUK: 5150, ZAFFA: 5500, SILENT: 5000, STAR: 5900, BIKER: 6000}
BADGE = {TUK: "دخلة التوكتوك", ZAFFA: "دخلة الزفّة البلدي", SILENT: "دخلة في صمت", STAR: "دخلة نجم الشباك", BIKER: "دخلة عريس الجنة"}
PARTS = sys.argv[1:] or ["shop", "lobby", "openings"]
LONG, LONG2 = "عبد الرحمن المنشاوي بك", "عبد الحميد أبو الفتوح"


def sql(q):
    return subprocess.check_output(["psql", "-d", os.getenv("E2E_DB", "qeshta_e2e"), "-tAc", q], text=True).strip()


def ok(label):
    print("ok -", label, flush=True)


# Every scene and every clip leaves a trace with its start and end.
PROBE = """
window.scenes = []; window.clips = [];
window.Audio = class extends Audio {
  play() {
    if (!this.src.includes('entrance-')) return super.play()
    const clip = { file: this.src.split('/').pop(), from: performance.now(), to: null }
    window.clips.push(clip)
    const end = () => { clip.to ??= performance.now() }
    this.addEventListener('pause', end); this.addEventListener('ended', end)
    return super.play()
  }
}
const kind = n => 'entrance-' + (['zaffa', 'silent', 'superstar', 'biker'].find(c => n.classList.contains(c)) ?? 'tuktuk')
const start = () => new MutationObserver(list => {
  for (const m of list) {
    for (const n of m.addedNodes) if (n.classList?.contains('ride-lobby'))
      window.scenes.push({ node: n, sku: kind(n), name: (n.querySelector('.fit-text')).textContent, from: performance.now(), to: null })
    for (const n of m.removedNodes) for (const s of window.scenes) if (s.node === n) s.to = performance.now()
  }
}).observe(document.body, { childList: true })
document.body ? start() : addEventListener('DOMContentLoaded', start)
"""
SCENES = "window.scenes.map(({ sku, name, from, to }) => ({ sku, name, from, to }))"


sql("update app_private.shop_rollout set enabled = true")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/google-chrome"),
                                args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    errors = []

    def phone(name, avatar="قطة", width=375, **extra):
        page = browser.new_page(viewport={"width": width, "height": 812}, has_touch=True, is_mobile=True, **extra)
        page.set_default_timeout(20000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(PROBE)
        page.goto(base)
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button", name="الصورة " + avatar).click()
        page.get_by_role("button", name="يلا نلعب").click()
        page.get_by_role("button", name="لمّ الشلة").wait_for()
        return page

    def owner(name):
        return sql(f"select id from public.player_profiles where display_name='{name}'")

    def give(name, sku, frame=None):
        uid = owner(name)
        dress = f"select public.purchase_item('{frame}',1,gen_random_uuid()); select public.equip_item('frame','{frame}');" if frame else ""
        sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'give-{sku}-{uid}', 800); "
            f"set role authenticated; set request.jwt.claim.sub='{uid}'; "
            f"select public.purchase_item('{sku}',1,gen_random_uuid()); select public.equip_item('entrance','{sku}'); {dress}")

    def open_room(page):
        page.goto(base)
        page.get_by_role("button", name="لمّ الشلة").click()
        page.get_by_role("button", name="المتكرر غلط").first.click()
        page.get_by_role("button", name="يلا بينا").click()
        page.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
        page.get_by_role("button", name=re.compile("نجرّب لوحدنا|يلا نبدأ")).wait_for()
        return page.url

    def enter(page, url):
        page.goto(url)
        page.get_by_role("button", name="ادخل الأوضة").click()

    def fits(page):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "horizontal overflow"

    if "shop" in PARTS:
        # ── الكشك ──
        buyer = phone(LONG, "شاي صعيدي", 320)
        uid = owner(LONG)
        sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'part', 499)")
        buyer.goto(base + "/shop")
        buyer.get_by_role("tab", name="الدخلات").click()
        cards = buyer.get_by_role("tabpanel").or_(buyer.locator("main")).first
        for name, line in (("وسّع يا عم", None), ("الزفّة البلدي", "الشلة كلها هتعرف إنك وصلت."), ("في صمت", "الهيبة مش محتاجة دوشة."),
                           ("نجم الشباك", "الشلة كلها كومبارس وإنت البطل."), ("عريس الجنة", "وسّع كده عشان الفرامل بايظة.")):
            card = buyer.get_by_role("button", name=re.compile(name))
            expect(card).to_contain_text("٥٠٠")
            expect(card).to_contain_text("فاضلك ١ فكّة")
            if line:
                expect(card).to_contain_text(line)
                card.locator("svg").first.wait_for()
        for width in (320, 375, 430):
            buyer.set_viewport_size({"width": width, "height": 812})
            buyer.wait_for_timeout(300)
            fits(buyer)
            buyer.screenshot(path=f"{shots}/entrances-shop-{width}.png")
        ok("five cards with their own art, line and server price at 320, 375 and 430")

        for name, css, file in (("الزفّة البلدي", ".zaffa", "entrance-zaffa.mp3"), ("في صمت", ".silent", "entrance-silent.mp3"),
                                ("نجم الشباك", ".superstar", "entrance-superstar.mp3"), ("عريس الجنة", ".biker", "entrance-biker.mp3")):
            buyer.get_by_role("button", name=re.compile(name)).click()
            sheet = buyer.locator("dialog[aria-labelledby=item-title]")
            expect(sheet.get_by_text("فاضلك ١ فكّة")).to_be_visible()
            expect(sheet.get_by_role("button", name=re.compile("اشتريه"))).to_have_count(0)
            sheet.get_by_role("button", name="جرّب الدخلة بالصوت").click()
            scene = buyer.locator(".ride-preview" + css)
            scene.wait_for()
            # The whole phone, not a box inside the sheet.
            box = scene.bounding_box()
            assert (box["x"], box["y"], box["width"], box["height"]) == (0, 0, buyer.viewport_size["width"], 812), box
            buyer.wait_for_timeout(700)
            buyer.screenshot(path=f"{shots}/entrances-preview-{css[1:]}.png")
            expect(scene.locator(".fit-text").first).to_have_text(LONG)
            assert "tea" in scene.locator(".avatar-frame img").first.get_attribute("src")
            buyer.wait_for_function("f => clips.at(-1)?.file === f && clips.at(-1).to === null", arg=file)
            if css == ".zaffa":
                # Escape and the button both stop it, sound included, and the sheet stays open.
                buyer.keyboard.press("Escape")
                expect(scene).to_have_count(0)
                expect(sheet).to_be_visible()
                sheet.get_by_role("button", name="جرّب الدخلة بالصوت").click()
                scene.wait_for()
                buyer.get_by_role("button", name="وقّف المعاينة").click()
                expect(scene).to_have_count(0)
                assert buyer.evaluate("clips.at(-1).to !== null")
            else:
                expect(scene).to_have_count(0, timeout=8000)
            sheet.get_by_role("button", name="اقفل").click()
            expect(sheet).to_have_count(0)
        ok("full preview with sound, real avatar and name, before buying and without enough Fakka")

        sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'rest', 2001)")
        buyer.goto(base + "/shop")
        buyer.get_by_role("tab", name="الدخلات").click()
        worn = lambda: sql(f"select coalesce(string_agg(sku, ','), '-') from wallet_equipped where profile_id='{uid}' and slot='entrance'")
        for name, sku, left in (("الزفّة البلدي", ZAFFA, 2000), ("في صمت", SILENT, 1500), ("نجم الشباك", STAR, 1000), ("عريس الجنة", BIKER, 500), ("وسّع يا عم", TUK, 0)):
            buyer.get_by_role("button", name=re.compile(name)).click()
            sheet = buyer.locator("dialog[open]")
            sheet.get_by_role("button", name="اشتريه بـ ٥٠٠ فكّة").click()
            sheet.get_by_text("الدخلة بقت بتاعتك!").wait_for()
            assert sql(f"select balance from wallets where profile_id='{uid}'") == str(left)
            sheet.get_by_role("button", name="شغّل الدخلة").click()
            sheet.get_by_text({ZAFFA: "الزفّة البلدي مستنياك!", SILENT: "من غير ولا كلمة", TUK: "دخلة التوكتوك شغّالة!",
                               STAR: "الكاميرات مستنياك يا نجم!", BIKER: "الموتوسيكل سخن ومستنيك!"}[sku]).wait_for()
            assert worn() == sku
            sheet.get_by_role("button", name="تمام").click()
            expect(sheet).to_have_count(0)
            expect(buyer.get_by_role("button", name=re.compile(name))).to_contain_text("شغّالة")
        ok("buy and equip each, one at a time, 500 each from the server")

        buyer.goto(base + "/shop/inventory")
        rows = buyer.locator("h2:has-text('دخلة اللمّة') + ul > li")
        expect(rows).to_have_count(5)
        for name, sku in (("الزفّة البلدي", ZAFFA), ("نجم الشباك", STAR), ("عريس الجنة", BIKER), ("في صمت", SILENT)):
            rows.filter(has_text=name).get_by_role("button", name="شغّل " + name).click()
            expect(rows.filter(has_text="شغّالة")).to_have_count(1)
            expect(rows.filter(has_text="شغّالة")).to_contain_text(name)
            assert worn() == sku
        for width in (320, 375, 430):
            buyer.set_viewport_size({"width": width, "height": 812})
            fits(buyer)
        rows.filter(has_text="في صمت").scroll_into_view_if_needed()
        buyer.screenshot(path=f"{shots}/entrances-inventory.png")
        rows.filter(has_text="في صمت").get_by_role("button", name="وقّف في صمت").click()
        expect(rows.filter(has_text="شغّالة")).to_have_count(0)
        assert worn() == "-"
        rows.filter(has_text="في صمت").get_by_role("button", name="شغّل في صمت").click()
        expect(rows.filter(has_text="شغّالة")).to_have_count(1)
        ok("inventory switches, replaces and turns off")

    if "lobby" in PARTS:
        # ── Five guests with five different entrances, in the same moment ──
        host = phone("هند", "شاي صعيدي")
        g1, g2 = phone("علي", width=430), phone("نور", "فولة")
        give("علي", TUK)
        buyer = phone(LONG, "شاي صعيدي", 320)
        give("نور", ZAFFA)
        give(LONG, SILENT)
        g3, g4 = phone("ليلى", "شاي صعيدي", 320), phone(LONG2, "فولة")
        give("ليلى", STAR, "frame-sun")
        give(LONG2, BIKER, "frame-spark")
        calm = phone("سلمى", reduced_motion="reduce")
        url = open_room(host)
        room = sql("select id from rooms order by created_at desc limit 1")
        enter(calm, url)
        calm.get_by_role("button", name="بروفايل هند").wait_for()
        guests = [g1, g2, buyer, g3, g4]
        for page in guests:
            page.goto(url)
            page.get_by_role("button", name="ادخل الأوضة").wait_for()
        for page in guests:
            page.get_by_role("button", name="ادخل الأوضة").evaluate("b => setTimeout(() => b.click(), 50)")
        host.wait_for_function("scenes.length === 5 && scenes[4].to", timeout=45000)
        seen = host.evaluate(SCENES)
        assert {(s["sku"], s["name"]) for s in seen} == {(TUK, "علي"), (ZAFFA, "نور"), (SILENT, LONG), (STAR, "ليلى"), (BIKER, LONG2)}, seen
        for s in seen:
            length = s["to"] - s["from"]
            assert LENGTH[s["sku"]] - 40 <= length <= LENGTH[s["sku"]] + 500, (s["sku"], length)
        for a, b in zip(seen, seen[1:]):
            assert b["from"] >= a["to"] - 1, "scenes overlap"
        # React runs effects twice in development; the first clip of each pair never sounds.
        clips = [c for c in host.evaluate("clips") if c["to"] is None or c["to"] - c["from"] > 50]
        assert [c["file"] for c in clips] == [s["sku"] + ".mp3" for s in seen]
        for a, b in zip(clips, clips[1:]):
            assert a["to"] is not None and b["from"] >= a["to"] - 1, "sounds overlap"
        ok("five different entrances, one queue, full length, no overlap in picture or sound")
        assert calm.evaluate("scenes.length") == 0 and calm.evaluate("clips.length") == 0
        for page in guests:
            # Guests start muted: they watch, they do not make a noise.
            assert page.evaluate("clips.length") == 0
            assert page.evaluate("scenes.length") >= 1
        ok("reduced motion skips the show, guests stay muted")
        for sku in LENGTH:
            expect(host.get_by_role("img", name=BADGE[sku], exact=True)).to_have_count(1)
        expect(host.locator("[data-entrance]")).to_have_count(5)
        expect(host.locator(".ride")).to_have_count(0)
        host.screenshot(path=f"{shots}/entrances-lobby.png")
        ok("each badge matches its owner's entrance")

        # ── Late joiner, private replay, refresh, reconnect ──
        late = phone("كريم", width=320)
        enter(late, url)
        late.get_by_role("button", name="بروفايل نور").click()
        expect(late.locator(".ride-lobby")).to_have_count(0)
        before = host.evaluate("scenes.length")
        late.get_by_role("button", name="شوف الدخلة").click()
        expect(late.locator(".ride-preview.zaffa .fit-text")).to_have_text("نور")
        late.wait_for_timeout(700)
        late.get_by_role("button", name="وقّف الدخلة").click()
        expect(late.locator(".ride")).to_have_count(0)
        late.get_by_role("button", name="اقفل", exact=True).click()
        expect(late.get_by_role("dialog")).to_have_count(0)
        for who, css in ((LONG, "silent"), ("ليلى", "superstar"), (LONG2, "biker")):
            late.get_by_role("button", name="بروفايل " + who).click()
            late.get_by_role("button", name="شوف الدخلة").click()
            expect(late.locator(f".ride-preview.{css} .fit-text").first).to_have_text(who)
            late.keyboard.press("Escape")
            expect(late.locator(".ride")).to_have_count(0)
            late.get_by_role("button", name="اقفل", exact=True).click()
            expect(late.get_by_role("dialog")).to_have_count(0)
        assert host.evaluate("scenes.length") == before
        ok("late joiner replays privately from the profile, the right entrance each time")
        for page in (g2, host):
            page.reload()
            page.locator("[data-entrance]").first.wait_for()
        host.context.set_offline(True)
        host.wait_for_timeout(1500)
        host.context.set_offline(False)
        host.wait_for_timeout(2500)
        assert host.evaluate("scenes.length") == 0 and g2.evaluate("scenes.length") == 0
        ok("refresh and reconnect replay nothing")
        sql(f"delete from rooms where id='{room}'")

    if "openings" in PARTS:
        g1, g2, late = phone("علي", width=430), phone("نور", "فولة"), phone("كريم", width=320)
        buyer = phone(LONG, "شاي صعيدي", 320)
        give("علي", TUK)
        give("نور", ZAFFA)
        give(LONG, SILENT)
        g3, g4 = phone("ليلى", "شاي صعيدي"), phone(LONG2, "فولة")
        give("ليلى", STAR, "frame-sun")
        give(LONG2, BIKER)
        # ── The host opens the game with each entrance ──
        for name, sku, start_during in (("نور", ZAFFA, False), (LONG, SILENT, True), ("علي", TUK, False), ("ليلى", STAR, False), (LONG2, BIKER, True)):
            boss = {"نور": g2, LONG: buyer, "علي": g1, "ليلى": g3, LONG2: g4}[name]
            other = g2 if start_during else late
            url = open_room(boss)
            code = url[-6:]
            assert boss.evaluate("scenes.length") == 0, "the host never plays on creating the room"
            enter(other, url)
            if start_during:
                boss.wait_for_function("scenes.length === 1", timeout=15000)
            else:
                boss.get_by_role("button", name="بروفايل كريم").wait_for()
            boss.get_by_role("button", name="يلا نبدأ").click()
            if start_during:
                boss.get_by_text("هنبدأ بعد الدخلات").wait_for(timeout=3000)
            for page in (boss, other):
                page.wait_for_function("n => scenes.at(-1)?.name === n", arg=name, timeout=15000)
            assert sql(f"select phase from rooms where code='{code}'") == "LOBBY"
            boss.wait_for_function("scenes.at(-1).to", timeout=9000)
            assert sql(f"select phase from rooms where code='{code}'") == "LOBBY", "the round started under the entrance"
            for page in (boss, other):
                expect(page.locator("#answer")).to_be_visible(timeout=12000)
                expect(page.locator(".ride")).to_have_count(0)
            # The other phone polls here (the stand-in has no realtime), so only the host's own clock is exact.
            for s in boss.evaluate(SCENES):
                assert s["to"] - s["from"] >= LENGTH[s["sku"]] - 40, ("cut short", s)
            assert [s["sku"] for s in boss.evaluate(SCENES)] == ([ZAFFA] if start_during else []) + [sku]
            left = float(sql(f"select extract(epoch from deadline_at - clock_timestamp()) from rounds r join rooms o on o.id=r.room_id where o.code='{code}' order by r.started_at desc limit 1"))
            total = float(sql(f"select (settings->>'answer_seconds')::int from rooms where code='{code}'"))
            assert left > total - 4, (left, total)
            sql(f"delete from rooms where code='{code}'")
            ok(f"{sku} opens the game in full" + (", after a guest's own entrance" if start_during else "") + ", then a fresh timer")

    assert not errors, errors
    print("ENTRANCES OK")
