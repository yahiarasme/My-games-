"""End-to-end run of طلّع المشترك: 3 phones, the words, alias answers that both win, an unknown answer the host judges."""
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


# The testers-only switch is covered by supabase/tests/common.test.sql. Here guests host,
# so the game is opened for this database only. One question, no spare final.
sql("update game_types set is_enabled = true where id = 'common'")
sql("""with q as (
   insert into questions(game_type, prompt, difficulty, status, options, pack_id)
   select 'common', 'إيه المشترك بين الكلمات دي؟', 'easy', 'published', '["تفاح","موز","برتقال","عنب"]',
          (select id from question_packs where name = 'طلّع المشترك – الدفعة الأولى') returning id)
   insert into private_answer_keys(question_id, accepted_answers)
   select id, '[{"answer":"فاكهة","aliases":["فواكه"]}]'::jsonb from q""")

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
    host.get_by_role("button", name="طلّع المشترك").first.click()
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
    ok(f"room {code} created for طلّع المشترك; two guests joined")

    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    for pg in (host, g1, g2):
        expect(pg.get_by_role("list", name="الكلمات").get_by_role("listitem")).to_have_count(4, timeout=10_000)
        expect(pg.locator("#answer")).to_be_visible()
    host.screenshot(path=f"{OUT}/common-01-question.png")
    ok("every phone shows the 4 words and an answer box")

    host.locator("#answer").fill("فاكهة")
    g1.locator("#answer").fill("فواكه")
    host.get_by_role("button", name="ابعت").click()
    g1.get_by_role("button", name="ابعت").click()
    expect(g1.get_by_text("فاكهة")).to_be_visible(timeout=10_000)
    expect(g2.get_by_text("فاكهة")).to_have_count(0)
    g2.locator("#answer").fill("حاجة حلوة")
    g2.get_by_role("button", name="ابعت").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=10_000)
    expect(host.get_by_role("list", name="الكلمات")).to_be_visible()
    expect(host.get_by_text("الإجابات الصح")).to_be_visible()
    expect(host.get_by_text("اتقفشت!")).to_have_count(0)
    expect(g2.locator('li[aria-current="true"] [aria-label$="مستني الحكم"]')).to_be_visible()
    host.wait_for_timeout(900)
    host.screenshot(path=f"{OUT}/common-02-reveal.png", full_page=True)
    ok("two different accepted spellings both win (no «caught» tag); the unknown answer waits for the host")

    assert not errors, errors
    ok("no page errors")
    browser.close()
print("ALL COMMON E2E CHECKS PASSED")
