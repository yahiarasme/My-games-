"""The whole sticker system with separate players: buy, wear, react and hear, on the real SQL.

A (host) owns chicken and frog, B only the free three, C the cat, D is in the room and never answers. Each is its own
browser context with its own account. Sounds are checked by playback: the probe names every decoded clip and records each
AudioBufferSourceNode start, stop and end, and each preview that really advanced. There is no Realtime here (polling only),
and hidden tabs are simulated. Needs VITE_FAKKA=on in .env.local. Run after scripts/e2e/reset-db.sh.
"""
import json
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
API = "http://localhost:54321/rest/v1/rpc/"
KINDS = ["pro", "laugh", "doubt", "chicken", "donkey", "croc", "cat", "frog", "rooster"]
NAME = {"pro": "حرام عليك", "laugh": "عفارم عليك", "doubt": "أحلى فتي", "chicken": "يا نهار أبيض", "frog": "إنت بتقول إيه؟",
        "cat": "قفشتك", "croc": "مش قادر", "donkey": "أستاذ ورئيس قسم", "rooster": "اتعلم يا ابني"}

PROBE = """(() => {
  const names = new WeakMap(), log = window.__log = [], clips = window.__clips = {}
  const read = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function () {
    const data = await read.call(this)
    const file = this.url.match(/sounds\\/([\\w-]+)\\.mp3/)
    if (file) names.set(data, file[1])
    return data
  }
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = async function (data) {
    const name = names.get(data), buffer = await decode.call(this, data)
    names.set(buffer, name)
    const wave = buffer.getChannelData(0)
    let peak = 0
    for (let i = 0; i < wave.length; i += 7) peak = Math.max(peak, Math.abs(wave[i]))
    clips[name] = { duration: buffer.duration, peak }
    return buffer
  }
  const { start, stop } = AudioBufferSourceNode.prototype
  const note = (what, node) => log.push({ what, cue: names.get(node.buffer), running: node.context.state === 'running' })
  AudioBufferSourceNode.prototype.start = function (...args) {
    note('start', this)
    this.addEventListener('ended', () => note('end', this))
    return start.apply(this, args)
  }
  AudioBufferSourceNode.prototype.stop = function (...args) { note('stop', this); return stop.apply(this, args) }
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const cue = (this.src.match(/sounds\\/([\\w-]+)\\.mp3/) || [])[1]
    this.addEventListener('timeupdate', () => { if (this.currentTime > 0 && !this.__heard) { this.__heard = true; log.push({ what: 'preview', cue }) } })
    return play.call(this)
  }
  let hidden = false
  Object.defineProperty(document, 'hidden', { get: () => hidden })
  Object.defineProperty(document, 'visibilityState', { get: () => hidden ? 'hidden' : 'visible' })
  window.__hide = value => { hidden = value; document.dispatchEvent(new Event('visibilitychange')) }
})()"""


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


def ok(label):
    print("ok -", label, flush=True)


sql("update app_private.shop_rollout set enabled = true")
sql("update game_types set is_enabled = true, is_testing = false")
for i in range(4):
    sql(f"""with q as (insert into questions(game_type, prompt, difficulty, status, options, pack_id)
          select 'common', 'إيه المشترك {i}؟', (array['easy','medium','hard'])[1+{i}%3], 'published', '["تفاح","موز","برتقال","عنب"]',
                 (select pack_id from app_private.library_games where game_type='common' limit 1) returning id)
        insert into private_answer_keys(question_id, accepted_answers) select id, '[{{"answer":"فاكهة","aliases":[]}}]'::jsonb from q""")

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def context(name, width, **more):
        ctx = browser.new_context(viewport={"width": width, "height": 844}, device_scale_factor=2, locale="ar", is_mobile=True, has_touch=True, **more)
        ctx.add_init_script(PROBE)
        page = ctx.new_page()
        page.set_default_timeout(10_000)
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        # Refused calls answer 400, and this test cuts the network on purpose.
        expected = ("websocket", "realtime", "status of 400", "err_internet_disconnected", "err_failed")
        page.on("console", lambda m: m.type == "error" and not any(x in m.text.lower() for x in expected) and errors.append(f"{name} console: {m.text}"))
        return page

    def player(name, avatar, width):
        page = context(name, width)
        page.goto(BASE)
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button", name=f"الصورة {avatar}").click()
        page.get_by_role("button", name="يلا نلعب").click()
        page.get_by_role("button", name="لمّ الشلة").wait_for()
        return page, sql(f"select id from public.player_profiles where display_name = '{name}'")

    def rpc(page, fn, args):
        """The same request a modified client could send, with this player's own session. Returns the error code or 'ok'."""
        return page.evaluate("""async ([url, body]) => {
          const r = await fetch(url, { method: 'POST', body, headers: { 'content-type': 'application/json',
            authorization: 'Bearer ' + JSON.parse(localStorage['qeshta-auth']).access_token } })
          return r.ok ? 'ok' : (await r.json()).message }""", [API + fn, json.dumps(args)])

    def cues(page):
        return page.evaluate("__log.filter(e => e.what === 'start' && e.running && e.cue.startsWith('reaction-')).map(e => e.cue.slice(9))")

    def quiet(*pages):
        for page in pages:
            page.evaluate("__log.length = 0")

    def heard(page, *kinds):
        """Exactly these reaction sounds, in order, since the last quiet(): waits for them, then for one more poll."""
        page.wait_for_function("n => __log.filter(e => e.what === 'start' && (e.cue || '').startsWith('reaction-')).length >= n", arg=len(kinds), timeout=10_000)
        assert cues(page) == list(kinds), (cues(page), kinds)

    def polled(*pages):
        """Two more identical snapshots each."""
        for page in pages:
            for _ in range(2):
                with page.expect_response(lambda r: "get_room_snapshot" in r.url):
                    page.evaluate("window.dispatchEvent(new Event('focus'))")
        pages[0].wait_for_timeout(150)

    def fits(page, label, scope="body"):
        """No sideways scroll, every control inside the screen, and no two sibling controls on top of each other."""
        assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "overflow: " + label
        bad = page.evaluate("""scope => {
          const root = document.querySelector('dialog[open]') || document.querySelector(scope)
          const all = [...root.querySelectorAll('button')].filter(b => !b.closest('[inert]') && b.checkVisibility()).map(b => [b, b.getBoundingClientRect()]).filter(x => x[1].width)
          const out = all.filter(x => x[1].left < -1 || x[1].right > innerWidth + 1).map(x => x[0].ariaLabel || x[0].textContent)
          for (const [a, r] of all) for (const [b, q] of all) {
            const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top)
            const small = Math.min(r.width * r.height, q.width * q.height)
            // Corner buttons sit on their own card by design; anything else sharing a quarter of its area is a collision.
            const own = a.closest('li') && a.closest('li') === b.closest('li')
            // Content scrolls under the pinned footer and the floating chat button.
            const pinned = x => { for (; x; x = x.parentElement) if (/fixed|sticky/.test(getComputedStyle(x).position)) return true; return false }
            const floating = pinned(a) !== pinned(b)
            if (a !== b && !own && !floating && w > 0 && h > 0 && w * h > small / 4) out.push((a.ariaLabel || a.textContent) + ' / ' + (b.ariaLabel || b.textContent))
          }
          return out }""", scope)
        assert not bad, (label, bad)

    def press(page, target):
        """A real touch, held until the picker opens."""
        card = page.get_by_role("button", name=f"تفاعل مع إجابة {target}")
        card.scroll_into_view_if_needed()
        box = card.bounding_box()
        touch = page.context.new_cdp_session(page)
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": box["x"] + box["width"] / 2, "y": box["y"] + box["height"] / 2}]})
        picker = page.get_by_role("dialog")
        expect(picker).to_be_visible()
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        return picker

    def react(page, target, kind):
        picker = press(page, target)
        picker.get_by_role("button", name=NAME[kind], exact=True).tap()
        expect(picker).not_to_be_visible()

    def offered(page, target):
        picker = press(page, target)
        kinds = picker.locator("[data-kind]").evaluate_all("b => b.map(x => x.dataset.kind)")
        page.keyboard.press("Escape")
        expect(picker).not_to_be_visible()
        return kinds

    a, ida = player("هند", "قشطة", 390)
    b, idb = player("سارة", "طعمية", 320)
    c, idc = player("عمر", "شاي صعيدي", 360)
    d, idd = player("نور", "طعمية", 430)
    assert len({ida, idb, idc, idd}) == 4
    sql(f"select app_private.post_ledger_entry('{ida}', 'ad', 'qa-a', 250)")
    sql(f"select app_private.post_ledger_entry('{idc}', 'ad', 'qa-c', 130)")

    # ---------------------------------------------------------------- shop and inventory
    def money(uid):
        return sql(f"select (select balance from wallets where profile_id='{uid}') || ' ' || (select count(*) from wallet_inventory where profile_id='{uid}') || ' ' || (select count(*) from sticker_equipped where profile_id='{uid}')")

    def shelf(page):
        page.goto(BASE + "/shop")
        page.get_by_role("tab", name="الاستيكرات").click()
        expect(page.locator("main li").get_by_text("اسمع الصوت", exact=True)).to_have_count(6)
        expect(page.locator("[data-shutter]")).to_have_count(0, timeout=3000)

    def previewed(page, scope, kind):
        quiet(page)
        scope.get_by_role("button", name=re.compile(r"^(اسمع|وقّف) الصوت، ")).tap()
        page.wait_for_function("cue => __log.some(e => e.what === 'preview' && e.cue === cue)", arg="reaction-" + kind, timeout=5000)
        expect(page.get_by_role("dialog")).to_have_count(0)

    shelf(a)
    before = money(ida)
    for kind in KINDS[3:]:
        previewed(a, a.locator("main li").filter(has_text=NAME[kind]), kind)
    assert money(ida) == before == "250 0 0", money(ida)
    for w in (320, 360, 390, 430):
        a.set_viewport_size({"width": w, "height": 844})
        a.wait_for_timeout(250)
        fits(a, f"shop {w}", "main")
        a.screenshot(path=f"{OUT}/qa-shop-{w}.png")
    a.set_viewport_size({"width": 390, "height": 844})
    ok("shop: all six premium sounds really play before buying, and a sound tap never opens or buys; fits 320 to 430")

    def buy(page, kind, price="١٠٠"):
        page.locator("main li").get_by_role("button", name=re.compile("^" + re.escape(NAME[kind]))).first.click()
        page.get_by_role("button", name=re.compile(f"^(اشتريه بـ {price} فكّة|.*مجان.*)$") if price else re.compile("اشتريه|خده|مجان|هاته")).first.click()
        expect(page.get_by_text("الستيكر بقى بتاعك!")).to_be_visible()
        page.get_by_role("button", name="خليه في مقتنياتي").click()
        expect(page.get_by_role("dialog")).to_have_count(0)

    buy(a, "chicken")
    buy(a, "frog")
    shelf(c)
    buy(c, "cat")
    assert (money(ida), money(idc)) == ("50 2 0", "30 1 0"), (money(ida), money(idc))
    ok("shop: A pays 200 for two stickers, C 100 for one, and nothing is worn by buying")

    admin = context("admin", 390)
    sql("insert into player_profiles(id, display_name, avatar) values ('aaaaaaaa-0000-4000-8000-000000000001', 'مشرف', '🦊')")
    admin.goto(f"{BASE}/admin")
    admin.get_by_label("البريد الإلكتروني").fill("admin@qeshta.test")
    admin.get_by_label("كلمة المرور").fill("correct-horse")
    admin.get_by_role("button", name="دخول").click()
    expect(admin.get_by_role("button", name="الكشك", exact=True)).to_be_visible()
    # The panel and the game keep separate sessions; play with the admin's account.
    admin.evaluate("localStorage['qeshta-auth'] = localStorage['qeshta-admin-auth']")
    shelf(admin)
    for kind in ("chicken", "cat", "croc"):
        buy(admin, kind, None)
    assert sql("select count(*) || ' ' || (select count(*) from wallet_ledger where profile_id = i.profile_id) from wallet_inventory i where profile_id = 'aaaaaaaa-0000-4000-8000-000000000001' group by profile_id") == "3 0"
    admin.context.close()
    ok("shop: an admin with no balance takes three stickers without a ledger entry")

    def bag(page):
        page.goto(BASE + "/shop/inventory")
        expect(page.locator("[data-drop-slot]")).to_have_count(3)

    def worn(uid):
        return sql(f"select string_agg(q->>'kind', ',' order by q->>'slot') from jsonb_array_elements(app_private.sticker_equipment('{uid}')) q")

    def swap(page, incoming, outgoing):
        page.locator(f"[data-drop-kind={incoming}]").get_by_role("button").first.click()
        page.get_by_role("button", name=f"بدّل {NAME[outgoing]}").click()
        expect(page.get_by_role("dialog")).to_have_count(0)

    def centre(loc):
        box = loc.bounding_box()
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    def drag(page, handle, target):
        (x, y), (tx, ty) = centre(handle), centre(target)
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move((x + tx) / 2, (y + ty) / 2, steps=5)
        page.mouse.move(tx, ty, steps=5)
        page.mouse.up()

    bag(a)
    swap(a, "chicken", "pro")
    expect(a.locator("[data-drop-slot='1']")).to_contain_text(NAME["chicken"])
    assert worn(ida) == "chicken,laugh,doubt", worn(ida)
    a.locator("[data-drop-slot='1']").evaluate("e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 120)")
    a.wait_for_timeout(200)
    # The sound button is not a grip: pressing it and dragging onto a worn tile changes nothing.
    drag(a, a.locator("[data-drop-kind=frog]").get_by_role("button", name=re.compile("الصوت")), a.locator("[data-drop-slot='2']"))
    a.wait_for_timeout(300)
    assert worn(ida) == "chicken,laugh,doubt", worn(ida)
    expect(a.get_by_role("dialog")).to_have_count(0)
    drag(a, a.locator("[data-drop-kind=frog]").get_by_role("button", name=re.compile("^اسحب")), a.locator("[data-drop-slot='2']"))
    expect(a.locator("[data-drop-slot='2']")).to_contain_text(NAME["frog"])
    assert worn(ida) == "chicken,frog,doubt", worn(ida)
    for sel, kind in (("[data-drop-slot='1']", "chicken"), ("[data-drop-slot='3']", "doubt"), ("[data-drop-kind=pro]", "pro")):
        previewed(a, a.locator(sel), kind)
    assert worn(ida) == "chicken,frog,doubt"
    swap(a, "pro", "chicken")
    assert worn(ida) == "pro,frog,doubt"
    swap(a, "chicken", "pro")
    a.reload()
    expect(a.locator("[data-drop-slot]")).to_contain_text([NAME["chicken"], NAME["frog"], NAME["doubt"]])
    for w in (320, 360, 390, 430):
        a.set_viewport_size({"width": w, "height": 844})
        a.wait_for_timeout(200)
        fits(a, f"inventory {w}", "main")
        a.screenshot(path=f"{OUT}/qa-inventory-{w}.png", full_page=True)
    a.set_viewport_size({"width": 390, "height": 844})
    bag(c)
    swap(c, "cat", "doubt")
    expect(c.locator("[data-drop-slot='3']")).to_contain_text(NAME["cat"])
    assert (worn(ida), worn(idb), worn(idc)) == ("chicken,frog,doubt", "pro,laugh,doubt", "pro,laugh,cat")
    ok("inventory: replace by tap and by drag, restore a free sticker, sounds play and never replace or drag, survives a reload, fits 320 to 430")

    # ---------------------------------------------------------------- multiplayer
    def room(title, players):
        a.goto(BASE)
        a.get_by_role("button", name="لمّ الشلة").click()
        a.get_by_role("button", name=title).first.click()
        a.get_by_role("button", name="يلا بينا").click()
        a.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
        code = a.url.rsplit("/", 1)[1]
        for page in players:
            page.goto(f"{BASE}/r/{code}")
            join, lobby = page.get_by_role("button", name=re.compile("ادخل")), page.get_by_text("مستنيين الكبير يبدأ")
            expect(join.or_(lobby).first).to_be_visible(timeout=10_000)
            if not lobby.count():
                join.first.click()
            expect(lobby).to_be_visible(timeout=10_000)
        expect(a.get_by_text(f"({len(players) + 1}/20)")).to_be_visible(timeout=10_000)
        # Guests start muted; B and C switch sound on, which is also the tap the browser wants.
        for page in players[:2]:
            button = page.get_by_role("button", name="صوت اللعبة")
            if button.get_attribute("aria-pressed") == "false":
                button.tap()
        a.get_by_role("button", name=re.compile("يلا نبدأ")).click()
        for page in (a, *players):
            expect(page.locator("#answer")).to_be_visible(timeout=10_000)
        rid = sql(f"select r.id from rounds r join rooms m on m.id = r.room_id where m.code = '{code}' and r.state = 'ANSWERING'")
        clock(rid, 600)
        for page in (a, *players[:2]):
            page.locator("#answer").click()
            page.wait_for_function("Object.keys(__clips).length === 17", timeout=15_000)
        return code, rid

    def clock(rid, seconds):
        sql(f"update rounds set deadline_at = now() + interval '{seconds} seconds' where id = '{rid}'; "
            f"update rooms set state_version = state_version + 1 where id = (select room_id from rounds where id = '{rid}')")

    def answer(page, text):
        page.locator("#answer").fill(text)
        page.get_by_role("button", name="ابعت", exact=True).click()
        expect(page.get_by_role("region", name="الإجابات لحد دلوقتي")).to_be_visible(timeout=10_000)

    def chip(page, kind, total):
        expect(page.locator(f".reaction-chip[data-kind={kind}]")).to_contain_text(f"{NAME[kind]} {total}", timeout=10_000)

    def chips(kind):
        """How many of this sticker the server holds in the current round."""
        return sql(f"select count(*) from app_private.answer_reactions where round_id = '{rid}' and kind = '{kind}'")

    code, rid = room("الأقرب صح", [b, c, d])
    pid = {n: sql(f"select p.id from players p join rooms m on m.id = p.room_id where m.code = '{code}' and p.auth_user_id = '{u}'")
           for n, u in (("a", ida), ("b", idb), ("c", idc), ("d", idd))}

    def send(page, target, kind):
        return rpc(page, "set_answer_reaction", {"p_round_id": rid, "p_target_id": pid[target], "p_kind": kind})

    clips = a.evaluate("__clips")
    assert all(clips["reaction-" + k]["duration"] > .1 and clips["reaction-" + k]["peak"] > .01 for k in KINDS), clips
    answer(a, "10")
    answer(b, "20")
    polled(a, c, d)
    ok("a room of four accounts; all nine reaction clips decode to audible sound")

    quiet(a, b, c, d)
    assert offered(a, "سارة") == ["chicken", "frog", "doubt"]
    picker = press(a, "سارة")
    fits(a, "picker 390")
    a.screenshot(path=f"{OUT}/qa-picker-390.png")
    a.keyboard.press("Escape")
    react(a, "سارة", "chicken")
    chip(b, "chicken", 1)  # Delivered by B's own polling, nothing nudged.
    expect(b.locator(".reaction-burst[data-kind=chicken]")).to_be_attached()
    b.screenshot(path=f"{OUT}/qa-live-burst-320.png")
    heard(b, "chicken")
    heard(a, "chicken")
    polled(a, b, c, d)
    assert cues(a) == cues(b) == ["chicken"] and cues(c) == cues(d) == []
    for page in (c, d):
        expect(page.get_by_role("region", name="الإجابات لحد دلوقتي")).to_have_count(0)
        expect(page.locator(".reaction-chip")).to_have_count(0)
    assert send(c, "b", "pro") == "invalid_phase"
    snap = c.evaluate("""async ([url, code]) => {
      return (await fetch(url, { method: 'POST', body: JSON.stringify({ p_code: code }), headers: { authorization: 'Bearer ' + JSON.parse(localStorage['qeshta-auth']).access_token } })).text() }""", [API + "get_room_snapshot", code])
    assert "live_answers" not in snap and "reactions" not in snap
    ok("waiting: a premium reaction reaches B, who owns nothing, with one animation and one sound; players still answering see, hear and send nothing")

    answer(c, "30")
    chip(c, "chicken", 1)
    polled(c)
    assert cues(c) == []
    assert offered(b, "هند") == ["pro", "laugh", "doubt"] and offered(c, "هند") == ["pro", "laugh", "cat"]
    ok("waiting: C joins the board without hearing old reactions; everyone is offered exactly their own three")

    chip(a, "chicken", 1)
    polled(a, b, c)
    quiet(a, b, c)
    react(c, "سارة", "laugh")
    for page in (a, b, c):
        heard(page, "laugh")
    quiet(a, b, c)
    react(c, "سارة", "cat")
    for page in (a, b, c):
        chip(page, "cat", 1)
        heard(page, "cat")
    quiet(a, b, c)
    react(c, "سارة", "cat")
    for page in (a, b, c):
        expect(page.locator(".reaction-chip[data-kind=cat]")).to_have_count(0, timeout=10_000)
    react(c, "سارة", "laugh")
    react(a, "سارة", "doubt")
    for page in (a, b, c):
        chip(page, "doubt", 1)
    react(c, "سارة", "cat")
    react(c, "هند", "laugh")
    react(b, "هند", "laugh")
    for page in (a, b, c):
        chip(page, "laugh", 2)
    polled(a, b, c)
    ok("waiting: free and premium, change plays only the new sticker, removal is silent, two players on one sticker count 2")

    # Two reactions in one snapshot: hold a player's reads until both are stored.
    def hold(page):
        held, free = [], []
        page.route("**/rpc/get_room_snapshot", lambda route: route.continue_() if free else held.append(route))

        def release():
            free.append(True)
            for route in held:
                route.continue_()
        return release

    quiet(a, b)
    release = hold(a)
    react(b, "عمر", "pro")
    react(c, "هند", "pro")
    a.wait_for_timeout(300)
    release()
    heard(a, "pro")
    polled(a)
    assert cues(a) == ["pro"], cues(a)
    polled(b)
    quiet(b)
    release = hold(b)
    react(c, "هند", "cat")
    react(b, "عمر", "doubt")
    b.wait_for_timeout(300)
    release()
    heard(b, "doubt")
    polled(b)
    assert cues(b) == ["doubt"], cues(b)
    ok("waiting: simultaneous reactions make one sound, and the player's own wins")

    # ---------------------------------------------------------------- the server's rule, and equipment changed elsewhere
    polled(a, b, c)
    assert send(a, "c", "pro") == "sticker_not_equipped" and send(a, "c", "laugh") == "sticker_not_equipped"
    assert send(a, "c", "cat") == "not_owned" and send(b, "c", "chicken") == "not_owned" and send(c, "a", "doubt") == "sticker_not_equipped"
    assert send(a, "c", "bogus") == "invalid_request" and send(a, "a", "chicken") == "invalid_request"
    react(a, "عمر", "chicken")
    chip(b, "chicken", 1)
    polled(a, b, c)
    phone2 = context("a2", 390, storage_state=a.context.storage_state())
    bag(phone2)
    swap(phone2, "pro", "chicken")
    assert worn(ida) == "pro,frog,doubt"
    phone2.context.close()
    quiet(a, b, c)
    react(a, "سارة", "chicken")  # This phone still offers it.
    alert = a.get_by_role("alert").filter(has_text="مش من التلاتة اللي لابسهم")
    expect(alert).to_be_visible()
    a.screenshot(path=f"{OUT}/qa-stale-error.png")
    polled(a, b, c)
    assert cues(a) == cues(b) == cues(c) == [] and chips("chicken") == "1"
    assert offered(a, "سارة") == ["pro", "frog", "doubt"]
    react(a, "سارة", "frog")
    expect(alert).to_have_count(0)
    for page in (a, b, c):
        chip(page, "frog", 1)
    picker = press(a, "عمر")
    expect(picker.get_by_role("button")).to_have_count(4)
    fits(a, "picker with removal")
    a.screenshot(path=f"{OUT}/qa-remove-unworn.png")
    picker.get_by_role("button", name=re.compile("^شيل")).tap()
    for page in (a, b, c):
        expect(page.locator(".reaction-chip[data-kind=chicken]")).to_have_count(0, timeout=10_000)
    assert chips("chicken") == "0"
    ok("server refuses unworn free and premium stickers; a sticker put away on another phone gives a clear message, fresh choices, and its old reaction can still be removed")

    # ---------------------------------------------------------------- recovery while waiting (B listens, C reacts)
    def missed_then_new(label, away, back):
        """C reacts while B is away: B comes back in silence, then hears the next one."""
        send(c, "a", None)
        polled(a, b, c)
        quiet(b)
        away()
        assert send(c, "a", "cat") == "ok"
        b.wait_for_timeout(400)
        back()
        chip(b, "cat", 1)
        polled(b)
        assert cues(b) == [], (label, cues(b))
        assert send(c, "a", "laugh") == "ok"
        heard(b, "laugh")
        polled(b)
        assert cues(b) == ["laugh"], (label, cues(b))
        ok(f"{label}: nothing old is played, the next reaction is")

    def reload_b():
        b.reload()
        expect(b.get_by_role("region", name="الإجابات لحد دلوقتي")).to_be_visible(timeout=10_000)
        b.wait_for_timeout(300)
        # Mobile browsers allow no sound before a tap: none is attempted, and the tap does not replay anything.
        assert b.evaluate("__log.length + Object.keys(__clips).length") == 0
        b.get_by_role("region", name="الإجابات لحد دلوقتي").locator("header").tap()
        b.wait_for_function("Object.keys(__clips).length === 17", timeout=15_000)

    assert send(c, "b", None) == "ok" and send(b, "c", None) == "ok"
    sound = b.get_by_role("button", name="صوت اللعبة")
    missed_then_new("refresh while waiting", lambda: None, reload_b)
    missed_then_new("disconnect and reconnect", lambda: b.context.set_offline(True), lambda: b.context.set_offline(False))

    def drop_mid_read():
        """The network drops while a read is on its way: it still lands, and the room looks connected again."""
        with b.expect_response(lambda r: "get_room_snapshot" in r.url):
            b.evaluate("window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('offline'))")
        b.wait_for_timeout(200)
        b.route("**/rpc/get_room_snapshot", lambda r: r.abort())

    def network_back():
        b.unroute("**/rpc/get_room_snapshot")
        b.evaluate("window.dispatchEvent(new Event('online'))")

    missed_then_new("network drop with a read on its way", drop_mid_read, network_back)
    missed_then_new("temporary network failure", lambda: (b.route("**/rpc/get_room_snapshot", lambda r: r.abort()), b.evaluate("window.dispatchEvent(new Event('focus'))")),
                    lambda: b.unroute("**/rpc/get_room_snapshot"))
    missed_then_new("another tab and back", lambda: b.evaluate("__hide(true)"), lambda: b.evaluate("__hide(false)"))
    missed_then_new("mute and unmute", lambda: sound.tap(), lambda: (polled(b), sound.tap()))

    # ---------------------------------------------------------------- widths and reduced motion, still waiting
    c.emulate_media(reduced_motion="reduce")
    send(b, "a", None)
    polled(a, b, c)
    quiet(c)
    react(b, "هند", "pro")
    heard(c, "pro")
    motion = c.evaluate("""() => { const e = document.querySelector('.reaction-chip[data-kind=pro]')
      return [e, ...e.querySelectorAll('*')].flatMap(x => x.getAnimations()).filter(x => x.playState === 'running').length }""")
    assert motion == 0, motion
    c.emulate_media(reduced_motion="no-preference")
    ok("reduced motion: the reaction counts and sounds, nothing moves")
    for w in (320, 360, 390, 430):
        a.set_viewport_size({"width": w, "height": 844})
        a.wait_for_timeout(200)
        fits(a, f"live answers {w}", "main")
        a.screenshot(path=f"{OUT}/qa-waiting-{w}.png")
        press(a, "سارة")
        fits(a, f"picker {w}")
        assert a.evaluate("getComputedStyle(document.querySelector('dialog[open]')).direction") == "rtl"
        a.screenshot(path=f"{OUT}/qa-picker-{w}.png")
        a.keyboard.press("Escape")
    a.set_viewport_size({"width": 390, "height": 844})
    ok("live answers and picker fit 320, 360, 390 and 430, right to left, opened by long press")

    # ---------------------------------------------------------------- the last seconds, the reveal and the scores
    quiet(a, b, c)
    clock(rid, 9)
    polled(a, b, c)
    a.wait_for_function("__log.some(e => e.what === 'start' && e.cue === 'countdown')", timeout=10_000)
    quiet(a, b)
    assert send(c, "b", "cat") == "ok"
    polled(a, b)
    chip(a, "cat", 1)
    assert cues(a) == cues(b) == [] and not a.evaluate("__log.some(e => e.what === 'stop')"), a.evaluate("__log")
    for page in (a, b, c, d):
        expect(page.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=15_000)
    polled(a, b, c)
    assert a.evaluate("__log.filter(e => e.what === 'start').map(e => e.cue)") == ["time-up"], a.evaluate("__log")
    assert cues(a) == cues(b) == cues(c) == []
    chip(d, "cat", 1)
    ok("a reaction never cuts the countdown, and the reveal repeats no reaction")

    a.wait_for_function("__log.some(e => e.what === 'end' && e.cue === 'time-up')", timeout=5000)
    quiet(a, b, c)
    react(d, "هند", "doubt")
    for page in (a, b, c):
        chip(page, "doubt", 1)
        heard(page, "doubt")
    b.screenshot(path=f"{OUT}/qa-reveal-320.png", full_page=True)
    fits(b, "reveal 320", "main")
    quiet(b)
    b.reload()
    chip(b, "doubt", 1)
    b.get_by_text("نتيجة السؤال 1 من").tap()
    b.wait_for_function("Object.keys(__clips).length === 17", timeout=15_000)
    polled(b)
    assert cues(b) == []
    assert send(c, "a", "pro") == "ok"
    heard(b, "pro")
    ok("reveal: new reactions sound for everyone, a refresh replays nothing")

    a.get_by_role("button", name="شوف الترتيب", exact=True).click()
    for page in (a, b, c, d):
        expect(page.get_by_role("button", name=re.compile("تفاعل مع"))).to_have_count(0, timeout=10_000)
    quiet(a, b, c)
    assert send(c, "a", "cat") == "invalid_phase" and send(c, "a", None) == "invalid_phase"
    polled(a, b, c)
    a.get_by_role("button", name="نرجع للإجابات").click()
    for page in (a, b, c):
        expect(page.get_by_role("button", name=re.compile("تفاعل مع")).first).to_be_visible(timeout=10_000)
    polled(a, b, c)
    assert cues(a) == cues(b) == cues(c) == []
    ok("scores: reactions close for everyone, and stepping back to the answers replays nothing")

    # ---------------------------------------------------------------- the other games with live reactions
    for title, texts in (("المتكرر غلط", ("مصر", "فرنسا")), ("طلّع المشترك", ("فاكهة", "أكل")), ("أنا مين؟", ("حد", "تاني"))):
        code, rid = room(title, [b, d])
        pid = {n: sql(f"select p.id from players p join rooms m on m.id = p.room_id where m.code = '{code}' and p.auth_user_id = '{u}'") for n, u in (("a", ida), ("b", idb))}
        answer(a, texts[0])
        answer(b, texts[1])
        polled(a, b)
        quiet(a, b)
        react(a, "سارة", "frog")
        heard(a, "frog")
        heard(b, "frog")
        d.locator("#answer").fill(texts[1])
        d.get_by_role("button", name="ابعت", exact=True).click()  # The last answer opens the reveal.
        for page in (a, b, d):
            expect(page.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=10_000)
        chip(b, "frog", 1)
        polled(a, b)
        assert cues(a) == cues(b) == ["frog"], (title, cues(a), cues(b))
        ok(f"{title}: a live reaction sounds once, through the reveal")

    assert sql("select count(*) from app_private.reconcile_stickers()") == "0"
    assert not errors, errors
    ok("no page errors")
    browser.close()
print("ALL STICKER MULTIPLAYER E2E PASSED")
