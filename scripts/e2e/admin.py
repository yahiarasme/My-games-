"""Admin panel e2e: login, overview, editor validation, create/edit for all 3 games, packs,
CSV import with row errors, export, and mixed difficulty in regular rounds."""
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
SHOTS = SHOTS_DIR
errors = []


def sql(q):
    return subprocess.check_output(
        PG + [q], text=True
    ).strip()


def ok(label):
    print("ok -", label, flush=True)


BAD_CSV = """game_type,question,difficulty,status,pack,numeric_target,numeric_unit,accepted_answers,aliases,options,source
closest,كم عدد أرجل العنكبوت؟,easy,published,حيوانات,8,رجل,,,,
closest,سؤال بلا إجابة,easy,published,,,,,,,
majority,أفضل وجبة؟,سهل,published,,,,,,الفطار,
"""
GOOD_CSV = """﻿game_type,question,difficulty,status,pack,numeric_target,numeric_unit,accepted_answers,aliases,options,source
closest,كم عدد أرجل العنكبوت؟,easy,published,حيوانات,8,رجل,,,,
closest,"كم عدد أرجل الأخطبوط، تقريبًا؟",easy,published,حيوانات,٨,ذراع,,,,
unique_answer,اذكر حيوانًا يعيش في الصحراء,medium,draft,,,,الجمل|الضب,الجمل=جمل;البعير,,
majority,أفضل وجبة؟,سهل,draft,,,,,,الفطار|الغدا|العشا,
"""
open(os.path.join(SHOTS_DIR, "bad.csv"), "w").write(BAD_CSV)
open(os.path.join(SHOTS_DIR, "good.csv"), "w").write(GOOD_CSV)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    actx = browser.new_context(viewport={"width": 1280, "height": 900}, locale="ar", accept_downloads=True)
    admin = actx.new_page()
    admin.on("pageerror", lambda e: errors.append(f"admin: {e}"))
    admin.on("dialog", lambda d: d.accept())

    # Login
    admin.goto(f"{BASE}/admin")
    expect(admin.get_by_role("heading", name="لوحة الإدارة")).to_be_visible()
    admin.get_by_label("البريد الإلكتروني").fill("admin@qeshta.test")
    admin.get_by_label("كلمة المرور").fill("wrong")
    admin.get_by_role("button", name="دخول").click()
    expect(admin.get_by_text("البريد أو كلمة المرور غير صحيحة")).to_be_visible()
    ok("wrong password shows an error")

    # A signed-in non-admin is refused.
    admin.get_by_label("البريد الإلكتروني").fill("player@qeshta.test")
    admin.get_by_label("كلمة المرور").fill("correct-horse")
    admin.get_by_role("button", name="دخول").click()
    expect(admin.get_by_text("هذا الحساب ليس مشرفًا")).to_be_visible()
    ok("non-admin account is refused")
    admin.get_by_role("button", name="تسجيل الخروج").click()

    admin.get_by_label("البريد الإلكتروني").fill("admin@qeshta.test")
    admin.get_by_label("كلمة المرور").fill("correct-horse")
    admin.get_by_role("button", name="دخول").click()
    expect(admin.get_by_role("button", name="نظرة عامة")).to_be_visible()
    expect(admin.get_by_text("متاحة للعب").first).to_be_visible()
    admin.screenshot(path=f"{SHOTS}/a1-overview.png", full_page=True)
    ok("admin signs in and sees the overview")

    # New closest question: validation, then save
    admin.get_by_role("button", name="سؤال جديد").first.click()
    dialog = admin.get_by_role("dialog", name="سؤال جديد")
    expect(dialog).to_be_visible()
    dialog.get_by_label("نص السؤال").fill("كم عدد ألوان قوس قزح؟")
    dialog.get_by_role("button", name="حفظ").click()
    expect(dialog.get_by_text("الإجابة الرقمية مطلوبة")).to_be_visible()
    ok("editor shows the server's field error")
    dialog.get_by_label("الإجابة الرقمية").fill("٧")
    dialog.get_by_label("الوحدة (اختياري)").fill("ألوان")
    dialog.get_by_role("radio", name="منشور").click()
    admin.screenshot(path=f"{SHOTS}/a2-editor-closest.png")
    dialog.get_by_role("button", name="حفظ").click()
    expect(dialog).to_be_hidden()
    expect(admin.get_by_text("كم عدد ألوان قوس قزح؟")).to_be_visible()
    assert sql("select numeric_target from private_answer_keys k join questions q on q.id=k.question_id where q.prompt='كم عدد ألوان قوس قزح؟'") == "7"
    ok("closest question saved (Arabic digit target stored as 7) and listed")

    # Unique-answer question with aliases
    admin.get_by_role("button", name="سؤال جديد").first.click()
    dialog = admin.get_by_role("dialog", name="سؤال جديد")
    dialog.get_by_role("radio", name=re.compile("المتكرر غلط")).click()
    dialog.get_by_label("نص السؤال").fill("اذكر عاصمة عربية")
    dialog.get_by_label("الإجابة 1").fill("القاهرة")
    alias = dialog.get_by_placeholder("صيغة بديلة…").first
    alias.fill("مصر القاهرة")
    alias.press("Enter")
    dialog.get_by_role("button", name="إجابة أخرى").click()
    dialog.get_by_label("الإجابة 2").fill("الرياض")
    admin.screenshot(path=f"{SHOTS}/a3-editor-unique.png")
    dialog.get_by_role("button", name="حفظ").click()
    expect(dialog).to_be_hidden()
    stored = sql("select accepted_answers::text from private_answer_keys k join questions q on q.id=k.question_id where q.prompt='اذكر عاصمة عربية'")
    assert "مصر القاهرة" in stored and "الرياض" in stored, stored
    ok("unique-answer question saved with its alias")

    # Majority question
    admin.get_by_role("button", name="سؤال جديد").first.click()
    dialog = admin.get_by_role("dialog", name="سؤال جديد")
    dialog.get_by_role("radio", name=re.compile("امشي مع الأغلبية")).click()
    dialog.get_by_label("نص السؤال").fill("شاي ولا قهوة؟")
    dialog.get_by_label("الخيار 1").fill("شاي")
    dialog.get_by_label("الخيار 2").fill("قهوة")
    dialog.get_by_role("button", name="حفظ").click()
    expect(dialog).to_be_hidden()
    ok("majority question saved")

    # Edit: open from list, change status
    admin.get_by_text("شاي ولا قهوة؟").click()
    dialog = admin.get_by_role("dialog", name="تعديل سؤال")
    dialog.get_by_role("radio", name="مؤرشف").click()
    dialog.get_by_role("button", name="حفظ").click()
    expect(dialog).to_be_hidden()
    assert sql("select status from questions where prompt='شاي ولا قهوة؟'") == "archived"
    ok("editing changes status")

    # Bulk publish via filters + selection
    admin.get_by_label("اللعبة", exact=True).select_option("unique_answer")
    expect(admin.get_by_text("اذكر عاصمة عربية")).to_be_visible()
    admin.get_by_label("تحديد: اذكر عاصمة عربية").check()
    admin.get_by_role("button", name="نشر").click()
    expect(admin.get_by_label("تحديد: اذكر عاصمة عربية")).not_to_be_checked()
    assert sql("select status from questions where prompt='اذكر عاصمة عربية'") == "published"
    admin.screenshot(path=f"{SHOTS}/a4-questions.png", full_page=True)
    ok("filter + bulk publish")

    # Categories are gone from the panel.
    expect(admin.get_by_role("button", name="التصنيفات")).to_have_count(0)
    ok("no categories tab")

    # Packs
    admin.get_by_role("button", name="الحزم").click()
    admin.get_by_role("button", name="حزمة جديدة").click()
    admin.get_by_label("اسم الحزمة").fill("رمضانيات")
    admin.get_by_role("button", name="حفظ").click()
    expect(admin.get_by_text("📦 رمضانيات")).to_be_visible()
    admin.screenshot(path=f"{SHOTS}/a5-packs.png", full_page=True)
    ok("pack created")

    # Import: bad file shows row errors and imports nothing
    admin.get_by_role("button", name="استيراد وتصدير").click()
    before = sql("select count(*) from questions")
    admin.locator("input[type=file]").set_input_files(os.path.join(SHOTS_DIR, "bad.csv"))
    expect(admin.get_by_text("الإجابة الرقمية مطلوبة")).to_be_visible()
    expect(admin.get_by_text("أضف من خيارين إلى ٦ خيارات")).to_be_visible()
    expect(admin.get_by_role("button", name=re.compile(r"^استيراد \d"))).to_be_disabled()
    admin.screenshot(path=f"{SHOTS}/a6-import-errors.png", full_page=True)
    assert sql("select count(*) from questions") == before
    ok("bad CSV: row-level errors shown, import blocked, nothing written")

    admin.locator("input[type=file]").set_input_files(os.path.join(SHOTS_DIR, "good.csv"))
    expect(admin.get_by_text("حزم جديدة ستُنشأ")).to_be_visible()
    admin.get_by_role("button", name=re.compile("استيراد 4 سؤال")).click()
    expect(admin.get_by_text("تم استيراد")).to_be_visible()
    assert sql("select count(*) from questions") == str(int(before) + 4)
    assert sql("select numeric_target from private_answer_keys k join questions q on q.id=k.question_id where q.prompt like 'كم عدد أرجل الأخطبوط%'") == "8"
    ok("good CSV (BOM, quoted comma, Arabic digits) imports 4 questions")

    # Export
    with admin.expect_download() as dl:
        admin.get_by_role("button", name="تصدير", exact=True).click()
    content = open(dl.value.path(), encoding="utf-8-sig").read()
    assert content.startswith("game_type,question") and "اذكر عاصمة عربية" in content and "مصر القاهرة" in content
    ok("export downloads a CSV with answers and aliases")

    # Publish the auto-created pack so its questions become playable.
    admin.get_by_role("button", name="الحزم").click()
    admin.locator("div").filter(has_text=re.compile("^📦 حيوانات")).first.wait_for()
    sql("update question_packs set status='published' where name='حيوانات'")

    # Publish a library game using the two-question pack and a local image.
    admin.get_by_role("button", name="الألعاب", exact=True).click()
    admin.get_by_role("button", name="لعبة جديدة").click()
    admin.get_by_label("اسم اللعبة", exact=True).fill("عالم الحيوانات")
    admin.get_by_label("اسم المؤلف").fill("يحيى")
    admin.get_by_label("وصف اللعبة").fill("اختبر معلوماتك عن الحيوانات.")
    admin.locator('input[type=file]').set_input_files(f"{SHOTS}/a1-overview.png")
    expect(admin.get_by_alt_text("معاينة الغلاف")).to_be_visible()
    admin.get_by_label("مصدر الأسئلة").select_option(label="حيوانات")
    admin.get_by_role("radio", name="منشورة").click()
    admin.get_by_role("button", name="حفظ اللعبة").click()
    expect(admin.get_by_role("heading", name="عالم الحيوانات")).to_be_visible()
    expect(admin.get_by_text("الأسئلة 2", exact=True)).to_be_visible()
    admin.screenshot(path=f"{SHOTS}/a-games.png", full_page=True)
    ok("admin publishes a game with an uploaded cover and selected question pack")

    # Host lobby: difficulty filter, no categories
    hctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="ar", is_mobile=True, has_touch=True)
    host = hctx.new_page()
    host.on("pageerror", lambda e: errors.append(f"host: {e}"))
    host.goto(BASE)
    host.get_by_placeholder("مثلًا: يحيى").fill("هند")
    host.get_by_role("button", name="الصورة قشطة").click()
    host.get_by_role("button", name="يلا نلعب").click()
    host.get_by_role("button", name="لمّ الشلة").click()
    host.get_by_label("بحث في الألعاب").fill("يحيى")
    expect(host.get_by_role("button", name="الأقرب صح")).to_have_count(0)
    host.get_by_role("button", name="عالم الحيوانات").click()
    expect(host.get_by_text("اختبر معلوماتك عن الحيوانات.").last).to_be_visible()
    expect(host.locator('img[src^="data:image/jpeg"]:visible')).to_be_visible()
    host.get_by_role("button", name="رجوع").click()
    expect(host.get_by_label("بحث في الألعاب")).to_have_value("يحيى")
    host.get_by_role("button", name="عالم الحيوانات").click()
    expect(host.get_by_role("button", name="20 سؤال")).to_have_count(0)
    host.screenshot(path=f"{SHOTS}/a-detail.png", full_page=True)
    host.get_by_role("button", name="يلا بينا").click()
    host.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    expect(host.get_by_alt_text("غلاف اللعبة")).to_be_visible()
    expect(host.get_by_text("يحيى", exact=True)).to_be_visible()
    expect(host.get_by_text("اختبر معلوماتك عن الحيوانات.")).to_be_visible()
    expect(host.get_by_text("الأسئلة 2", exact=True)).to_be_visible()
    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    expect(host.get_by_text("السؤال 1 من 2")).to_be_visible(timeout=10_000)
    expect(host.get_by_role("heading", name=re.compile("العنكبوت|الأخطبوط"))).to_be_visible()
    host.goto(BASE)
    host.get_by_role("button", name="لمّ الشلة").click()
    expect(host.get_by_text("مرات اللعب 1", exact=True)).to_be_visible()
    ok("search, details, scoped hosting and real play count")
    host.get_by_role("button", name="الأقرب صح").first.click()
    expect(host.get_by_text("الصعوبة", exact=True)).to_have_count(0)
    host.get_by_role("button", name="يلا بينا").click()
    host.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    code = host.url.rsplit("/", 1)[1]
    levels = f"select coalesce(settings->'difficulties','[]') from rooms where code='{code}'"
    assert sql(levels) == "[]"
    expect(host.get_by_text("التصنيفات")).to_have_count(0)
    # Reopen a lobby created by an older client with a hard-only filter.
    sql(f"""update rooms set settings=jsonb_set(settings,'{{difficulties}}','["hard"]') where code='{code}'""")
    host.reload()
    host.get_by_role("button", name="الإعدادات").click()
    expect(host.get_by_role("button", name="احفظ التغييرات")).to_be_visible()
    expect(host.get_by_text("الصعوبة", exact=True)).to_have_count(0)
    host.get_by_role("button", name="احفظ التغييرات").click()
    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).wait_for()
    assert sql(levels) == "[]"
    host.screenshot(path=f"{SHOTS}/a7-lobby-mixed.png", full_page=True)
    # Direct start from a legacy room must work without reopening settings.
    before = sql(f"select settings - 'difficulties' from rooms where code='{code}'")
    sql(f"""update rooms set settings=jsonb_set(settings,'{{difficulties}}','["hard"]') where code='{code}'""")
    host.reload()
    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    expect(host.get_by_text("السؤال 1 من", exact=False)).to_be_visible(timeout=10_000)
    assert sql(levels) == "[]"
    assert sql(f"select settings - 'difficulties' from rooms where code='{code}'") == before
    ok("creation, settings and direct legacy starts use all available difficulties")

    # Twenty-round setup, settings and scoring input.
    host.goto(BASE)
    host.get_by_role("button", name="لمّ الشلة").click()
    host.get_by_role("button", name="الأقرب صح", exact=True).click()
    host.get_by_role("button", name="20 سؤال").click()
    host.get_by_role("button", name="يلا بينا").click()
    expect(host.get_by_text("20 سؤال", exact=True)).to_be_visible()
    host.get_by_role("button", name="الإعدادات").click()
    expect(host.get_by_role("button", name="20 سؤال")).to_have_attribute("aria-pressed", "true")
    host.get_by_role("button", name="10 أسئلة").click()
    host.get_by_role("button", name="20 سؤال").click()
    host.get_by_role("button", name="احفظ التغييرات").click()
    host.get_by_role("button", name=re.compile("يلا نبدأ|نجرّب لوحدنا")).click()
    expect(host.get_by_text("السؤال 1 من 20")).to_be_visible()
    host.get_by_role("button", name="قيمة 20", exact=True).click()
    host.locator("#answer").fill("42")
    host.get_by_role("button", name="ابعت").click()
    expect(host.get_by_role("button", name=re.compile("تعديل حكم هند.*20 نقطة"))).to_be_visible()
    ok("20 rounds in setup and settings, and 20-point scoring")

    # Mobile admin layout check
    mctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="ar", is_mobile=True, has_touch=True)
    m = mctx.new_page()
    m.goto(f"{BASE}/admin")
    m.get_by_label("البريد الإلكتروني").fill("admin@qeshta.test")
    m.get_by_label("كلمة المرور").fill("correct-horse")
    m.get_by_role("button", name="دخول").click()
    m.get_by_role("button", name="الأسئلة").click()
    expect(m.get_by_text("اذكر عاصمة عربية")).to_be_visible()
    m.screenshot(path=f"{SHOTS}/a8-mobile-questions.png")
    m.get_by_text("اذكر عاصمة عربية").click()
    m.screenshot(path=f"{SHOTS}/a9-mobile-editor.png")
    ok("admin works on a phone-sized screen")

    browser.close()

if errors:
    print("PAGE ERRORS:\n" + "\n".join(errors))
    sys.exit(1)
print("ADMIN E2E PASSED")
