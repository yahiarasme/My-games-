"""Every game, regular round and final: after answering, a player gets the waiting page (live answers)
and the chat; a player still answering gets neither; a typed but unsent answer counts at the deadline.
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
GAMES = {"closest": "الأقرب صح", "unique_answer": "المتكرر غلط", "majority": "امشي مع الأغلبية",
         "common": "طلّع المشترك", "who_am_i": "أنا مين؟"}


def sql(q):
    return subprocess.check_output(PG + [q], text=True).strip()


# Open every game here and give the two word games a small bank.
sql("update game_types set is_enabled = true")
for i in range(8):
    sql(f"""with q as (insert into questions(game_type, prompt, difficulty, status, options, pack_id)
          select 'majority', 'سؤال تجربة رقم {i}', (array['easy','medium','hard'])[1+{i}%3], 'published', '["شاي","قهوة","عصير"]',
                 (select pack_id from app_private.library_games where game_type='majority' limit 1) returning id)
        insert into private_answer_keys(question_id) select id from q""")
    sql(f"""with q as (insert into questions(game_type, prompt, difficulty, status, options, pack_id)
          select 'common', 'إيه المشترك {i}؟', (array['easy','medium','hard'])[1+{i}%3], 'published', '["تفاح","موز","برتقال","عنب"]',
                 (select pack_id from app_private.library_games where game_type='common' limit 1) returning id)
        insert into private_answer_keys(question_id, accepted_answers) select id, '[{{"answer":"فاكهة","aliases":[]}}]'::jsonb from q""")

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name, avatar):
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="ar", is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        page.goto(BASE)
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button", name=f"الصورة {avatar}").click()
        page.get_by_role("button", name="يلا نلعب").click()
        expect(page.get_by_role("button", name="لمّ الشلة")).to_be_visible()
        return page

    host, guest = phone("هند", "قشطة"), phone("سارة", "طعمية")

    for game, title in GAMES.items():
        host.goto(BASE)
        host.get_by_role("button", name="لمّ الشلة").click()
        host.get_by_role("button", name=title).first.click()
        host.get_by_role("button", name="يلا بينا").click()
        host.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
        code = host.url.rsplit("/", 1)[1]
        guest.goto(f"{BASE}/r/{code}")
        join = guest.get_by_role("button", name=re.compile("ادخل"))
        lobby = guest.get_by_text("مستنيين الكبير يبدأ")
        expect(join.or_(lobby).first).to_be_visible(timeout=10_000)
        if not lobby.count():
            join.first.click()
        expect(host.get_by_text("(2/20)")).to_be_visible(timeout=10_000)
        host.get_by_role("button", name=re.compile("يلا نبدأ")).click()

        def fill(page, last):
            if game == "majority":
                page.get_by_role("radio").or_(page.get_by_role("button", name=re.compile("شاي|قهوة"))).first.click()
            else:
                page.locator("#answer").fill(("70" if last else "50") if game == "closest" else ("سم" if last else "إجابتي"))

        def play(final):
            where = f"{game} {'final' if final else 'regular'}"
            label = "ثبّت اختياري" if game == "majority" else "ابعت"
            send = host.get_by_role("button", name=label, exact=True)
            for pg in (host, guest):
                expect(pg.get_by_role("button", name=label, exact=True)).to_be_visible(timeout=20_000)
            fill(guest, True)
            fill(host, False)
            send.click()
            waiting = host.get_by_role("region", name="الإجابات لحد دلوقتي")
            expect(waiting).to_be_visible(timeout=10_000)
            host.get_by_test_id("chat-button").click()
            sheet = host.get_by_role("dialog", name="شات الأوضة")
            sheet.get_by_label("اكتب رسالة").fill(f"سر {where}")
            sheet.get_by_label("اكتب رسالة").press("Enter")
            expect(sheet.get_by_text(f"سر {where}")).to_be_visible(timeout=10_000)
            expect(sheet.get_by_text("بتتبعت…")).to_have_count(0, timeout=10_000)
            sheet.get_by_label("اكتب رسالة").fill("لسه بكتب")
            # The guest is still answering: no waiting page, no chat.
            guest.wait_for_timeout(4_500)
            expect(guest.get_by_test_id("chat-button")).to_have_count(0)
            expect(guest.get_by_role("region", name="الإجابات لحد دلوقتي")).to_have_count(0)
            host.keyboard.press("Escape")
            expect(host.get_by_role("dialog")).to_have_count(0)
            host.wait_for_timeout(400)
            host.screenshot(path=f"{OUT}/waiting-{game}-{'final' if final else 'regular'}.png")
            host.get_by_test_id("chat-button").click()
            host.get_by_label("اكتب رسالة").fill("لسه بكتب")
            sql(f"update rounds set deadline_at = now() + interval '7 seconds' from rooms m where m.id = rounds.room_id "
                f"and m.code='{code}' and rounds.state='ANSWERING'; update rooms set state_version = state_version + 1 where code='{code}'")
            for pg in (host, guest):
                expect(pg.get_by_text("نتيجة سؤال الحسم" if final else "نتيجة السؤال 1 من").first).to_be_visible(timeout=25_000)
            n = sql(f"select count(*) from submissions s join rounds r on r.id=s.round_id join rooms m on m.id=r.room_id "
                    f"where m.code='{code}' and r.is_final = {str(final).lower()}")
            assert n == "2", f"{where}: {n} answers stored, expected 2 (one was never sent)"
            expect(host.get_by_label("اكتب رسالة")).to_have_value("لسه بكتب")
            host.keyboard.press("Escape")
            guest.get_by_test_id("chat-button").click()
            expect(guest.get_by_text(f"سر {where}")).to_be_visible(timeout=10_000)
            guest.keyboard.press("Escape")
            expect(guest.get_by_role("dialog")).to_have_count(0)
            print("ok -", where, flush=True)

        # One regular round is enough, then the final.
        sql(f"update rooms set question_ids = question_ids[1:1] where code='{code}'")
        play(False)
        host.get_by_role("button", name="شوف الترتيب", exact=True).click()
        host.get_by_role("button", name="سؤال الحسم 🔥").click()
        for stage in ("vote", "stake"):
            for _ in range(40):
                if sql(f"select wager->>'stage' from rooms where code='{code}'") == stage:
                    break
                host.wait_for_timeout(500)
            else:
                raise AssertionError(f"{game}: no {stage} stage")
            sql(f"update rooms set wager = jsonb_set(wager, '{{deadline_at}}', to_jsonb(now())), state_version = state_version + 1 where code='{code}'")
        play(True)

    browser.close()

assert not errors, "\n".join(errors)
print("ALL WAITING PAGE E2E PASSED")
