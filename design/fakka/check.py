"""Run with Python Playwright and Chromium while npm run dev is running."""
import os
from playwright.sync_api import sync_playwright

base = os.getenv("FAKKA_URL", "http://localhost:5173/design/fakka/")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(reduced_motion="reduce")
    for width in (320, 430):
        page.set_viewport_size({"width": width, "height": 720})
        for screen, action in (("home", "لمّ الشلة"), ("profile", "يلا نلعب ماتش")):
            boxes = []
            for balance in (0, 75, 99999):
                page.goto(f"{base}?page={screen}&balance={balance}&name=يحيى حسام الدين Yahia")
                page.locator("main h1").wait_for()
                page.evaluate("document.fonts.ready")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                boxes.append(page.get_by_text(action).bounding_box())
                trigger = page.locator('[aria-label*="افتح المحفظة"]')
                trigger.press("Enter")
                page.get_by_text("ألمّ فكّة إزاي؟").click()
                page.keyboard.press("Escape")
                assert trigger.evaluate("el => document.activeElement === el")
            assert boxes.count(boxes[0]) == 3

        page.goto(base + "?page=result")
        page.get_by_text("شاهد إعلان").click()
        page.get_by_text("إلغاء").click()
        assert "٨٠" in page.locator("main h1").inner_text()
        page.get_by_text("شاهد إعلان").click()
        page.get_by_text("محاكاة التأكيد").click()
        assert "١١٠" in page.locator("main h1").inner_text()
        for state in ("quota", "capped", "unavailable", "pending", "offline", "verified"):
            page.goto(base + "?page=result&state=" + state)
            page.get_by_text("كمّل", exact=True).wait_for()
            assert not page.get_by_text("شاهد إعلان").count()
    browser.close()
