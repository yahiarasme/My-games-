"""Host tools: alerts for leaving the screen and pasting, removing a player, host failover."""
import os
import re
import subprocess

from playwright.sync_api import expect, sync_playwright

PG = ["psql", "-h", os.environ.get("PGHOST", "/tmp/pg"), "-p", os.environ.get("PGPORT", "54329"),
      "-U", os.environ.get("PGUSER", "postgres"), "-d", os.environ.get("E2E_DB", "lamma_e2e"), "-tAc"]
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
OUT = os.environ.get("E2E_SHOTS", "/tmp/lamma-shots")
os.makedirs(OUT, exist_ok=True)
BASE = "http://localhost:5173"


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


def ok(label):
    print("ok -", label, flush=True)


def set_visibility(page, state):
    page.evaluate("""s => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s })
      document.dispatchEvent(new Event('visibilitychange'))
    }""", state)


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
        return ctx, page

    hctx, host = phone("host")
    _, g1 = phone("g1")
    _, g2 = phone("g2")

    host.goto(BASE)
    host.get_by_placeholder("مثلًا: يحيى").fill("هند")
    host.get_by_role("button", name="الصورة قشطة").click()
    host.get_by_role("button", name="يلا نلعب").click()
    host.get_by_role("button", name="لمّ الشلة").click()
    host.get_by_role("button", name="الأقرب صح").first.click()
    host.get_by_role("button", name="3 أسئلة").click()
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

    # Only the host gets the players sheet.
    expect(g1.get_by_role("button", name="إدارة")).to_have_count(0)
    host.get_by_role("button", name="إدارة").click()
    sheet = host.get_by_role("dialog", name=re.compile("الشلة"))
    expect(sheet).to_be_visible()
    sheet.get_by_role("button", name="شيل عمر من الأوضة").click()
    expect(sheet.get_by_role("button", name="أيوه، شيل")).to_be_visible()
    host.wait_for_timeout(400)
    host.screenshot(path=f"{OUT}/host-01-players-sheet.png")
    sheet.get_by_role("button", name="لأ", exact=True).click()
    host.keyboard.press("Escape")
    expect(sheet).not_to_be_visible()
    ok("host opens the players sheet; removing asks for a second tap; guests have no sheet")

    host.get_by_role("button", name=re.compile("يلا نبدأ")).click()
    for pg in (host, g1, g2):
        expect(pg.locator("#answer")).to_be_visible(timeout=10_000)

    # Sara leaves the page and pastes an answer.
    set_visibility(g1, "hidden")
    g1.wait_for_timeout(300)
    set_visibility(g1, "visible")
    g1.locator("#answer").dispatch_event("paste")
    alerts = host.get_by_role("region", name="تنبيهات")
    expect(alerts).to_contain_text("سارة", timeout=12_000)
    expect(alerts).to_contain_text("خروج من الصفحة")
    expect(alerts).to_contain_text("لصق إجابة", timeout=12_000)
    expect(g1.get_by_role("region", name="تنبيهات")).to_have_count(0)
    expect(g2.get_by_role("region", name="تنبيهات")).to_have_count(0)
    host.wait_for_timeout(400)
    host.screenshot(path=f"{OUT}/host-02-alerts.png")
    ok("host sees leave and paste alerts live; players don't")

    host.locator("#answer").fill("100")
    host.get_by_role("button", name="ابعت").click()
    g1.locator("#answer").fill("120")
    g1.get_by_role("button", name="ابعت").click()
    expect(g1.get_by_text("قشطة، وصلت!").first).to_be_visible(timeout=10_000)

    # Omar never answers: the host removes him mid-question and the round closes.
    host.get_by_role("button", name="الشلة", exact=True).click()
    sheet = host.get_by_role("dialog", name=re.compile("الشلة"))
    sheet.get_by_role("button", name="شيل عمر من الأوضة").click()
    sheet.get_by_role("button", name="أيوه، شيل").click()
    expect(sheet.get_by_text("عمر")).to_have_count(0, timeout=10_000)
    host.keyboard.press("Escape")
    for pg in (host, g1):
        expect(pg.get_by_text("نتيجة السؤال 1 من")).to_be_visible(timeout=12_000)
    expect(g2.get_by_text("كبير القعدة خرّجك من الأوضة.")).to_be_visible(timeout=15_000)
    g2.screenshot(path=f"{OUT}/host-03-removed.png")
    ok("removing the last player who hadn't answered closes the round; he is told")

    flag = host.locator("li").filter(has_text="سارة").get_by_text(re.compile("⚠️"))
    expect(flag).to_contain_text("خروج من الصفحة")
    expect(g1.get_by_text(re.compile("⚠️"))).to_have_count(0)
    host.wait_for_timeout(800)
    host.screenshot(path=f"{OUT}/host-04-reveal-flags.png", full_page=True)
    ok("host sees the alert on Sara's answer at the reveal")

    # Host disappears. After 60 s without contact, Sara (seen recently) takes over.
    hctx.close()
    sql(f"update players set last_seen_at = now() - interval '2 minutes' from rooms m "
        f"where m.id = players.room_id and m.code = '{code}' and players.role = 'host'")
    expect(g1.get_by_text("إنت بقيت كبير القعدة")).to_be_visible(timeout=20_000)
    g1.wait_for_timeout(300)
    g1.screenshot(path=f"{OUT}/host-05-new-host.png")
    expect(g1.get_by_role("button", name="شوف الترتيب")).to_be_visible()
    g1.get_by_role("button", name="شوف الترتيب").click()
    expect(g1.get_by_role("button", name="عاللي بعده")).to_be_visible(timeout=10_000)
    ok("host gone: the remaining player becomes host and can move the game on")

    browser.close()

if errors:
    raise SystemExit("page errors:\n" + "\n".join(errors))
print("HOST TOOLS E2E PASSED")
