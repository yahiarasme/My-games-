"""End-to-end run of المتكرر غلط: 3 phones, duplicate answer, unknown answer, host review."""
import os
import re
import subprocess
import time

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


# Two regular questions with the same key give predictable verdicts and two choices.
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
    host.get_by_role("button", name="المتكرر غلط").first.click()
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
    ok(f"room {code} created for المتكرر غلط; two guests joined")

    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    for pg in (host, g1, g2):
        expect(pg.locator("#answer")).to_be_visible(timeout=10_000)
        expect(pg.get_by_role("button", name=re.compile("^قيمة"))).to_have_count(2)
    g2.get_by_role("button", name="قيمة 2", exact=True).click()
    ok("text question offers both point picks")

    host.locator("#answer").fill("مِصْر")
    g1.locator("#answer").fill("جمهورية مصر العربية")
    g1.screenshot(path=f"{OUT}/unique-01-question.png")
    host.get_by_role("button", name="ابعت").click()
    g1.get_by_role("button", name="ابعت").click()
    # Answered players move to a live board of everyone's answers; g2 hasn't answered and sees none.
    expect(g1.get_by_role("region", name="الإجابات لحد دلوقتي")).to_be_visible()
    expect(g1.get_by_text("مِصْر")).to_be_visible(timeout=10_000)
    expect(host.get_by_text("جمهورية مصر العربية")).to_be_visible(timeout=10_000)
    expect(g1.get_by_text("2/3")).to_be_visible()
    expect(g2.get_by_role("region", name="الإجابات لحد دلوقتي")).to_have_count(0)
    expect(g2.get_by_text("مِصْر")).to_have_count(0)
    expect(g1.get_by_role("status").filter(has_text="مستنيينك يا")).to_contain_text("عمر")
    g1.screenshot(path=f"{OUT}/unique-01b-live-answers.png", full_page=True)
    ok("answered players see others' answers live; a player who hasn't answered sees none")

    # Reactions work on the waiting screen too, for answerers only, and never on your own answer.
    expect(g1.get_by_role("button", name=re.compile("تفاعل مع"))).to_have_count(1)
    g1.get_by_role("button", name="تفاعل مع إجابة هند").click(delay=550)
    live_picker = g1.get_by_role("dialog")
    expect(live_picker).to_be_visible()
    g1.screenshot(path=f"{OUT}/unique-01c-waiting-picker.png")
    live_picker.get_by_role("button", name="أحلى فتي", exact=True).click()
    expect(host.locator(".reaction-chip")).to_contain_text("أحلى فتي 1", timeout=10_000)
    expect(g1.locator(".reaction-chip[data-mine=true]")).to_be_visible(timeout=10_000)
    g1.screenshot(path=f"{OUT}/unique-01d-waiting-reaction.png", full_page=True)
    g1.get_by_role("button", name="تفاعل مع إجابة هند").click(delay=550)
    g1.get_by_role("dialog").get_by_role("button", name="أحلى فتي", exact=True).click()
    expect(host.locator(".reaction-chip")).to_have_count(0, timeout=10_000)
    ok("answerers react on the waiting screen; others see it live; removing works")
    g2.locator("#answer").fill("فرنسا")
    g2.get_by_role("button", name="ابعت").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=10_000)
    ok("free-text answers confirmed; early lock reveals")

    expect(g1.locator('li[aria-current="true"]').get_by_text("اتقفشت!")).to_be_visible()
    expect(g2.locator('li[aria-current="true"] [aria-label$="مستني الحكم"]')).to_be_visible()
    expect(host.get_by_role("button", name="شوف الترتيب", exact=True)).to_be_enabled()
    for label in ("اعتبرها غلط", "اعتبر الباقي غلط"):
        expect(host.get_by_role("button", name=label, exact=True)).to_have_count(0)
    expect(g1.get_by_role("button", name=re.compile("تعديل حكم"))).to_have_count(0)
    time.sleep(1)
    host.screenshot(path=f"{OUT}/unique-02-host-review.png", full_page=True)
    ok("alias counted as a duplicate; unknown answer waits for the host; only the host can judge")

    expect(host.get_by_role("list", name="ترتيب اللاعبين")).to_have_count(0)
    host.get_by_role("button", name="الترتيب", exact=True).click()
    expect(host.get_by_role("list", name="ترتيب اللاعبين")).to_be_visible()
    host.get_by_role("button", name="الترتيب", exact=True).click()
    def react(pg, label):
        card = pg.get_by_role("button", name="تفاعل مع إجابة هند")
        if pg == g1:
            card.scroll_into_view_if_needed()
            box = card.bounding_box()
            touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [
                {"x": box["x"] + box["width"] / 2, "y": box["y"] + box["height"] / 2}
            ]})
            expect(pg.get_by_role("dialog")).to_be_visible()
            touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        else:
            card.click(delay=550)
        picker = pg.get_by_role("dialog")
        expect(picker).to_be_visible()
        if label == "حرام عليك":
            pg.screenshot(path=f"{OUT}/reaction-picker.png")
        picker.get_by_role("button", name=label, exact=True).click()
        expect(picker).not_to_be_visible()

    expect(host.get_by_role("button", name="تفاعل مع إجابة هند")).to_have_count(0)
    touch = g1.context.new_cdp_session(g1)
    target = g1.get_by_role("button", name="تفاعل مع إجابة هند")
    target.tap()
    g1.wait_for_timeout(500)
    expect(g1.get_by_role("dialog")).not_to_be_visible()
    target.press("Enter")
    expect(g1.get_by_role("dialog")).to_be_visible()
    g1.keyboard.press("Escape")
    react(g1, "حرام عليك")
    expect(g1.locator(".reaction-chip[data-mine=true]")).to_be_visible()
    expect(host.locator(".reaction-burst")).to_have_text("حرام عليك", timeout=10_000)
    host.wait_for_timeout(360)
    host.screenshot(path=f"{OUT}/reaction-burst.png")
    react(g2, "حرام عليك")
    for pg in (host, g1, g2):
        expect(pg.locator(".reaction-chip")).to_contain_text("حرام عليك 2", timeout=10_000)
    react(g2, "أحلى فتي")
    expect(host.locator(".reaction-chip")).to_have_count(2, timeout=10_000)
    react(g1, "عفارم عليك")
    expect(host.locator(".reaction-chip").filter(has_text="عفارم عليك")).to_have_count(1, timeout=10_000)
    host.wait_for_timeout(1700)
    host.screenshot(path=f"{OUT}/reaction-counts.png")
    react(g2, "أحلى فتي")
    expect(host.locator(".reaction-chip")).to_have_text(["عفارم عليك 1"], timeout=10_000)
    g1.reload()
    expect(g1.locator(".reaction-chip[data-mine=true]")).to_be_visible(timeout=10_000)
    expect(g1.locator(".reaction-burst")).to_have_count(0)
    ok("three players see reactions, counts, replacement and removal")
    france = host.get_by_role("button", name=re.compile("فرنسا"))
    expect(france).to_have_attribute("aria-pressed", "mixed")
    france.click()
    expect(g2.locator('li[aria-current="true"] [aria-label="2 نقطة"]')).to_be_visible(timeout=10_000)
    ok("host accepts the unknown answer; the player sees the point")

    # A duplicate can win by individual decision, even with a matching alias.
    egypt = host.locator('li[aria-current="true"] button')
    expect(egypt).to_have_attribute("aria-pressed", "false")
    egypt.click()
    expect(egypt).to_have_attribute("aria-pressed", "true")
    expect(egypt.locator('span[aria-label="1 نقطة"]')).to_be_visible()
    expect(host.get_by_text("اتقفشت!", exact=True)).to_have_count(1)
    expect(g1.locator('li[aria-current="true"]').get_by_text("اتقفشت!")).to_be_visible()
    egypt.click()
    expect(egypt).to_have_attribute("aria-pressed", "false")
    expect(egypt.locator('span[aria-label$="المكسب صفر"]')).to_have_text("1")
    more = g1.get_by_role("button", name=re.compile("^الكل"))
    more.click()
    expect(g1.locator("#answer-key")).to_have_text("، ".join(
        sql("select jsonb_array_elements(accepted_answers)->>'answer' from private_answer_keys k join questions q on q.id=k.question_id where q.prompt like 'اذكر دولة عضوًا%' limit 100").splitlines()))
    g1.get_by_role("button", name="لمّ الإجابات").click()
    expect(more).to_have_attribute("aria-expanded", "false")
    ok("host changes one duplicate only; guest can expand and collapse the key")

    g2.screenshot(path=f"{OUT}/unique-03-guest-reveal.png", full_page=True)
    expect(host.get_by_role("button", name="شوف الترتيب", exact=True)).to_be_enabled()
    scores = sql(f"select string_agg(p.display_name || '=' || sc.points, ',' order by p.joined_at) from round_scores sc "
                 f"join players p on p.id = sc.player_id join rooms r on r.id = p.room_id where r.code = '{code}'")
    assert scores == "هند=0,سارة=0,عمر=2", scores
    bank = sql("select count(*) from private_answer_keys k join questions q on q.id = k.question_id "
               "where q.prompt like 'اذكر دولة عضوًا%' and k.accepted_answers::text like '%فرنسا%'")
    assert bank == "0", bank
    ok(f"scores {scores}; the question bank is unchanged")

    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    expect(host.get_by_text("+2", exact=True)).to_be_visible()
    host.get_by_role("button", name="نرجع للإجابات").click()
    expect(host.get_by_text("نتيجة السؤال 1 من")).to_be_visible()
    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    host.get_by_role("button", name="عاللي بعده").click()
    expect(g2.get_by_role("button", name="قيمة 2، مستخدمة، كسبت")).to_be_disabled(timeout=10_000)
    expect(g2.get_by_role("button", name="قيمة 1", exact=True)).to_have_attribute("aria-pressed", "true")
    expect(host.get_by_role("button", name="قيمة 1، مستخدمة، خسرت")).to_be_disabled()
    ok("review pays 2, duplicate loses 1 and both values stay disabled")
    assert not errors, errors
    ok("no page errors")
    browser.close()
print("ALL UNIQUE E2E CHECKS PASSED")
