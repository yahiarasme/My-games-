"""Room chat: two phones talk in the lobby, the host moderates, the chat hides during a question
and comes back on the reveal. Realtime is absent in the stand-in, so delivery uses the polling fallback.
Run after scripts/e2e/reset-db.sh with the stand-in and Vite running.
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

    # Guest writes; the host sees an unread badge without opening the chat.
    guest.get_by_test_id("chat-button").click()
    sheet = guest.get_by_role("dialog", name="شات الأوضة")
    expect(sheet.get_by_text("مفيش رسايل من ساعة ما دخلت")).to_be_visible(timeout=10_000)
    box = sheet.get_by_label("اكتب رسالة")
    box.fill("أهلاً يا <b>جماعة</b> 👋")
    box.press("Enter")
    expect(sheet.get_by_text("أهلاً يا <b>جماعة</b> 👋")).to_be_visible(timeout=10_000)
    expect(sheet.get_by_text("بتتبعت…")).to_have_count(0, timeout=10_000)
    assert sql(f"select count(*) from public.chat_messages") == "1"
    ok("guest sends; markup is shown as text; one row stored")

    expect(host.get_by_role("button", name=re.compile("الشات، 1 رسالة جديدة"))).to_be_visible(timeout=10_000)
    host.screenshot(path=f"{OUT}/chat-01-lobby-badge.png")
    host.get_by_test_id("chat-button").click()
    hsheet = host.get_by_role("dialog", name="شات الأوضة")
    expect(hsheet.get_by_text("أهلاً يا <b>جماعة</b> 👋")).to_be_visible()
    expect(hsheet.get_by_text("سارة")).to_be_visible()
    hsheet.get_by_label("اكتب رسالة").fill("نورتي يا سارة")
    hsheet.get_by_role("button", name="ابعت").click()
    expect(sheet.get_by_text("نورتي يا سارة")).to_be_visible(timeout=10_000)
    no_overflow(host, "chat sheet")
    host.wait_for_timeout(600)
    host.screenshot(path=f"{OUT}/chat-02-sheet-host.png")
    guest.screenshot(path=f"{OUT}/chat-03-sheet-guest.png")
    ok("host reads and replies; the guest gets it")

    # 200-character limit in the input.
    long = "ا" * 210
    box.fill(long)
    assert len(box.input_value()) == 200
    expect(sheet.get_by_text("0 حرف فاضلين")).to_be_visible()
    box.fill("")
    ok("input stops at 200 characters with a counter")

    # Host deletes a message and mutes the guest.
    hsheet.get_by_role("button", name=re.compile("خيارات رسالة سارة")).click()
    hsheet.get_by_role("button", name="امسح").click()
    expect(sheet.get_by_text("أهلاً يا <b>جماعة</b> 👋")).to_have_count(0, timeout=10_000)
    ok("host deletes a message for everyone")

    guest.get_by_label("اكتب رسالة").fill("تاني")
    guest.get_by_label("اكتب رسالة").press("Enter")
    expect(hsheet.get_by_text("تاني")).to_be_visible(timeout=10_000)
    hsheet.get_by_role("button", name=re.compile("خيارات رسالة سارة")).click()
    hsheet.get_by_role("button", name="اكتمه").click()
    expect(sheet.get_by_text("كبير القعدة كتمك")).to_be_visible(timeout=10_000)
    expect(hsheet.get_by_role("button", name="رجّع الكلام لـ سارة")).to_be_visible()
    hsheet.get_by_role("button", name="رجّع الكلام لـ سارة").click()
    expect(sheet.get_by_label("اكتب رسالة")).to_be_visible(timeout=10_000)
    ok("host mutes and unmutes the guest")

    hsheet.get_by_role("button", name="اقفل الشات").click()
    expect(sheet.get_by_text("كبير القعدة قفل الشات.")).to_be_visible(timeout=10_000)
    guest.wait_for_timeout(600)
    guest.screenshot(path=f"{OUT}/chat-04-closed.png")
    hsheet.get_by_role("button", name="افتح الشات").click()
    expect(sheet.get_by_label("اكتب رسالة")).to_be_visible(timeout=10_000)
    ok("host closes and reopens the chat for the room")

    # Local quiet: no badge on the guest's phone.
    sheet.get_by_role("button", name="اكتم عدّاد الرسايل على موبايلي").click()
    guest.keyboard.press("Escape")
    expect(guest.get_by_role("dialog")).to_have_count(0)
    hsheet.get_by_label("اكتب رسالة").fill("محدش هيشوف العداد")
    hsheet.get_by_label("اكتب رسالة").press("Enter")
    expect(hsheet.get_by_text("محدش هيشوف العداد")).to_be_visible(timeout=10_000)
    guest.wait_for_timeout(6_000)
    expect(guest.get_by_test_id("chat-button")).to_have_attribute("aria-label", "الشات")
    ok("quiet mode on one phone hides its badge")

    # A question hides the chat and closes the open sheet; the reveal brings it back.
    host.get_by_role("button", name="اقفل", exact=True).click()
    host.get_by_role("button", name=re.compile("يلا نبدأ")).click()
    expect(host.get_by_text("السؤال 1 من 3")).to_be_visible(timeout=10_000)
    expect(guest.get_by_text("السؤال 1 من 3")).to_be_visible(timeout=15_000)
    expect(host.get_by_test_id("chat-button")).to_have_count(0)
    expect(guest.get_by_test_id("chat-button")).to_have_count(0)
    ok("no chat button while a question is on screen")

    sql(f"update public.rounds set deadline_at = now() - interval '5 seconds' where room_id = (select id from public.rooms where code='{code}')")
    for pg in (host, guest):
        expect(pg.get_by_test_id("chat-button")).to_be_visible(timeout=20_000)
    host.wait_for_timeout(800)
    host.screenshot(path=f"{OUT}/chat-05-reveal-button.png")
    guest.get_by_test_id("chat-button").click()
    guest.get_by_label("اكتب رسالة").fill("يا خسارة")
    guest.get_by_label("اكتب رسالة").press("Enter")
    expect(guest.get_by_role("dialog").get_by_text("يا خسارة")).to_be_visible(timeout=10_000)
    expect(guest.get_by_text("بتتبعت…")).to_have_count(0, timeout=10_000)
    ok("chat is back on the reveal")

    browser.close()

assert not errors, "\n".join(errors)
print("ALL CHAT E2E PASSED")
