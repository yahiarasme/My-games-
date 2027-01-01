"""Offline RPC fixtures for the built UI. Run npm run build first.
Does not contact Supabase. The SQL contract is tested separately."""
import csv, json, os, time
from pathlib import Path
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright

url = 'http://localhost:4181'
out = Path(os.getenv('WHO_SHOTS', '/tmp/who-preview'))
out.mkdir(exist_ok=True,parents=True)
def now(dt=0):
    return datetime.fromtimestamp(time.time()+dt, timezone.utc).isoformat()
bank = list(csv.DictReader(open('supabase/seed/who_am_i.csv',encoding='utf-8-sig')))
games = [dict(id=str(i),name=name,author='قِشطة',description=desc,cover=None,game_type=g,
              plays=0,questions=len(bank) if i==0 else 25,updated_at=now(),is_testing=False,is_enabled=True)
         for i,(name,g,desc) in enumerate([
        ('أنا مين؟','who_am_i','شخصيات إسلامية · اعرف الشخصية من أقل عدد تلميحات. كل تلميح بيقلّل قيمة السؤال نقطة، وفي الآخر سؤال حسم بـ٥ نقاط.'),
        ('المتكرر غلط','unique_answer','جاوب صح واختار إجابة محدش غيرك يفكّر فيها.'),
        ('الأقرب صح','closest','خمّن الرقم وأقرب إجابة تكسب.'),
        ('طلّع المشترك','common','اكتشف إيه اللي بيربط الكلمات ببعض.'),
        ('امشي مع الأغلبية','majority','خمن اختيار أغلب الشلة.')])]
players=[dict(id=str(i),display_name=x,role='player' if i else 'host',score=0,
              avatar=['eggplant','cat','tea','falafel'][i]) for i,x in enumerate(['يحيى','سارة','عمر','مريم'])]
room=dict(id='demo',code='ESHTA5',game_type='who_am_i',phase='LOBBY',state_version=0,session_number=1,host_player_id='0',
          settings=dict(library_id='0',library_name='أنا مين؟',library_count=23,rounds=5,answer_seconds=45,early_lock=True,submit_grace_ms=1000))
snap=dict(me=dict(player_id='0',is_host=True,role='host'),room=room,players=players,round=None,wager=None)
hints=[]
def ask(i):
    global hints, key
    final=i==6
    obj=bank[[0,1,2,3,4,14][i-1]]
    opt=obj['options'].split('|')
    hints=[opt[3]] if final else [obj['question'],opt[3],opt[8]]
    key=obj['accepted_answers']
    snap.update(wager=None,round=dict(id='who-'+str(i),game_type='who_am_i',round_number=i,total_rounds=5,
        is_final=final,my_final_stake=5 if final else None,next_is_final=i==5,state='ANSWERING',question=dict(prompt=opt[0],difficulty='medium',clues=hints[:1]),
        started_at=now(),deadline_at=now(30 if final else 45),eligible_count=4,submitted_count=2,i_am_eligible=True,
        my_used_picks=[],my_submission=None,incidents=[],showing_scores=False))
    room['phase']='ANSWERING'
def rpc(fn,d):
    r=snap['round']
    if fn=='get_player_profile': return dict(id='guest',display_name='يحيى',avatar='eggplant')
    if fn=='list_library': return dict(rows=games,total=len(games))
    if fn=='library_cover': return games[0]
    if fn=='host_profile_game':
        assert d['p_game_id']=='0'
        return dict(room_id='demo',code=room['code'],player_id='0')
    if fn=='get_room_snapshot':
        room['state_version']+=1
        snap['server_now']=now()
        return snap
    if fn=='get_room_chat': return dict(open=True,muted=False,muted_players=[],messages=[],version=0,enabled=True)
    if fn=='start_game': ask(1)
    if fn=='reveal_clue':
        assert not r['is_final'] and d['p_expected']==len(r['question']['clues'])
        r['question']['clues']=hints[:d['p_expected']+1]
    if fn=='submit_answer':
        assert d['p_point_pick'] is None
        a=d['p_answer']
        f=r['is_final']
        n=len(r['question']['clues'])
        results=[]
        for j,p in enumerate(players):
            v=[a,key,'يوسف' if key!='يوسف' else 'موسى',key][j]
            correct=v==key
            count=[n,2,1,3][j]
            stake=[5,0,5,5][j]
            pts=(stake if correct else -stake) if f else (4-count if correct else 0)
            p['score']+=pts
            results.append(dict(player_id=p['id'],answer=v,normalized=v,points=pts,point_pick=None,
                                clues_used=None if f else count,stake=stake if f else None,status='accepted' if correct else 'rejected',reactions=[]))
        r['question']['clues']=hints
        room['phase']='REVEAL'
        receipt=dict(status='confirmed',receipt_id='test',point_pick=None,accepted_at=now(),answer=a,idempotency_key=d['p_idempotency_key'])
        r.update(my_submission=receipt,submitted_count=4,state='REVEAL',reveal=dict(accepted_answers=[key],results=results,numeric_target=None))
        return receipt
    if fn=='set_scoreboard': r['showing_scores']=d['p_visible']
    if fn=='next_round':
        if r['is_final']:room['phase']='FINISHED'
        elif r['round_number']<5:ask(r['round_number']+1)
        else:
            room['phase']='WAGER'
            snap['wager']=dict(stage='vote',available=['easy','medium','hard'],categories=dict(easy='صحابي',medium='نبي',hard='صحابية'),
                deadline_at=now(10),difficulty=None,eligible_count=4,done_count=2,i_am_eligible=True,my_vote=None,my_stake=None)
    if fn=='vote_final_difficulty':
        assert d['p_difficulty']=='medium'
        snap['wager'].update(stage='stake',deadline_at=now(15),difficulty='medium',my_vote='medium',eligible_ids=['0','1','2','3'],locked_ids=['1','2'])
    if fn=='set_final_stake':
        assert d['p_stake']==5
        ask(6)
    if fn=='can_use_test_bots':return False
    return None

def intercept(route):
    req=route.request
    if req.url.startswith(url+'/'):
        path=Path('dist')/req.url.split('?')[0][len(url)+1:]
        return route.fulfill(path=path if path.is_file() else Path('dist/index.html'))
    if '/rest/v1/rpc/' not in req.url: return route.abort()
    data=rpc(req.url.split('/')[-1],req.post_data_json or {}) if req.method=='POST' else None
    route.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'})
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--no-sandbox'])
    page=browser.new_page(viewport=dict(width=int(os.getenv('WIDTH','390')),height=int(os.getenv('HEIGHT','844'))),
        is_mobile=True,has_touch=True,device_scale_factor=int(os.getenv('SCALE','1')),service_workers='block')
    page.route('**/*',intercept)
    page.route_web_socket('**/*',lambda ws: None)
    page.add_init_script("""localStorage.setItem('qeshta-auth',JSON.stringify({access_token:'preview',refresh_token:'demo',expires_at:Math.floor(Date.now()/1000)+10000,token_type:'bearer',user:{id:'guest',is_anonymous:true}}))""")
    page.set_default_timeout(3600)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(url)
    def shot(name):
        page.wait_for_timeout(600)
        page.screenshot(path=out/(name+'.png'))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    def tap(name):
        page.get_by_text(name,exact=True).first.tap()
    try:
        shot('00-home')
        page.get_by_text('لمّ الشلة').first.tap()
        page.wait_for_selector('.game-choice')
        assert not page.get_by_text('للأدمن بس').count()
        shot('01-library')
        page.get_by_role('button',name='أنا مين؟').tap()
        shot('02-setup')
        tap('يلا بينا')
        shot('03-lobby')
        tap('يلا نبدأ')
        for i in range(1,7):
            page.locator('#answer').wait_for()
            if i==1:
                assert page.get_by_label('إجابتك',exact=True).count()==1
                assert page.get_by_role('button',name='ابعت').is_disabled()
                assert not page.get_by_text('التلميح التالت').count()
                shot('04-first')
                page.fill('#answer','أسماء')
                assert page.get_by_role('button',name='ابعت').is_enabled()
                original=page.viewport_size
                page.set_viewport_size(dict(width=360,height=390))
                def check_keyboard():
                    field=page.locator('#answer').bounding_box()
                    assert field['y']+field['height']<=390 and field['width']>=145, field
                    assert page.locator('.who-hints').bounding_box()['height']>60
                check_keyboard()
                for j in [2,3]:
                    page.get_by_role('button',name='اكشف التلميح').tap()
                    shot('0'+str(j+3)+'-clue')
                    assert page.input_value('#answer')=='أسماء'
                    check_keyboard()
                page.set_viewport_size(original)
                assert not page.locator('.who-next').count()
            if i==6:
                assert page.get_by_text('مخاطرة · ±٥').count() == 1
                assert page.get_by_text('تلميح واحد بس').count() == 1
                shot('13-final')
                assert not page.locator('.who-next').count()
            page.fill('#answer',key)
            if i==1:shot('07-typed')
            page.locator('#answer').press('Enter')
            page.get_by_text('شوف الترتيب').wait_for()
            if i in [1,6]:shot('08-results' if i==1 else '14-results')
            tap('شوف الترتيب')
            if i in [1,6]:
                page.wait_for_timeout(1350)
                shot('09-rank' if i==1 else '15-rank')
            if i==5:
                tap('سؤال الحسم 🔥')
                shot('11-vote')
                tap('نبي')
                shot('12-stake')
                page.get_by_role('button',name='أخاطر').tap()
            elif i==6:
                tap('مين كسب؟')
                page.wait_for_timeout(1200)
                shot('16-podium')
            else:tap('عاللي بعده')
        assert not errors,errors
        print('passed')
    except Exception:
        print(errors,page.locator('body').inner_text()[:420])
        page.screenshot(path=out/'error.png')
        raise
