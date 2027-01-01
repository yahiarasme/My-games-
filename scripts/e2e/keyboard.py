"""Run after reset-db.sh. Simulate the reduced viewport above a mobile keyboard."""
import os
import re
import subprocess
from playwright.sync_api import expect, sync_playwright

# A full 20-question pack with predictable free-text answers.
subprocess.run(["psql", "-v", "ON_ERROR_STOP=1", "-d", os.getenv("E2E_DB", "qeshta_e2e"), "-c", """
update questions set status='draft' where game_type='unique_answer';
with extras as (
  insert into questions(game_type, prompt, difficulty, status)
  select 'unique_answer','اذكر علامة من علامات الترقيم في اللغة العربية (' || i || ')','easy','published'
  from generate_series(1,20) i returning id)
insert into private_answer_keys(question_id,accepted_answers)
select id, '[{"answer":"الفاصلة","aliases":[]},{"answer":"النقطة","aliases":[]}]'::jsonb from extras
"""], check=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ar")
    page.goto("http://localhost:5173")

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    page.get_by_placeholder("مثلًا: يحيى").fill("هند")
    button("يلا نلعب").click()
    button("لمّ الشلة").click()
    page.get_by_role("button", name="المتكرر غلط").first.click()
    button("20 سؤال").click()
    button("يلا بينا").click()
    page.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    answer = page.locator("#answer")
    answer.fill("الفاصلة")
    page.wait_for_timeout(350)
    for width, height in [(390, 410), (355, 348), (320, 310)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(150)
        prompt = page.locator("h1")
        expect(prompt).to_be_in_viewport(ratio=1)
        expect(answer).to_be_in_viewport(ratio=1)
        expect(button("ابعت")).to_be_in_viewport(ratio=1)
        assert prompt.evaluate("el => el.scrollHeight <= el.clientHeight")
        assert prompt.bounding_box()["y"] + prompt.bounding_box()["height"] < answer.bounding_box()["y"]
        boxes = [button(f"قيمة {n}").bounding_box() for n in (1, 5, 16, 20)]
        first, fifth, sixteenth, last = boxes
        assert first["x"] < fifth["x"] and first["y"] == fifth["y"]
        assert first["x"] == sixteenth["x"] and first["y"] < sixteenth["y"]
        assert last["x"] == fifth["x"] and last["y"] == sixteenth["y"]
        before = prompt.bounding_box()["y"]
        for value in (1, 20):
            pick = button(f"قيمة {value}")
            pick.scroll_into_view_if_needed()
            pick.tap()
            expect(pick).to_have_attribute("aria-pressed", "true")
            expect(answer).to_be_focused()
            expect(answer).to_have_value("الفاصلة")
            assert abs(prompt.bounding_box()["y"] - before) < 1
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.screenshot(path=f"{os.getenv('E2E_SHOTS','/tmp')}/keyboard-{width}.png")
    answer.press("Enter")
    expect(page.get_by_text("نتيجة السؤال 1 من")).to_be_visible()
    expect(page.locator('[aria-label="20 نقطة"]')).to_be_visible()
    page.set_viewport_size({"width": 355, "height": 720})
    button("شوف الترتيب").click()
    expect(page.get_by_role("heading", name="ترتيب اللاعبين")).to_be_visible()
    button("عاللي بعده").click()
    expect(button("قيمة 20، مستخدمة، كسبت")).to_be_disabled()
    button("قيمة 19").click()
    answer.fill("النقطة")
    answer.press("Enter")
    expect(page.locator('[aria-label="19 نقطة"]')).to_have_text("19")
    page.get_by_role("button", name=re.compile("تعديل حكم")).click()
    expect(page.get_by_role("button", name=re.compile("تعديل حكم"))).to_have_attribute("aria-pressed", "false")
    lost = page.locator('[aria-label="القيمة 19، المكسب صفر"]')
    expect(lost).to_have_text("19")
    expect(lost).to_have_css("background-color", "rgb(158, 39, 53)")
    page.screenshot(path=f"{os.getenv('E2E_SHOTS','/tmp')}/lost-pick.png")
    button("الترتيب").click()
    expect(page.get_by_role("list", name="ترتيب اللاعبين").get_by_text("20", exact=True)).to_be_visible()
    button("شوف الترتيب").click()
    expect(page.get_by_role("heading", name="ترتيب اللاعبين")).to_be_visible()
    button("عاللي بعده").click()
    expect(button("قيمة 19، مستخدمة، خسرت")).to_be_disabled()
    expect(button("قيمة 20، مستخدمة، كسبت")).to_be_disabled()
    expect(button("قيمة 1")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("main")).to_have_css("opacity", "1")
    page.screenshot(path=f"{os.getenv('E2E_SHOTS','/tmp')}/pick-history.png")
    browser.close()
    print("Keyboard layout, scrolling, focus, Enter and 20-point win passed")
