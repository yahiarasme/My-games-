"""Room player profile: open another player's profile from the lobby and the final standings.

Two phones. The host gets seeded match history, the guest has none. Checks names, stats,
badges, own-profile link, Escape/close, no horizontal overflow at 390 px, and that no auth id
reaches the page. Run after scripts/e2e/reset-db.sh with the stand-in and Vite running.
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
    wide = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    assert not wide, f"horizontal overflow: {label}"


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

    host, guest = phone("host"), phone("guest")

    host.goto(BASE)
    host.get_by_placeholder("مثلًا: يحيى").fill("هند")
    host.get_by_role("button", name="الصورة قشطة").click()
    host.get_by_role("button", name="يلا نلعب").click()
    expect(host.get_by_role("heading", name="نلعب إيه النهارده؟")).to_be_visible()
    host_uid = sql("select id from public.player_profiles where display_name='هند'")
    # 12 finished matches: 6 wins in a row with an opponent, then 6 third places.
    sql(f"""insert into public.player_match_results(player_id,room_id,session_number,game_type,score,rank,player_count,completed_at)
      select '{host_uid}', gen_random_uuid(), 1, 'closest', 10+g, case when g<=6 then 1 else 3 end, 5, now()-make_interval(days=>20-g)
      from generate_series(1,12) g""")

    host.get_by_role("button", name="لمّ الشلة").click()
    host.get_by_role("button", name="الأقرب صح").first.click()
    host.get_by_role("button", name="3 أسئلة").click()
    host.get_by_role("button", name="يلا بينا").click()
    host.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    code = host.url.rsplit("/", 1)[1]

    guest.goto(f"{BASE}/r/{code}")
    guest.get_by_placeholder("مثلًا: يحيى").fill("سارة")
    guest.get_by_role("button", name="الصورة طعمية").click()
    guest.get_by_role("button", name="احفظ وادخل اللعبة").click()
    expect(guest.get_by_text("مستنيين الكبير يبدأ")).to_be_visible()
    expect(host.get_by_text("(2/20)")).to_be_visible(timeout=10_000)
    ok("two phones in the lobby")

    # Guest opens the host's profile from the lobby.
    guest.get_by_role("button", name="بروفايل هند").click()
    sheet = guest.get_by_role("dialog")
    expect(sheet.get_by_role("heading", name="هند")).to_be_visible()
    expect(sheet.get_by_text("12", exact=True)).to_be_visible(timeout=10_000)
    expect(sheet.get_by_text("50%", exact=True)).to_be_visible()
    expect(sheet.get_by_role("button", name="بروفايلي كامل")).to_have_count(0)
    expect(sheet.get_by_label(re.compile("^الكسّيب، فضة$"))).to_be_visible()
    expect(sheet.get_by_label(re.compile("^نار مولّعة، دهب$"))).to_be_visible()
    no_overflow(guest, "lobby sheet")
    assert host_uid not in guest.content(), "auth id leaked into the page"
    guest.wait_for_timeout(800)  # let the sheet finish sliding in
    guest.screenshot(path=f"{OUT}/profile-01-lobby-sheet.png")
    ok("lobby: room-mate profile shows name, 12 matches, 50% and earned badges")
    guest.keyboard.press("Escape")
    expect(guest.get_by_role("dialog")).to_have_count(0)
    ok("Escape closes the sheet")

    # Host opens the guest (no matches yet), then their own profile.
    host.get_by_role("button", name="بروفايل سارة").click()
    expect(host.get_by_role("dialog").get_by_text("لسه ملعبش ولا ماتش", exact=False)).to_be_visible(timeout=10_000)
    host.wait_for_timeout(800)  # let the sheet finish sliding in
    host.screenshot(path=f"{OUT}/profile-02-empty.png")
    host.get_by_role("button", name="اقفل").click()
    expect(host.get_by_role("dialog")).to_have_count(0)
    host.get_by_role("button", name="بروفايل هند").click()
    expect(host.get_by_role("dialog").get_by_role("button", name=re.compile("بروفايلي كامل"))).to_be_visible(timeout=10_000)
    host.get_by_role("button", name="اقفل").click()
    expect(host.get_by_role("dialog")).to_have_count(0)
    ok("empty state for a new player; own profile links to the hub")

    # Final standings: rows open the same sheet.
    host.get_by_role("button", name=re.compile("يلا نبدأ")).click()
    expect(host.get_by_text("السؤال 1 من 3")).to_be_visible(timeout=10_000)
    sql(f"update public.rooms set phase='FINISHED' where code='{code}'")
    for pg in (host, guest):
        expect(pg.get_by_text("خلصت يا معلم!")).to_be_visible(timeout=15_000)
    guest.get_by_role("list", name="ترتيب اللاعبين").get_by_role("button", name="بروفايل هند").click()
    # The finished match now counts: 13 matches.
    expect(guest.get_by_role("dialog").get_by_text("13", exact=True)).to_be_visible(timeout=10_000)
    no_overflow(guest, "final sheet")
    guest.wait_for_timeout(800)  # let the sheet finish sliding in
    guest.screenshot(path=f"{OUT}/profile-03-final-sheet.png")
    guest.mouse.click(195, 40)
    expect(guest.get_by_role("dialog")).to_have_count(0)
    ok("final: leaderboard row opens the profile; tapping outside closes it")

    # Per-game breakdown on the host's own profile: add 3 المتكرر غلط matches.
    sql(f"""insert into public.player_match_results(player_id,room_id,session_number,game_type,score,rank,player_count,completed_at)
      select '{host_uid}', gen_random_uuid(), 1, 'unique_answer', 4*g, g, 4, now()-make_interval(days=>g)
      from generate_series(1,3) g""")
    host.goto(BASE + "/profile")
    party = host.get_by_role("button", name="حلو أوي!")
    party.wait_for(timeout=10_000)
    party.click()  # new-badge celebration from the seeded wins
    games = host.get_by_role("region", name="حسب اللعبة")
    expect(games).to_be_visible(timeout=10_000)
    cards = games.get_by_role("listitem")
    expect(cards).to_have_count(2)
    expect(cards.nth(0)).to_contain_text("الأقرب صح")
    expect(cards.nth(0)).to_contain_text("13 ماتش")
    expect(cards.nth(0)).to_contain_text("لعبتك المفضلة")
    expect(cards.nth(1)).to_contain_text("المتكرر غلط")
    expect(cards.nth(1)).to_contain_text("3 ماتشات")
    expect(cards.nth(1)).to_contain_text("33%")       # 1 win of 3
    expect(cards.nth(1)).to_contain_text("متوسط نقطك 8 في الماتش")
    no_overflow(host, "per-game stats")
    games.scroll_into_view_if_needed()
    host.wait_for_timeout(300)
    host.screenshot(path=f"{OUT}/profile-04-per-game.png")
    ok("profile: per-game cards with matches, win rate, podiums, best and average score; favorite marked")

    browser.close()

assert not errors, errors
print("ALL PROFILE E2E PASSED")
