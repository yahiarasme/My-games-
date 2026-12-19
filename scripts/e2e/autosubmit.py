"""Typed but not sent: at the deadline the app sends the draft for the player with the lowest
unused value, whatever value was selected. Empty or invalid drafts send nothing.
Run after scripts/e2e/reset-db.sh with the stand-in and Vite running.
"""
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


def shorten(code, round_number, seconds):
    # The new deadline only reaches phones through a snapshot, so move state_version too.
    sql(f"update rounds set deadline_at = now() + interval '{seconds} seconds' from rooms m "
        f"where m.id = rounds.room_id and m.code='{code}' and round_number={round_number}; "
        f"update rooms set state_version = state_version + 1 where code='{code}'")


def subs(code, round_number):
    return sql(f"select coalesce(string_agg(p.display_name || '=' || s.raw_answer || '@' || s.point_pick, ',' order by p.display_name), '') "
               f"from submissions s join rounds r on r.id = s.round_id join rooms m on m.id = r.room_id "
               f"join players p on p.id = s.player_id where m.code='{code}' and r.round_number={round_number}")


errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

    def phone(name):
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ar",
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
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
    expect(host.get_by_text("(2/20)")).to_be_visible(timeout=10_000)
    host.get_by_role("button", name=re.compile("يلا نبدأ")).click()
    for pg in (host, guest):
        expect(pg.get_by_text("السؤال 1 من 3")).to_be_visible(timeout=15_000)

    # Round 1: the guest picks 3 and types, never sends. The host types nothing.
    guest.get_by_role("button", name="قيمة 3", exact=True).click()
    guest.locator("#answer").fill("1950")
    shorten(code, 1, 6)
    for pg in (host, guest):
        expect(pg.get_by_text("نتيجة السؤال 1 من 3")).to_be_visible(timeout=20_000)
    got = subs(code, 1)
    assert got == "سارة=1950@1", got
    ok("typed draft sent at the deadline with the lowest value (1), not the selected 3; empty draft sends nothing")
    expect(host.locator("li").filter(has_text="هند").get_by_text("مجاوبش")).to_be_visible()
    host.screenshot(path=f"{OUT}/auto-01-reveal.png")

    # Round 2: an invalid number is not sent.
    host.get_by_role("button", name="شوف الترتيب", exact=True).click()
    host.get_by_role("button", name="عاللي بعده").click()
    for pg in (host, guest):
        expect(pg.get_by_text("السؤال 2 من 3")).to_be_visible(timeout=15_000)
    guest.locator("#answer").fill("مش رقم")
    host.locator("#answer").fill("42")
    shorten(code, 2, 6)
    expect(guest.get_by_text("الوقت خلص، فبعتنا اللي كتبته")).to_have_count(0)
    for pg in (host, guest):
        expect(pg.get_by_text("نتيجة السؤال 2 من 3")).to_be_visible(timeout=20_000)
    got = subs(code, 2)
    # Round 1's timeout already spent the host's 1, so the lowest left is 2.
    assert got == "هند=42@2", got
    ok("invalid draft is not sent; the host's typed draft is, with the lowest value left (2)")
    browser.close()

assert not errors, "\n".join(errors)
print("ALL AUTO-SUBMIT E2E PASSED")
