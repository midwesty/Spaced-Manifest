import base64
pg.set_viewport_size({'width':1600,'height':900}); pg.wait_for_timeout(500)
for f in ('kit.js','main.js','rooms.js'):
    if os.path.exists('/tmp/w/cas/'+f): pg.add_script_tag(path='/tmp/w/cas/'+f)
pg.evaluate("Promise.all(['400 60px Michroma','700 60px BarlowS','500 30px Barlow'].map(f=>document.fonts.load(f)))")
for r in os.environ.get('R','main').split(','):
    import time; t=time.time()
    try: q=pg.evaluate("r=>{ROOM[r]();return CAS.shot()}",r)
    except Exception as e: print('X',r,str(e)[:900]); continue
    open(f'/tmp/w/cas/{r}.jpg','wb').write(base64.b64decode(q['u'].split(',')[1])); json.dump(q['P'],open(f'/tmp/w/cas/{r}.json','w')); print('ok',r,round(time.time()-t))
