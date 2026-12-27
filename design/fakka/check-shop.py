"""Shop and inventory prototype checks. Run with Python Playwright and Chromium while npm run dev is running."""
import os
from playwright.sync_api import sync_playwright

base = os.getenv("FAKKA_URL", "http://localhost:5173/design/fakka/")
shots = os.getenv("SHOTS")


def bal(page):
    return page.locator('[aria-label^="رصيدك"]').first.get_attribute("aria-label")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(reduced_motion="reduce")
    for width in (320, 430):
        page.set_viewport_size({"width": width, "height": 760})
        page.goto(base + "?page=shop&balance=70")
        page.locator("main h1").wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator("main li button").count() == 6
        if shots and width == 430:
            page.screenshot(path=f"{shots}/shop.png")
        # insufficient: 70 vs 75
        page.get_by_role("button", name="إطار الشاي").click()
        assert page.get_by_text("فاضلك ٥ فكّة").count() >= 1
        page.get_by_role("button", name="ألمّ فكّة").click()
        page.get_by_text("جرّب أكسب ٥ فكّة").click()
        page.get_by_role("button", name="رجوع لـ إطار الشاي").click()
        assert page.get_by_role("button", name="اشتريه بـ ٧٥ فكّة").is_enabled()  # selected item kept
        if shots and width == 430:
            page.screenshot(path=f"{shots}/sheet.png")
        # failure then retry then success, balance 75 -> 0, never negative
        page.get_by_role("button", name="اشتريه بـ ٧٥ فكّة").dblclick()
        page.get_by_text("الإطار بقى بتاعك!").wait_for()
        assert page.locator("dialog .avatar-frame__layer").evaluate("el => getComputedStyle(el).animationName === 'none'")
        assert "٠" in page.locator("[role=status] bdi").first.inner_text()
        page.get_by_role("button", name="البسه دلوقتي").click()
        page.get_by_text("لبست الإطار").wait_for()
        page.get_by_role("button", name="تمام").click()
        # owned tile shows equipped; cannot repurchase
        page.get_by_text("جرّب في الماتش").click()
        assert page.locator("ol [data-frame]").count() == 6
        assert page.locator("ol [data-frame]").evaluate_all("""els => els.every(el => {
          const frame = el.getBoundingClientRect(), avatar = el.parentElement.getBoundingClientRect()
          const name = el.parentElement.nextElementSibling.getBoundingClientRect()
          return Math.abs(frame.width-60)<.1 && avatar.width===36 && name.right<frame.left &&
            Math.abs(frame.x+30-avatar.x-18)<.1 && Math.abs(frame.y+30-avatar.y-18)<.1
        })""")
        assert page.locator("ol [data-frame]").first.get_attribute("data-frame") == "frame-tea"
        page.get_by_text("ارجع للكشك").click()
        assert page.get_by_role("button", name="إطار الشاي").get_attribute("aria-label").endswith("لابسه دلوقتي")
        page.get_by_role("button", name="مقتنياتي").click()
        page.get_by_text("لابسه دلوقتي").first.wait_for()
        if shots and width == 430:
            page.screenshot(path=f"{shots}/inventory.png")
        page.get_by_role("button", name="البس من غير إطار").click()
        page.get_by_role("button", name="البسه").first.wait_for()
    # empty inventory + reset
    page.goto(base + "?page=inventory&balance=0")
    assert page.get_by_text("لسه معاكش إطارات").is_visible()
    browser.close()
print("ok")
