"""Victory celebrations in one slot: shop, buying, switching, and what a room sees when a match ends.

Run with the local stand-in and a fresh disposable database, VITE_FAKKA=on. The parts (shop, match) do not depend on
each other: name one or more to run only those, each against its own database (scripts/e2e/reset-db.sh).
The match part plays no questions through the UI: it starts the game from the phones and settles it in SQL, as the
engine does, so that the winners are exactly the ones the server names.
"""
import os
import re
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect

base = os.getenv("E2E_BASE", "http://127.0.0.1:5173")
shots = os.getenv("E2E_SHOTS", "/tmp/qeshta-shots")
os.makedirs(shots, exist_ok=True)
NOPE, SUI, KING = "celebration-no-players", "celebration-suiii", "celebration-king"
HAND, BALAD, KO = "celebration-one-hand", "celebration-ibn-balad", "celebration-knockout"
ALL = (NOPE, SUI, KING, HAND, BALAD, KO)
NAME = {NOPE: "مفيش لعيبة", SUI: "SUIIII", KING: "الملك وصل", HAND: "كنت بلعب بإيد واحدة", BALAD: "ابن البلد", KO: "الضربة القاضية"}
# What a celebration takes on top of the podium's own animation, and how long the page keeps it at the most.
LENGTH = {NOPE: 3700, SUI: 3300, KING: 3700, HAND: 3800, BALAD: 3800, KO: 3800}
PARTS = sys.argv[1:] or ["shop", "match"]
LONG = "عبد الرحمن المنشاوي بك"
DB = os.getenv("E2E_DB", "qeshta_e2e")


def sql(q):
    return subprocess.check_output(["psql", "-d", DB, "-tAc", q], text=True).strip()


def script(text):
    return subprocess.run(["psql", "-q", "-d", DB, "-v", "ON_ERROR_STOP=1", "-f", "-"], input=text, text=True, check=True, capture_output=True).stdout


def ok(label):
    print("ok -", label, flush=True)


# Every show and every clip leaves a trace with its start and end.
PROBE = """
window.shows = []; window.clips = [];
window.Audio = class extends Audio {
  play() {
    if (!this.src.includes('celebration-')) return super.play()
    const clip = { file: this.src.split('/').pop(), from: performance.now(), to: null }
    window.clips.push(clip)
    const end = () => { clip.to ??= performance.now() }
    this.addEventListener('pause', end); this.addEventListener('ended', end)
    return super.play()
  }
}
const start = () => new MutationObserver(list => {
  for (const m of list) {
    for (const n of m.addedNodes) for (const act of [n, ...(n.querySelectorAll?.('[data-celebration]') ?? [])]) if (act.dataset?.celebration)
      window.shows.push({ node: act, sku: act.dataset.celebration, from: performance.now(), to: null,
        name: act.closest('[data-podium]').querySelector('[data-k=label] > span').textContent, said: act.querySelector('[role=status]').textContent })
    for (const n of m.removedNodes) for (const s of window.shows) if (!s.to && (s.node === n || n.contains(s.node))) s.to = performance.now()
  }
}).observe(document.body, { childList: true, subtree: true })
document.body ? start() : addEventListener('DOMContentLoaded', start)
"""
SHOWS = "window.shows.map(({ sku, name, said, from, to }) => ({ sku, name, said, from, to }))"
# The podium is exactly what it would have been without the celebration.
CLEAN = "[...document.querySelectorAll('[data-podium] [data-k]')].every(n => !n.style.transform)"


sql("update app_private.shop_rollout set enabled = true")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/google-chrome"),
                                args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    errors = []

    def phone(name, avatar="قطة", width=375, **extra):
        page = browser.new_page(viewport={"width": width, "height": 812}, has_touch=True, is_mobile=True, device_scale_factor=2, **extra)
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
        return sql(f"select id from public.player_profiles where display_name='{name}' order by created_at desc limit 1")

    def give(name, sku=None, frame=None, balance=2000):
        uid = owner(name)
        sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'give-{name}-{uid}', {balance})")
        if sku:
            dress = f"select public.purchase_item('{frame}',1,gen_random_uuid()); select public.equip_item('frame','{frame}');" if frame else ""
            sql(f"set role authenticated; set request.jwt.claim.sub='{uid}'; "
                f"select public.purchase_item('{sku}',1,gen_random_uuid()); select public.equip_item('celebration','{sku}'); {dress}")

    def fits(page):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "horizontal overflow"

    def ledger(uid):
        return sql(f"select count(*) || ':' || coalesce(sum(delta), 0) from wallet_ledger where profile_id='{uid}'")

    if "shop" in PARTS:
        # ── الكشك ──
        buyer = phone(LONG, "شاي صعيدي", 320)
        uid = owner(LONG)
        sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'part', 499)")
        buyer.goto(base + "/shop")
        buyer.get_by_role("tab", name="الاحتفالات").click()
        expect(buyer.get_by_text("لما تكسب، خلّي الشلة كلها تفتكرها.")).to_be_visible()
        for sku in ALL:
            card = buyer.get_by_role("button", name=re.compile(NAME[sku]))
            expect(card).to_contain_text("٥٠٠")
            expect(card).to_contain_text("فاضلك ١ فكّة")
            card.locator("svg").first.wait_for()
        for line in ("كنت فاكر إننا هنلعب بجد.", "الاستاد كله حافظ الاحتفال.", "العرش مستني صاحبه.",
                     "والتانية كانت مربوطة طول الجيم.", "الشارع كله شايلك على الأعناق.", "ضربة واحدة والحزام بتاعك."):
            expect(buyer.get_by_text(line)).to_be_visible()
        for width in (320, 375, 390, 430):
            buyer.set_viewport_size({"width": width, "height": 812})
            buyer.wait_for_timeout(300)
            fits(buyer)
            # The five tabs share one row at every width.
            tabs = buyer.get_by_role("tab")
            assert tabs.count() == 5
            boxes = [tabs.nth(i).bounding_box() for i in range(5)]
            assert all(b["x"] >= 0 and b["x"] + b["width"] <= width for b in boxes), boxes
            buyer.screenshot(path=f"{shots}/celebrations-shop-{width}.png")
        ok("six cards with their own art, line and server price at 320, 375, 390 and 430; five tabs fit")

        before = ledger(uid)
        for sku in ALL:
            buyer.set_viewport_size({"width": 320, "height": 812})
            buyer.get_by_role("button", name=re.compile(NAME[sku])).click()
            sheet = buyer.locator("dialog[aria-labelledby=item-title]")
            expect(sheet.get_by_text("فاضلك ١ فكّة")).to_be_visible()
            expect(sheet.get_by_role("button", name=re.compile("اشتريه"))).to_have_count(0)
            sheet.get_by_role("button", name="جرّب الاحتفال بالصوت").click()
            show = sheet.locator(f"[data-celebration={sku}]")
            show.wait_for(state="attached")
            podium = sheet.locator("[data-podium]")
            assert podium.count() == 3
            expect(podium.nth(1)).to_contain_text(LONG)
            buyer.wait_for_function("f => clips.at(-1)?.file === f && clips.at(-1).to === null", arg=sku + ".mp3")
            buyer.wait_for_timeout(2500)
            fits(buyer)
            box = podium.nth(1).bounding_box()
            assert 0 <= box["x"] and box["x"] + box["width"] <= 320, box
            buyer.screenshot(path=f"{shots}/celebrations-preview-{sku[12:]}-320.png")
            if sku != NOPE:
                expect(show).to_have_count(0, timeout=4000)
                assert buyer.evaluate(CLEAN), "the preview left the podium out of place"
            sheet.get_by_role("button", name="اقفل").click()
            expect(sheet).to_have_count(0)
            buyer.wait_for_function("clips.at(-1).to !== null", timeout=2000)
        assert ledger(uid) == before, "a preview touched the wallet"
        ok("the sheet previews it on a podium with sound and the player's own name, before buying and without enough Fakka; closing it stops the sound; nothing in the wallet moves")

        # The same preview at the widest phone.
        buyer.set_viewport_size({"width": 430, "height": 812})
        buyer.get_by_role("button", name=re.compile(NAME[KING])).click()
        buyer.locator("dialog[aria-labelledby=item-title]").get_by_role("button", name="جرّب الاحتفال بالصوت").click()
        buyer.wait_for_timeout(3300)
        buyer.screenshot(path=f"{shots}/celebrations-preview-king-430.png")
        buyer.locator("dialog[aria-labelledby=item-title]").get_by_role("button", name="اقفل").click()

        sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'rest', 2501)")
        buyer.set_viewport_size({"width": 390, "height": 812})
        buyer.goto(base + "/shop")
        buyer.get_by_role("tab", name="الاحتفالات").click()
        worn = lambda: sql(f"select coalesce(string_agg(sku, ','), '-') from wallet_equipped where profile_id='{uid}' and slot='celebration'")
        for sku, left, line in ((KING, 2500, "العرش جاهز. استنى تكسب!"), (SUI, 2000, "الاستاد جاهز. استنى تكسب!"), (HAND, 1500, "الحبل جاهز. استنى تكسب!"),
                                (BALAD, 1000, "الشارع جاهز. استنى تكسب!"), (KO, 500, "الحلبة جاهزة. استنى تكسب!"), (NOPE, 0, "القهوة جاهزة. استنى تكسب!")):
            buyer.get_by_role("button", name=re.compile(NAME[sku])).click()
            sheet = buyer.locator("dialog[open]")
            sheet.get_by_role("button", name="اشتريه بـ ٥٠٠ فكّة").click()
            sheet.get_by_text("الاحتفال بقى بتاعك!").wait_for()
            assert sql(f"select balance from wallets where profile_id='{uid}'") == str(left)
            sheet.get_by_role("button", name="شغّل الاحتفال").click()
            sheet.get_by_text(line).wait_for()
            assert worn() == sku
            sheet.get_by_role("button", name="تمام").click()
            expect(sheet).to_have_count(0)
            expect(buyer.get_by_role("button", name=re.compile(NAME[sku]))).to_contain_text("شغّالة")
        assert sql(f"select count(*) from wallet_equipped where profile_id='{uid}'") == "1", "one slot, one celebration"
        ok("buy and wear each, 500 each from the server; wearing another replaces the first")

        buyer.goto(base + "/shop/inventory")
        rows = buyer.locator("h2:has-text('احتفالات الفوز') + ul > li")
        expect(rows).to_have_count(6)
        for sku in (KING, SUI):
            rows.filter(has_text=NAME[sku]).get_by_role("button", name="شغّل " + NAME[sku]).click()
            expect(rows.filter(has_text="شغّال")).to_have_count(1)
            assert worn() == sku
        for width in (320, 430):
            buyer.set_viewport_size({"width": width, "height": 812})
            fits(buyer)
        rows.filter(has_text=NAME[SUI]).get_by_role("button", name="وقّف " + NAME[SUI]).click()
        expect(rows.filter(has_text="شغّال")).to_have_count(0)
        assert worn() == "-"
        buyer.screenshot(path=f"{shots}/celebrations-inventory.png")
        rows.filter(has_text=NAME[KING]).get_by_role("button", name="شغّل " + NAME[KING]).click()
        assert worn() == KING
        # A frame, a title, an entrance and a celebration live side by side.
        sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'extra', 1000)")
        sql(f"set role authenticated; set request.jwt.claim.sub='{uid}'; select public.purchase_item('frame-tea',1,gen_random_uuid()); select public.equip_item('frame','frame-tea');")
        assert sql(f"select count(*) from wallet_equipped where profile_id='{uid}'") == "2"
        ok("inventory wears, replaces and removes; a frame and a celebration are worn together")

    def drive(code, scores, replay=True):
        """Starts a one-question game from the host's seat and settles it in SQL with these points."""
        room = sql(f"select id from rooms where code='{code}'")
        host = sql(f"select auth_user_id from players where id=(select host_player_id from rooms where id='{room}')")
        again = f"set role authenticated; select set_config('request.jwt.claim.sub','{host}',false); select public.play_again('{room}'); reset role;" if sql(f"select phase from rooms where id='{room}'") == "FINISHED" else ""
        who = sql(f"select auth_user_id || '|' || display_name from players where room_id='{room}' and status='active' order by joined_at, id").splitlines()
        text = ["set client_min_messages = warning;", again,
                f"set role authenticated; select set_config('request.jwt.claim.sub','{host}',false);",
                f"select public.update_room_settings('{room}','closest',1,60); select public.start_game('{room}'); reset role;",
                f"select id as rid from public.rounds where room_id='{room}' and state='ANSWERING' order by started_at desc limit 1 \\gset"]
        # The last answer settles the round, so the points are set once everyone has answered.
        for line in who:
            uid, _ = line.split("|", 1)
            text.append(f"set role authenticated; select set_config('request.jwt.claim.sub','{uid}',false); select public.submit_answer(:'rid','100',gen_random_uuid(),1); reset role;")
        for line in who:
            uid, name = line.split("|", 1)
            text.append(f"update public.round_scores s set points = {scores.get(name, 0)} from public.players p where s.round_id = :'rid' and p.id = s.player_id and p.auth_user_id = '{uid}';")
        text += ["create temp table spare as select id from public.questions where game_type = 'closest' and status = 'published';",
                 "update public.questions set status = 'draft' where id in (select id from spare);",
                 f"set role authenticated; select set_config('request.jwt.claim.sub','{host}',false); select public.next_round('{room}'); reset role;",
                 "update public.questions set status = 'published' where id in (select id from spare);"]
        script("\n".join(text))
        assert sql(f"select phase from rooms where id='{room}'") == "FINISHED"

    def open_room(page):
        page.goto(base)
        page.get_by_role("button", name="لمّ الشلة").click()
        page.get_by_role("button", name="الأقرب صح").first.click()
        page.get_by_role("button", name="يلا بينا").click()
        page.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
        page.get_by_role("button", name=re.compile("نجرّب لوحدنا|يلا نبدأ")).wait_for()
        return page.url

    def enter(page, url):
        page.goto(url)
        page.get_by_role("button", name="ادخل الأوضة").click()

    if "match" in PARTS:
        host = phone("هند", "شاي صعيدي")
        ali, nour, salma = phone("علي", width=430), phone("نور", "فولة", 320), phone("سلمى", width=390)
        calm = phone("كريم", reduced_motion="reduce")
        give("هند", KING, "frame-tea")
        give("علي", SUI)
        give("نور", NOPE)
        give("سلمى")
        give("كريم", KING)
        url = open_room(host)
        code = url[-6:]
        guests = [ali, nour, salma, calm]
        for page in guests:
            enter(page, url)
        host.get_by_role("button", name="بروفايل كريم").wait_for()
        everyone = [host, *guests]
        # Only the host listens (a host's room sound is on by default, a guest's is off); everyone else watches in silence.
        spent0 = {n: ledger(owner(n)) for n in ("هند", "علي", "نور", "سلمى", "كريم")}

        def shows(page):
            return page.evaluate(SHOWS)

        # ── The host wins alone ──
        drive(code, {"هند": 30, "علي": 10, "نور": 10, "سلمى": 0, "كريم": 0})
        for page in everyone:
            page.wait_for_function("shows.length >= 1", timeout=20000)
        # Nothing waits for it: the podium, the scores and the way out are all there while it plays.
        for page in everyone:
            expect(page.get_by_text("خلصت يا معلم!")).to_be_visible()
            expect(page.locator("[data-podium]")).to_have_count(3)
        assert host.evaluate("shows[0].to") is None
        host.get_by_role("button", name="واحدة كمان؟").click(trial=True)
        for page in everyone:
            fits(page)
        host.wait_for_timeout(1900)
        host.screenshot(path=f"{shots}/celebrations-king-room.png")
        host.wait_for_function("shows.length === 1 && shows[0].to", timeout=15000)
        seen = shows(host)[0]
        assert seen["sku"] == KING and seen["name"] == "هند" and seen["said"].startswith("هند كسب اللمّة"), seen
        length = seen["to"] - seen["from"]
        assert LENGTH[KING] + 500 <= length <= LENGTH[KING] + 1700, length
        host.screenshot(path=f"{shots}/celebrations-after-king.png")
        for page in guests:
            s = shows(page)
            assert [x["sku"] for x in s] == [KING] and s[0]["name"] == "هند", s
        # The reduced-motion phone gets the still frame, briefly, with no sound.
        calm_show = shows(calm)[0]
        calm.wait_for_function("shows[0].to", timeout=8000)
        assert shows(calm)[0]["to"] - calm_show["from"] < 4200
        assert calm.evaluate("clips.length") == 0
        for page in (ali, nour, salma):
            assert page.evaluate("clips.length") == 0, "a muted phone made a noise"
        clips = [c for c in host.evaluate("clips") if c["to"] is None or c["to"] - c["from"] > 300]
        assert [c["file"] for c in clips] == [KING + ".mp3"], clips
        ok("the host's celebration plays on the podium of every phone, on the host's own step, without blocking the page; reduced motion gets a still; only the listener hears it")

        for page in everyone:
            page.wait_for_function("document.querySelectorAll('[data-celebration]').length === 0", timeout=15000)
            assert page.evaluate(CLEAN), "the show left the podium out of place"
        ok("afterwards the podium is exactly as it always was")

        # ── A tie ──
        host.get_by_role("button", name="واحدة كمان؟").click()
        for page in everyone:
            expect(page.get_by_text(re.compile("نجرّب لوحدنا|يلا نبدأ|مستنيين الكبير يبدأ")).first).to_be_visible(timeout=15000)
        for page in everyone:
            page.evaluate("shows.length = 0; clips.length = 0")
        drive(code, {"هند": 30, "علي": 30, "نور": 0, "سلمى": 0, "كريم": 0})
        host.wait_for_function("shows.length === 2 && shows[1].to", timeout=25000)
        two = shows(host)
        assert [(s["sku"], s["name"]) for s in two] == [(KING, "هند"), (SUI, "علي")], two
        assert two[1]["from"] >= two[0]["to"] - 1, "the two shows overlap"
        for s in two:
            assert LENGTH[s["sku"]] <= s["to"] - s["from"] <= LENGTH[s["sku"]] + 1700, s
        clips = [c for c in host.evaluate("clips") if c["to"] is None or c["to"] - c["from"] > 300]
        assert [c["file"] for c in clips] == [KING + ".mp3", SUI + ".mp3"], clips
        assert clips[1]["from"] >= clips[0]["to"] - 1, "the two sounds overlap"
        for page in (ali, nour, salma):
            page.wait_for_function("shows.length === 2 && shows[1].to", timeout=25000)
        ok("a tie plays both winners' shows one after the other in the server's order, each on its own step, never overlapping, never shortened")

        # ── Refresh, reconnect and the same snapshot twice ──
        for page in (host, ali):
            page.reload()
            expect(page.get_by_text("خلصت يا معلم!")).to_be_visible()
        host.context.set_offline(True)
        host.wait_for_timeout(1500)
        host.context.set_offline(False)
        host.wait_for_timeout(3500)
        for page in (host, ali):
            assert page.evaluate("shows.length") == 0, "a refresh replayed the show"
        ok("refresh and reconnect replay nothing")

        # ── A winner with nothing equipped, then a match nobody scored in ──
        host.get_by_role("button", name="واحدة كمان؟").click()
        for page in everyone:
            expect(page.get_by_text(re.compile("نجرّب لوحدنا|يلا نبدأ|مستنيين الكبير يبدأ")).first).to_be_visible(timeout=15000)
            page.evaluate("shows.length = 0; clips.length = 0")
        drive(code, {"سلمى": 30})
        for page in everyone:
            expect(page.get_by_text("خلصت يا معلم!")).to_be_visible(timeout=20000)
        host.wait_for_timeout(2500)
        for page in everyone:
            assert page.evaluate("shows.length") == 0, "a winner with no celebration got one"
        host.get_by_role("button", name="واحدة كمان؟").click()
        for page in everyone:
            expect(page.get_by_text(re.compile("نجرّب لوحدنا|يلا نبدأ|مستنيين الكبير يبدأ")).first).to_be_visible(timeout=15000)
        drive(code, {})
        host.wait_for_timeout(3500)
        for page in everyone:
            assert page.evaluate("shows.length") == 0, "an empty match got a celebration"
        ok("no celebration for a winner without one, nor for a match nobody scored in")

        # ── The player who wins with the third one: the cafe, on the narrowest phone ──
        host.get_by_role("button", name="واحدة كمان؟").click()
        for page in everyone:
            expect(page.get_by_text(re.compile("نجرّب لوحدنا|يلا نبدأ|مستنيين الكبير يبدأ")).first).to_be_visible(timeout=15000)
            page.evaluate("shows.length = 0; clips.length = 0")
        drive(code, {"نور": 30})
        nour.wait_for_function("shows.length === 1", timeout=20000)
        nour.wait_for_timeout(3300)
        nour.screenshot(path=f"{shots}/celebrations-no-players-320.png")
        nour.wait_for_function("shows[0].to", timeout=8000)
        assert shows(nour)[0]["name"] == "نور" and shows(nour)[0]["sku"] == NOPE
        for page in everyone:
            expect(page.get_by_text("خلصت يا معلم!")).to_be_visible()
        ok("a guest who wins with مفيش لعيبة shows it to the room")

        # ── The same guest again, once with each of the street, the rope and the ring ──
        winner = owner("نور")
        for sku in (HAND, BALAD, KO):
            sql(f"set role authenticated; set request.jwt.claim.sub='{winner}'; "
                f"select public.purchase_item('{sku}',1,gen_random_uuid()); select public.equip_item('celebration','{sku}');")
            host.get_by_role("button", name="واحدة كمان؟").click()
            for page in everyone:
                expect(page.get_by_text(re.compile("نجرّب لوحدنا|يلا نبدأ|مستنيين الكبير يبدأ")).first).to_be_visible(timeout=15000)
                page.evaluate("shows.length = 0; clips.length = 0")
            drive(code, {"نور": 30, "علي": 10})
            nour.wait_for_function("shows.length === 1", timeout=20000)
            nour.wait_for_timeout(2900)
            fits(nour)
            nour.screenshot(path=f"{shots}/celebrations-{sku[12:]}-320.png")
            for page in everyone:
                page.wait_for_function("shows.length === 1 && shows[0].to", timeout=15000)
                assert [(s["sku"], s["name"]) for s in shows(page)] == [(sku, "نور")], shows(page)
                assert page.evaluate(CLEAN), "the show left the podium out of place"
            s = shows(host)[0]
            assert LENGTH[sku] <= s["to"] - s["from"] <= LENGTH[sku] + 1700, s
            assert [c["file"] for c in host.evaluate("clips")] == [sku + ".mp3"], host.evaluate("clips")
        ok("كنت بلعب بإيد واحدة, ابن البلد and الضربة القاضية each play once for the whole room, at full length, and leave the podium as it was")
        spent0["نور"] = ledger(winner)

        # ── Nothing moved in anyone's wallet because of a show ──
        for n, before in spent0.items():
            assert ledger(owner(n)) == before, (n, before, ledger(owner(n)))
        ok("no show ever touched a wallet")
        sql(f"delete from rooms where code='{code}'")

    assert not errors, errors
    print("CELEBRATIONS OK")
