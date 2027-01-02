"""«اعزم صاحب اللعبة» end to end: hidden while off, the admin turns it on, a player treats the owner (surviving a reload
on the way back and a double tap), the admin confirms, the player is thanked once. Real SQL behind the stand-in.
Run after scripts/e2e/reset-db.sh."""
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
PAY = "https://ipn.eg/S/example/instapay/2DcFGv"


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


def ok(label):
    print("ok -", label, flush=True)


errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def shot(page, name):
        page.wait_for_function("[...document.images].every(i => i.complete && i.naturalWidth)")
        page.wait_for_timeout(1200)
        for width, height in ((320, 568), (390, 844)):
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_timeout(150)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{name} overflows at {width}"
            page.screenshot(path=f"{OUT}/support-{name}-{width}.png", full_page=True)

    phone = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ar",
                                is_mobile=True, has_touch=True).new_page()
    phone.on("pageerror", lambda e: errors.append(f"phone: {e}"))
    phone.goto(BASE)
    phone.get_by_placeholder("مثلًا: يحيى").fill("سيد")
    phone.get_by_role("button", name="الصورة قشطة").click()
    phone.get_by_role("button", name="يلا نلعب").click()
    expect(phone.get_by_role("button", name="لمّ الشلة")).to_be_visible()
    phone.wait_for_load_state("networkidle")
    entry = phone.get_by_role("button", name="اعزم صاحب اللعبة")
    expect(entry).to_have_count(0)
    phone.goto(f"{BASE}/support")
    expect(phone.get_by_text("العزومات مقفولة دلوقتي")).to_be_visible()
    ok("off: no way in, and the page says so")

    admin = browser.new_context(viewport={"width": 1000, "height": 900}, locale="ar").new_page()
    admin.on("pageerror", lambda e: errors.append(f"admin: {e}"))
    admin.goto(f"{BASE}/admin#support")
    admin.get_by_label("البريد الإلكتروني").fill("admin@qeshta.test")
    admin.get_by_label("كلمة المرور").fill("correct-horse")
    admin.get_by_role("button", name="دخول").click()
    turn_on = admin.get_by_role("button", name="احفظ وأظهرها للاعبين")
    expect(turn_on).to_be_disabled()
    link = admin.get_by_label(re.compile("لينك الدفع"))
    link.fill("example@instapay")
    expect(admin.get_by_text("ده مش لينك InstaPay")).to_be_visible()
    expect(turn_on).to_be_disabled()
    link.fill(f"{PAY} Click the link to send money to example@instapay")
    admin.get_by_label(re.compile("هدف الشهر")).fill("1500")
    turn_on.click()
    expect(admin.get_by_text("والعزومات ظاهرة للاعبين")).to_be_visible()
    assert sql("select pay_to from app_private.support_settings") == PAY
    ok("the admin turns it on with the shared text, and not without a real InstaPay link")

    phone.goto(BASE)
    expect(entry).to_be_visible()
    shot(phone, "home")
    entry.click()
    expect(phone.get_by_text("مين أول واحد يعزمه الشهر ده؟")).to_be_visible()
    expect(phone.get_by_role("progressbar")).to_have_count(0)
    phone.get_by_text("طبق كشري").click()
    shot(phone, "choose")
    ok("nobody yet: an invitation instead of a number")

    # Stands in for the phone handing the link to InstaPay: a 204 leaves the page where it is, as the app opening does.
    opened = []
    phone.route("https://ipn.eg/**", lambda route: (opened.append(route.request.url), route.fulfill(status=204)))
    phone.get_by_role("link", name="ابعت على InstaPay").click()
    expect(phone.get_by_role("heading", name="بعت الـ١٠٠ جنيه؟")).to_be_visible()
    assert opened == [PAY], opened
    assert sql("select count(*) from app_private.support_transfers") == "0"
    phone.reload()
    expect(phone.get_by_role("heading", name="بعت الـ١٠٠ جنيه؟")).to_be_visible()
    shot(phone, "pay")
    ok("one tap opens the InstaPay link, and the question on the way back survives a reload")
    phone.get_by_role("button", name="لأ، مبعتش").click()
    expect(phone.get_by_role("link", name="ابعت على InstaPay")).to_be_visible()
    phone.get_by_text("طبق كشري").click()
    phone.get_by_role("link", name="ابعت على InstaPay").click()

    phone.get_by_role("button", name="أيوه، بعت").dblclick()
    expect(phone.get_by_text("عزومتك اتسجلت!")).to_be_visible()
    assert sql("select count(*) || ':' || min(amount) from app_private.support_transfers") == "1:100"
    shot(phone, "sent")
    phone.goto(f"{BASE}/support")
    expect(phone.get_by_text("لسه بنتأكد من التحويل")).to_be_visible()
    expect(phone.get_by_text("مين أول واحد يعزمه الشهر ده؟")).to_be_visible()
    ok("a double tap is one transfer, and it is not counted before it is confirmed")

    admin.reload()
    expect(admin.get_by_text("١٠٠ جنيه · سيد")).to_be_visible()
    admin.get_by_role("button", name="وصلت", exact=True).click()
    expect(admin.get_by_text("الشهر ده وصل ١٠٠ جنيه")).to_be_visible()
    admin.wait_for_function("[...document.images].every(i => i.complete)")
    admin.screenshot(path=f"{OUT}/support-admin.png", full_page=True)
    ok("the admin confirms")

    phone.goto(BASE)
    thanks = phone.get_by_role("dialog")
    expect(thanks).to_contain_text("الكشري وصل، والسيرفر شبع!")
    expect(thanks).to_contain_text("تسلم إيدك يا سيد")
    shot(phone, "thanks")
    with phone.expect_response(re.compile("ack_support_thanks")):
        thanks.get_by_role("button", name="بالهنا والشفا").click()
    phone.reload()
    expect(entry).to_be_visible()
    expect(thanks).to_have_count(0)
    ok("thanked once")
    entry.click()
    expect(phone.get_by_text("١٠٠ من ١٬٥٠٠ جنيه · واحد عزم")).to_be_visible()
    shot(phone, "progress")
    ok("now the real total shows")
    browser.close()

assert not errors, errors
print("SUPPORT PASSED")
