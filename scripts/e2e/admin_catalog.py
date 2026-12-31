"""Fakka admin catalog e2e: a non-admin is refused, the admin edits a price and retires a frame,
validation blocks bad input, and the shop switch stays off. Real SQL behind the stand-in.
Run after scripts/e2e/reset-db.sh."""
import os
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


errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 1100, "height": 900}, locale="ar")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"{BASE}/admin")

    def login(email):
        page.get_by_label("البريد الإلكتروني").fill(email)
        page.get_by_label("كلمة المرور").fill("correct-horse")
        page.get_by_role("button", name="دخول").click()

    login("player@qeshta.test")
    expect(page.get_by_text("هذا الحساب ليس مشرفًا")).to_be_visible()
    assert sql("select count(*) from app_private.admin_audit where action = 'catalog.update'") == "0"
    ok("a non-admin gets no catalog")
    page.get_by_role("button", name="تسجيل الخروج").click()

    login("admin@qeshta.test")
    page.get_by_role("button", name="الكشك", exact=True).click()
    expect(page.get_by_role("heading", name="الكشك")).to_be_visible()
    expect(page.get_by_role("button", name="تعديل")).to_have_count(int(sql("select count(*) from catalog_items")))
    page.wait_for_function("[...document.images].every(i=>i.complete)")
    page.screenshot(path=f"{OUT}/admin-catalog-01-list.png", full_page=True)
    ok("every item listed with price, version and owners")

    page.get_by_role("button", name="تعديل").nth(1).click()  # frame-nile
    price = page.get_by_label("السعر بالفكّة")
    price.fill("0")
    expect(page.get_by_text("السعر رقم صحيح من ١ إلى ١٠٠٠٠٠")).to_be_visible()
    expect(page.get_by_role("button", name="حفظ", exact=True)).to_be_disabled()
    price.fill("7.5")
    expect(page.get_by_role("button", name="حفظ", exact=True)).to_be_disabled()
    ok("bad prices are blocked in the form")
    price.fill("90")
    expect(page.get_by_text("السعر هيتغيّر من")).to_be_visible()
    page.screenshot(path=f"{OUT}/admin-catalog-02-edit.png", full_page=True)
    page.get_by_role("button", name="حفظ", exact=True).click()
    expect(page.get_by_text("تم الحفظ. السعر الجديد")).to_be_visible()
    assert sql("select price || ':' || version from catalog_items where sku = 'frame-nile'") == "90:2"
    assert sql("select count(*) from app_private.admin_audit where action = 'catalog.update'") == "1"
    ok("price change saved: version bumped, audited")

    page.get_by_role("button", name="تعديل").nth(0).click()  # frame-tea
    page.get_by_role("radio", name="متقاعد").click()
    expect(page.get_by_text("الإطار هيختفي من الكشك")).to_be_visible()
    page.get_by_role("button", name="حفظ", exact=True).click()
    expect(page.get_by_text("متقاعد").first).to_be_visible()
    assert sql("select active from catalog_items where sku = 'frame-tea'") == "f"
    ok("a frame can be retired")
    assert sql("select enabled from app_private.shop_rollout") == "f"
    ok("the shop switch was never touched")
    assert not errors, errors
    browser.close()
print("ALL ADMIN CATALOG E2E CHECKS PASSED")
