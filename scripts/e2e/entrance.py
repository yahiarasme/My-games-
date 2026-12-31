"""Run with the local stand-in and a fresh disposable database, VITE_FAKKA=on."""
import os
import re
import subprocess
from playwright.sync_api import sync_playwright, expect

base = "http://127.0.0.1:5173"
def sql(q):
    return subprocess.check_output(["psql", "-d", os.getenv('E2E_DB','qeshta_e2e'), "-tAc", q], text=True).strip()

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
    b.wait_for_selector(".ride-preview .tuk-world")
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
    def equip(name):
        owner=sql(f"select id from public.player_profiles where display_name='{name}'")
        sql(f"select app_private.post_ledger_entry('{owner}', 'ad', 'ride-{owner}', 500); "
            f"set role authenticated; set request.jwt.claim.sub='{owner}'; "
            "select public.purchase_item('entrance-tuktuk',1,gen_random_uuid()); "
            "select public.equip_item('entrance','entrance-tuktuk')")
    equip("هند")
    c=phone("علي","قطة",360)
    equip("علي")
    a.get_by_role('button',name="لمّ الشلة").click()
    a.get_by_role('button',name="المتكرر غلط").first.click()
    a.get_by_role('button',name="يلا بينا").click()
    a.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    a.locator('[aria-label="دخلة التوكتوك"]').wait_for()
    expect(a.locator('.ride-lobby')).to_have_count(0)
    b.goto(a.url)
    c.goto(a.url)
    for page in [b,c]:
        page.get_by_role("button",name="ادخل الأوضة").click()
    b.wait_for_selector('.ride-lobby .tuk-world')
    a.wait_for_selector('.ride-lobby .tuk-world')
    assert not b.evaluate("window.played.length")
    expect(a.locator('.ride-lobby .fit-text')).to_have_text('يحيى')
    expect(a.locator('.ride-lobby .fit-text')).to_have_text('علي',timeout=9000)
    expect(a.locator('.ride-lobby')).to_have_count(0,timeout=8500)
    expect(a.locator('[aria-label="دخلة التوكتوك"]')).to_have_count(3)
    print('sequential guests OK')
    b.reload()
    b.get_by_role('button',name='بروفايل علي').click()
    expect(b.locator('.ride-lobby')).to_have_count(0)
    b.get_by_role('button',name='شوف الدخلة').click()
    expect(b.locator('.ride-preview .fit-text')).to_have_text('علي')
    b.get_by_role('button',name='وقّف الدخلة').click()
    expect(a.locator('.ride-lobby')).to_have_count(0)
    b.get_by_role('button',name='اقفل',exact=True).click()
    print('local replay OK')
    a.get_by_role('button',name="يلا نبدأ").click()
    for page in [a,b,c]:
        expect(page.locator('.ride-lobby .fit-text')).to_have_text('هند',timeout=5500)
    assert sql("select phase from public.rooms limit 1")=='LOBBY'
    assert not b.evaluate("window.played.length")
    for page in [a,b,c]:
        expect(page.locator('#answer')).to_be_visible(timeout=15000)
        expect(page.locator('.ride-lobby')).to_have_count(0)
    assert not errors,errors
    print("host opening before round, mute and start OK")

    # Without a host intro, Start during a guest ride still preserves its full duration.
    d=phone("نور","قطة",390)
    d.get_by_role('button',name="لمّ الشلة").click()
    d.get_by_role('button',name="المتكرر غلط").first.click()
    d.get_by_role('button',name="يلا بينا").click()
    d.wait_for_url(re.compile(r"/r/[A-Z0-9]{6}$"))
    d.get_by_role("button",name="نجرّب لوحدنا؟").wait_for()
    b.goto(d.url)
    b.get_by_role("button",name="ادخل الأوضة").click()
    d.wait_for_selector('.ride-lobby .tuk-world')
    d.get_by_role('button',name="يلا نبدأ").click()
    d.get_by_text("هنبدأ بعد الدخلات").wait_for(timeout=3000)
    expect(d.locator('.ride-lobby .fit-text')).to_have_text('يحيى')
    expect(d.locator('#answer')).to_be_visible(timeout=15000)
    assert not errors,errors
    print('start during guest ride OK')
