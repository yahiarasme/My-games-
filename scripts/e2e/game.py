"""End-to-end run of the الأقرب صح slice: 3 phones, refresh + offline recovery."""
import re
import subprocess
import sys
import time

import os
PG = ["psql", "-h", os.environ.get("PGHOST", "/tmp/pg"), "-p", os.environ.get("PGPORT", "54329"),
      "-U", os.environ.get("PGUSER", "postgres"), "-d", os.environ.get("E2E_DB", "qeshta_e2e"), "-tAc"]
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
SHOTS_DIR = os.environ.get("E2E_SHOTS", "/tmp/qeshta-shots")
os.makedirs(SHOTS_DIR, exist_ok=True)
from playwright.sync_api import expect, sync_playwright

BASE = "http://localhost:5173"
OUT = SHOTS_DIR
DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def sql(q):
    return subprocess.check_output(
        PG + [q], text=True
    ).strip()


def ok(label):
    print("ok -", label, flush=True)


errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name):
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ar", is_mobile=True, has_touch=True)
        # Observe real decoded clips without replacing Web Audio or changing game time.
        ctx.add_init_script("""window.cues = [];
          const start = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function(...args) {
            window.cues.push(this.buffer.duration);
            return start.apply(this,args);
          };""")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        # Expected, not failures: the "not a member yet" 400 before joining, the deliberate offline period,
        # and the stand-in having no Realtime.
        expected = ("websocket", "realtime", "err_connection", "err_internet_disconnected", "status of 400")
        page.on("console", lambda m: m.type == "error" and not any(x in m.text.lower() for x in expected)
                and errors.append(f"{name} console: {m.text}"))
        return ctx, page

    hctx, host = phone("host")
    g1ctx, g1 = phone("g1")
    g2ctx, g2 = phone("g2")

    # Host creates a room
    host.goto(BASE)
    host.get_by_placeholder("مثلًا: يحيى").fill("هند")
    host.get_by_role("button", name="الصورة قشطة").click()
    host.get_by_role("button", name="يلا نلعب").click()
    expect(host.get_by_role("heading", name="نلعب إيه النهارده؟")).to_be_visible()
    host.screenshot(path=f"{OUT}/01-home.png", animations="disabled")
    host.get_by_role("button", name="لمّ الشلة").click()
    host.get_by_role("button", name="الأقرب صح").first.click()
    host.get_by_role("button", name="3 أسئلة").click()
    host.get_by_role("button", name="20 ث").click()
    host.get_by_role("button", name="يلا بينا").click()
    host.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    code = host.url.rsplit("/", 1)[1]
    ok(f"room created {code}")

    # Guest 1 joins by link
    g1.goto(f"{BASE}/r/{code}")
    expect(g1.get_by_text("نورت قِشطة!")).to_be_visible()
    g1.get_by_placeholder("مثلًا: يحيى").fill("سارة")
    g1.get_by_role("button", name="الصورة طعمية").click()
    g1.get_by_role("button", name="احفظ وادخل اللعبة").click()
    expect(g1.get_by_text("مستنيين الكبير يبدأ")).to_be_visible()
    ok("guest joined via link")

    # Guest 2 joins by typing the code
    g2.goto(BASE)
    g2.get_by_placeholder("مثلًا: يحيى").fill("عمر")
    g2.get_by_role("button", name="الصورة شاي صعيدي").click()
    g2.get_by_role("button", name="يلا نلعب").click()
    g2.get_by_role("button", name="ادخل مع صحابك").click()
    g2.get_by_placeholder("ABC234").fill(code.lower())
    g2.get_by_role("button", name="ادخل الأوضة").click()
    g2.wait_for_url(re.compile(code))
    ok("guest joined via code")

    # Host sees all three (polling fallback; no Realtime locally)
    expect(host.get_by_text("(3/20)")).to_be_visible(timeout=10_000)
    expect(g1.get_by_text("3 أسئلة")).to_be_visible(timeout=10_000)
    for page in (host, g1, g2):
        expect(page.get_by_role("img", name="كبير القعدة", exact=True)).to_be_visible()
        host_row = page.locator("ul > li").filter(has_text="هند")
        badge = host_row.get_by_role("img", name="كبير القعدة", exact=True)
        expect(badge).to_have_css("position", "absolute")
        expect(page.get_by_text("الأسئلة 24", exact=True)).to_be_visible()
        expect(page.get_by_text("مرات اللعب 0", exact=True)).to_be_visible()
        expect(page.get_by_text("آخر تحديث", exact=False)).to_be_visible()
        expect(page.get_by_text("عدد الأسئلة", exact=True)).to_have_count(0)
        expect(page.get_by_role("heading", name="الأقرب صح")).to_be_visible()
    expect(g1.get_by_role("button", name="الإعدادات")).to_have_count(0)
    def sound(page):
        return page.get_by_role("button", name="صوت اللعبة")
    expect(sound(host)).to_have_attribute("aria-pressed", "true")
    expect(sound(g1)).to_have_attribute("aria-pressed", "false")
    sound(g1).click()
    g1.reload()
    expect(sound(g1)).to_have_attribute("aria-pressed", "true", timeout=10000)
    sound(g1).click()
    host.screenshot(path=f"{OUT}/02-lobby-host.png", full_page=True)
    host.get_by_role("button", name="الإعدادات").click()
    expect(host.get_by_role("button", name="20 ث")).to_have_attribute("aria-pressed","true")
    host.get_by_role("button", name="5 أسئلة").click()
    host.get_by_role("button", name="ارجع من غير ما تحفظ").click()
    expect(host.get_by_text("3 أسئلة")).to_be_visible()
    host.get_by_role("button", name="الإعدادات").click()
    host.get_by_role("button", name="30 ث").click()
    host.get_by_role("button", name="احفظ التغييرات").click()
    expect(g1.get_by_text("30 ثانية")).to_be_visible(timeout=10_000)
    ok("host-only settings, cancel, save, guest refresh and host badge")
    g1.screenshot(path=f"{OUT}/03-lobby-guest.png", full_page=True)
    ok("host sees players; settings propagate to guests")

    # Round 1: everyone answers → early lock
    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("السؤال 1 من 3")).to_be_visible(timeout=10_000)
        expect(pg.locator("header").get_by_text("جاوبوا")).to_be_visible()
        expect(pg.locator("header")).not_to_contain_text("الأقرب صح")
    ok("question shown on all phones")
    target = int(float(sql(f"select answer_snapshot->>'numeric_target' from rounds r join rooms m on m.id=r.room_id where m.code='{code}' and round_number=1")))
    g1.locator("#answer").fill(str(target - 1).translate(DIGITS))
    expect(g1.get_by_role("button", name="ابعت")).to_be_enabled()
    g1.get_by_role("button", name="قيمة 3", exact=True).click()
    g1.screenshot(path=f"{OUT}/04-question.png")
    g1.get_by_role("button", name="ابعت").click()
    expect(g1.get_by_role("region", name="الإجابات لحد دلوقتي")).to_be_visible()
    ok("Arabic-digit answer confirmed by server")
    g1.screenshot(path=f"{OUT}/05-confirmed.png")
    g2.locator("#answer").fill(str(target + 5))
    g2.get_by_role("button", name="قيمة 3", exact=True).click()
    g2.get_by_role("button", name="ابعت").click()
    host.locator("#answer").fill(str(target + 100))
    expect(host.get_by_role("button", name="قيمة 1", exact=True)).to_have_attribute("aria-pressed", "true")
    host.get_by_role("button", name="ابعت").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة السؤال 1 من 3")).to_be_visible(timeout=10_000)
    expect(g1.locator('li[aria-current="true"] [aria-label="3 نقطة"]')).to_be_visible()
    time.sleep(1)
    g1.screenshot(path=f"{OUT}/06-reveal.png", full_page=True)
    ok("early lock + reveal; closest player wins")

    # Round 2: draft survives refresh; offline submission confirms after reconnect
    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    for pg in (host, g1, g2):
        expect(pg.get_by_role("heading", name="ترتيب اللاعبين")).to_be_visible(timeout=10_000)
        expect(pg.get_by_text("+3", exact=True)).to_be_visible()
    expect(g1.get_by_role("button", name="عاللي بعده")).to_have_count(0)
    host.wait_for_function("window.cues.some(n => Math.abs(n - 0.76) < 0.019)", timeout=5000)
    assert not any(abs(n - 0.68) < 0.019 for n in host.evaluate("window.cues"))
    g1.reload()
    expect(g1.get_by_text("+3", exact=True)).to_be_visible(timeout=10_000)
    host.get_by_role("button", name="عاللي بعده").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("السؤال 2 من 3")).to_be_visible(timeout=10_000)
    expect(g1.get_by_role("button", name="قيمة 3، مستخدمة، كسبت")).to_have_css("background-color", "rgb(221, 246, 231)")
    expect(g2.get_by_role("button", name="قيمة 3، مستخدمة، خسرت")).to_have_css("background-color", "rgb(255, 227, 227)")
    g2.locator("#answer").fill("4242")
    expect(g2.get_by_role("button", name="قيمة 3، مستخدمة")).to_be_disabled()
    g2.get_by_role("button", name="قيمة 2", exact=True).click()
    time.sleep(0.4)
    g2.reload()
    expect(g2.locator("#answer")).to_have_value("4242", timeout=10_000)
    expect(g2.get_by_role("button", name="قيمة 2")).to_have_attribute("aria-pressed", "true")
    expect(g2.get_by_role("button", name="قيمة 3، مستخدمة، خسرت")).to_be_disabled()
    ok("draft and pick outcome restored after refresh (same player)")
    g2.get_by_role("button", name="ابعت").click()
    expect(g2.get_by_role("region", name="الإجابات لحد دلوقتي")).to_be_visible()

    g1ctx.set_offline(True)
    g1.locator("#answer").fill("1000")
    g1.get_by_role("button", name="قيمة 2", exact=True).click()
    g1.get_by_role("button", name="ابعت").click()
    expect(g1.get_by_text("النت فصل", exact=False)).to_be_visible(timeout=10_000)
    g1.screenshot(path=f"{OUT}/07-offline-pending.png")
    assert sql(f"select count(*) from submissions s join rounds r on r.id=s.round_id join rooms m on m.id=r.room_id where m.code='{code}' and r.round_number=2") == "1"
    g1ctx.set_offline(False)
    expect(g1.get_by_role("region", name="الإجابات لحد دلوقتي")).to_be_visible(timeout=15_000)
    ok("offline submit retried with same key and confirmed after reconnect")

    host.get_by_role("button", name="قيمة 3", exact=True).click()
    # Host never answers; deadline passes; a guest's poll reveals the round
    sql(f"update rounds set deadline_at = now() + interval '7 seconds' from rooms m where m.id = rounds.room_id and m.code='{code}' and round_number=2")
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة السؤال 2 من 3")).to_be_visible(timeout=15_000)
    expect(host.locator('li[aria-current="true"]').get_by_text("مجاوبش")).to_be_visible()
    expect(host.locator('li[aria-current="true"] [aria-label="القيمة 2، المكسب صفر"]')).to_have_text("2")
    ok("deadline reconciliation reveals without host input")
    subs = sql(f"select count(*) from submissions s join rounds r on r.id=s.round_id join rooms m on m.id=r.room_id where m.code='{code}'")
    assert subs == "5", subs
    ok("no duplicate submissions from retries (5 total)")

    # Round 3 and final
    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    host.get_by_role("button", name="عاللي بعده").click()
    expect(host.get_by_role("button", name="قيمة 3", exact=True)).to_have_attribute("aria-pressed", "true")
    expect(g1.get_by_text("السؤال 3 من 3")).to_be_visible(timeout=10_000)
    sql(f"update rounds set deadline_at = now() - interval '3 seconds' from rooms m where m.id = rounds.room_id and m.code='{code}' and round_number=3")
    host.get_by_role("button", name="شوف الترتيب", exact=True).click()

    # Final wager (الأقرب صح has one too): the closest answer wins the stake.
    host.get_by_role("button", name="سؤال الحسم 🔥").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_role("heading", name="هتصعّبها قد إيه؟")).to_be_visible(timeout=10_000)
    level = host.locator("fieldset button").first.inner_text().strip()
    for pg in (host, g1, g2):
        pg.get_by_role("button", name=level, exact=True).click()
    for pg in (host, g1, g2):
        expect(pg.locator("fieldset button")).to_have_text(["ريسك ٢٠ نقطة", "في السليم ٠ نقطة"], timeout=10_000)
    host.get_by_role("button", name="ريسك ٢٠ نقطة", exact=True).click()
    g1.get_by_role("button", name="ريسك ٢٠ نقطة", exact=True).click()
    g2.get_by_role("button", name="في السليم ٠ نقطة", exact=True).click()
    for pg in (host, g1, g2):
        expect(pg.locator("#answer")).to_be_visible(timeout=10_000)
        expect(pg.get_by_role("button", name=re.compile("^قيمة"))).to_have_count(0)
    target = float(sql(f"select (r.answer_snapshot->>'numeric_target') from rounds r join rooms m on m.id=r.room_id where m.code='{code}' and r.is_final"))
    for pg, ans in ((host, target), (g1, target + 1000), (g2, target + 500)):
        pg.locator("#answer").fill(f"{ans:g}")
        pg.get_by_role("button", name="ابعت").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("نتيجة سؤال الحسم")).to_be_visible(timeout=10_000)
    for pg, score in ((host, 20), (g1, -20), (g2, 0)):
        expect(pg.locator(f'li[aria-current="true"] [aria-label="{score} نقطة"]')).to_be_visible()
    host.screenshot(path=f"{OUT}/07b-closest-wager.png", full_page=True)
    ok("closest final wager: +20 for the closest stake, -20 for a far one, 0 for stake 0")

    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    expect(host.get_by_role("button", name="مين كسب؟")).to_be_visible(timeout=15_000)
    host.get_by_role("button", name="مين كسب؟").click()
    for pg in (host, g1, g2):
        expect(pg.get_by_text("خلصت يا معلم!")).to_be_visible(timeout=10_000)
    time.sleep(1.5)
    g1.screenshot(path=f"{OUT}/08-final.png", full_page=True)
    ok("final podium on all phones")
    cues = host.evaluate("window.cues")
    print("Host clip lengths", cues)
    assert g1.evaluate("window.cues") == [] and g2.evaluate("window.cues") == []
    for duration in (0.52, 5, 0.56, 0.76, 0.93, 2.92):  # 0.93 = decider (shortened in #33)
        assert any(abs(n-duration)<0.019 for n in cues), (duration, cues)
    assert sum(n > 2.8 for n in cues) == 2, cues
    assert not any(abs(n - 1.83) < 0.019 for n in cues)
    ok("the host drops from a shared lead, and audio cues play on the host only, including one countdown and one win")

    browser.close()

if errors:
    print("PAGE ERRORS:")
    print("\n".join(errors))
    sys.exit(1)
print("E2E PASSED")
