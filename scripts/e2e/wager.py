"""End-to-end run of the final wager question in المتكرر غلط: 3 phones, vote, stakes, reveal, leaderboard."""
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


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


def accepted(prompt):
    raw = sql(f"select k.accepted_answers::text from private_answer_keys k join questions q on q.id = k.question_id "
              f"where q.prompt = '{prompt}' and q.game_type = 'unique_answer'")
    return [a["answer"] for a in json.loads(raw)]


def ok(label):
    print("ok -", label, flush=True)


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
    phones = (host, g1, g2)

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
    expect(host.get_by_text("(3/20)")).to_be_visible(timeout=10_000)
    sql(f"update rooms set settings = settings || '{{\"rounds\": 1, \"difficulties\": [\"easy\"]}}' where code = '{code}'")
    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()

    # Round 1: three different accepted answers, one point each.
    for pg in phones:
        expect(pg.locator("#answer")).to_be_visible(timeout=10_000)
    prompt1 = host.locator("h1").inner_text()
    a1 = accepted(prompt1)
    for pg, ans in zip(phones, a1[:3]):
        pg.locator("#answer").fill(ans)
        pg.get_by_role("button", name="ابعت").click()
    for pg in phones:
        expect(pg.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=10_000)
    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    expect(host.get_by_role("button", name="سؤال الحسم 🔥")).to_be_enabled()
    expect(g1.get_by_text("مستنيين الكبير…")).to_be_visible()
    ok("after the last round the host's button says 'final question', not 'final results'")

    host.get_by_role("button", name="سؤال الحسم 🔥").click()
    for pg in phones:
        expect(pg.get_by_role("heading", name="هتصعّبها قد إيه؟")).to_be_visible(timeout=10_000)
    host.screenshot(path=f"{OUT}/wager-01-vote.png", full_page=True)
    ok("everybody sees the difficulty vote")

    host.get_by_role("button", name="متوسط").click()
    g1.get_by_role("button", name="متوسط").click()
    expect(host.get_by_role("button", name="متوسط", exact=True)).to_have_attribute("aria-pressed", "true")
    g2.get_by_role("button", name="صعب").click()
    for pg in phones:
        expect(pg.get_by_label("متوسط", exact=True)).to_be_visible(timeout=10_000)  # the difficulty reel
        expect(pg.locator("fieldset button")).to_have_text(["ريسك ٢٠ نقطة", "في السليم ٠ نقطة"])
        expect(pg.get_by_text("اختاروا الرهان", exact=False)).to_have_count(0)
    host.screenshot(path=f"{OUT}/wager-02-stake.png", full_page=True)
    ok("majority (2 of 3) chose medium; only the difficulty and stake options are shown")

    host.get_by_role("button", name="ريسك ٢٠ نقطة", exact=True).click()
    g1.get_by_role("button", name="ريسك ٢٠ نقطة", exact=True).click()
    expect(g1.get_by_role("button", name="ريسك ٢٠ نقطة", exact=True)).to_have_attribute("aria-pressed", "true")
    g1.wait_for_timeout(600)
    g1.screenshot(path=f"{OUT}/wager-03-risk.png")
    g2.get_by_role("button", name="في السليم ٠ نقطة", exact=True).click()
    for pg in phones:
        expect(pg.get_by_text("سؤال الحسم 🔥")).to_be_visible(timeout=10_000)
        expect(pg.locator("#answer")).to_be_visible(timeout=10_000)
        expect(pg.get_by_role("button", name=re.compile("^قيمة"))).to_have_count(0)
    prompt2 = host.locator("h1").inner_text()
    assert prompt2 != prompt1, prompt2
    ok("all stakes in: the final question starts")

    a2 = accepted(prompt2)
    assert 7 <= len(a2) <= 15, prompt2
    for pg, ans in zip(phones, (a2[0], a2[1], a2[0])):   # g2 duplicates the host
        pg.locator("#answer").fill(ans)
        pg.get_by_role("button", name="ابعت").click()
    for pg in phones:
        expect(pg.get_by_text("نتيجة سؤال الحسم")).to_be_visible(timeout=10_000)
    for pg, score in ((g1, 20), (host, -20), (g2, 0)):
        expect(pg.locator(f'li[aria-current="true"] [aria-label="{score} نقطة"]')).to_be_visible()
    ok("reveal: +20 for the winning stake, -20 for the duplicated one, 0 for stake 0")

    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    for pg in phones:
        expect(pg.get_by_text("−20", exact=True)).to_be_visible(timeout=10_000)
        expect(pg.get_by_text("+20", exact=True)).to_be_visible()
        expect(pg.get_by_role("list", name="ترتيب اللاعبين").locator("li").first).to_contain_text("سارة")
    host.get_by_role("button", name="مين كسب؟").click()
    for pg in phones:
        expect(pg.get_by_text("خلصت يا معلم!")).to_be_visible(timeout=10_000)
    scores = sql(f"select string_agg(p.display_name || '=' || coalesce(t.total, 0), ',' order by p.joined_at) from players p "
                 f"join rooms r on r.id = p.room_id left join lateral (select sum(sc.points) total from round_scores sc "
                 f"where sc.player_id = p.id) t on true where r.code = '{code}'")
    assert scores == "هند=-19,سارة=21,عمر=1", scores
    g1.screenshot(path=f"{OUT}/wager-05-final.png", full_page=True)
    ok(f"leaderboard totals {scores}")

    assert not errors, errors
    ok("no page errors")
    browser.close()
print("ALL WAGER E2E CHECKS PASSED")
