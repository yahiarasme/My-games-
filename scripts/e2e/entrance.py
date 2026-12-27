"""Run with the local stand-in and a fresh disposable database, VITE_FAKKA=on."""
import os
import re
import subprocess
from playwright.sync_api import sync_playwright, expect

base = "http://127.0.0.1:5173"
def sql(q):
    return subprocess.check_output(["psql", "-d", os.getenv('E2E_DB','lamma_e2e'), "-tAc", q], text=True).strip()

sql('update app_private.shop_rollout set enabled = true')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
    errors = []
    def phone(name, avatar, width):
        page = browser.new_page(viewport={"width":width,"height":844}, has_touch=True, is_mobile=True)
        page.set_default_timeout(20000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("window.played=[];window.Audio=class extends Audio {constructor(s){super(s);this.onplaying=()=>window.played.push(s)}}")
        page.goto(base)
        page.get_by_placeholder("مثلًا: يحيى").fill(name)
        page.get_by_role("button",name="الصورة "+avatar).click()
        page.get_by_role("button",name="يلا نلعب").click()
        page.get_by_role("button",name="لمّ الشلة").wait_for()
        return page
    a=phone("هند","شاي صعيدي",390)
    b=phone("يحيى","قطة",320)
    uid=sql("select id from public.player_profiles where display_name='يحيى'")
    sql(f"select app_private.post_ledger_entry('{uid}', 'ad', 'ride-test', 500)")
    b.goto(base+'/shop')
    b.get_by_role('tab', name='الدخلات').click()
    b.get_by_role('button',name=re.compile('وسّع يا عم')).click()
    b.get_by_text("جرّب الدخلة بالصوت").click()
    b.wait_for_selector(".ride-preview #movie")
    b.wait_for_function("window.played.length>0")
    assert b.evaluate("window.played.some(s=>s.endsWith('entrance-tuktuk.mp3'))")
    b.get_by_text("وقّف المعاينة").click()
    b.get_by_role('button',name="اشتريه بـ ٥٠٠ فكّة").click()
    b.get_by_text("شغّل الدخلة").click()
    b.get_by_text("دخلة التوكتوك شغّالة!").wait_for()
    assert sql(f"select balance from wallets where profile_id='{uid}'")=='0'
    b.goto(base+'/shop/inventory')
    b.get_by_text('وقّفها',exact=True).click()
    b.get_by_text('شغّلها',exact=True).click()
    b.get_by_text('وقّفها',exact=True).wait_for()
    print('shop and inventory OK')
    a.get_by_role('button',name="لمّ الشلة").click()
    a.get_by_role('button',name="المتكرر غلط").first.click()
    a.get_by_role('button',name="يلا بينا").click()
    a.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    b.goto(a.url)
    b.get_by_role("button",name="ادخل الأوضة").click()
    b.wait_for_selector('.ride-lobby #movie')
    a.wait_for_selector('.ride-lobby #movie')
    assert not b.evaluate("window.played.length")
    a.get_by_role('button',name="يلا نبدأ").click()
    expect(a.locator('#answer')).to_be_visible(timeout=15000)
    expect(a.locator('.ride-lobby')).to_have_count(0)
    assert not errors,errors
    print("guest and host saw entrance, muted guest silent, game start OK")
