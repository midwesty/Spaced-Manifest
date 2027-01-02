import base64
C='/tmp/w/cas/'; I=lambda k:'data:image/jpeg;base64,'+base64.b64encode(open(C+k+'.jpg','rb').read()).decode(); J=lambda k:json.load(open(C+k+'.json'))
pg.set_viewport_size({'width':1600,'height':900}); pg.wait_for_timeout(300)
pg.evaluate("Promise.all(['400 60px Michroma','700 60px \"Barlow Semi Condensed\"','500 30px Barlow','700 30px Barlow'].map(f=>document.fonts.load(f)))")
CSS="<style>#mk *{box-sizing:border-box}#mk{font-family:Barlow;color:#f6efe0}#mk .a{position:absolute}#mk b{font-family:'Barlow Semi Condensed';font-weight:700}#mk .t{background:#0b0e14ec;border-left:4px solid var(--c);padding:7px 14px 8px;font-size:21px;line-height:1.25;border-radius:3px;white-space:nowrap}#mk .t b{display:block;font-size:24px}#mk .b{display:inline-flex;align-items:center;background:#141a24ee;border:1px solid #ffffff2c;border-radius:6px;padding:9px 15px;font:700 22px 'Barlow Semi Condensed';margin-left:7px}#mk .k{background:#f4e6c6;color:#14161a;border-radius:6px;padding:15px 26px;font:700 27px 'Barlow Semi Condensed'}</style>"
def show(name,html):
    pg.evaluate("async h=>{document.querySelector('#mk')?.remove();const d=document.createElement('div');d.id='mk';d.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#0a0c12;overflow:hidden';d.innerHTML=h;document.body.appendChild(d);await Promise.all([...d.querySelectorAll('img')].map(i=>i.decode()))}",CSS+html); pg.screenshot(path=C+'out_'+name+'.png'); print('ok',name)
im=lambda k:f'<img src="{I(k)}" style="width:1600px;height:900px;display:block">'
tag=lambda x,y,a,b,c,tr='-50%,-100%':f'<div class="a t" style="left:{x:.0f}px;top:{y:.0f}px;transform:translate({tr});--c:{c}"><b>{a}</b>{b}</div>'
show('hud',im('bowling')+'''<div class="a" style="left:0;right:0;top:0;height:90px;background:linear-gradient(180deg,#05070ce6,transparent)"></div><div class="a" style="left:20px;top:17px;font-size:25px"><b>House Rules</b> · Bowling · downstairs</div><div class="a" style="right:14px;top:10px"><span class="b">₵1,240</span><span class="b">◆ Curiosities 14 / 40</span><span class="b">Chat</span><span class="b">Emotes</span><span class="b">Go to</span><span class="b">Menu</span><span class="b">✕ Leave</span></div>
<div class="a" style="left:20px;top:84px;width:330px;background:#0b0e14ec;border:1px solid #ffffff2c;border-top:4px solid #ffe05a;border-radius:6px;padding:12px 16px;font-size:22px;line-height:1.5"><b style="font-size:25px">Your games</b><div style="color:#ffe05a;font-weight:700">● Lane 1: you’re up</div><div>○ Darts: 2 turns to go</div><div style="display:flex;gap:8px;margin-top:8px"><span class="b" style="margin:0;padding:6px 12px">Skip me</span><span class="b" style="margin:0;padding:6px 12px">Throw for me</span></div></div>
<div class="a k" style="left:50%;top:800px;transform:translateX(-50%)">E · Take your throw</div>''')
if 0: pass
q={r[2]:r for r in J('bathroom')}
P=lambda k:(q[k][0],q[k][1])
show('curiosities',im('bathroom')+'<div class="a" style="left:0;right:0;top:0;height:150px;background:linear-gradient(180deg,#05070cee,transparent)"></div><div class="a" style="left:28px;top:18px;font:400 30px Michroma">Little things to find</div><div class="a" style="left:28px;top:66px;font-size:23px">One bathroom, and nearly everything in it does something</div>'
 +tag(P('graf')[0]-35,258,'Graffiti','Read it, or add your own','#ffe05a')+tag(P('stall')[0]+40,715-470+55,'Always taken','Knock. He answers.','#ff8a9a','-10%,-100%') +tag(P('dry')[0]-10,P('dry')[1]-175,'Hand dryer','Loud. Pointless. Yours.','#8ae8ff')+tag(P('chip')[0]+30,P('chip')[1]+8,'Somebody dropped a chip','₵1. Finders keepers.','#7dffb0','-50%,10%')+tag(P('mach')[0]-15,P('mach')[1]-40,'Unplugged, and humming','There’s light behind it','#ff5a6a','-62%,-100%')+tag(770,545,'Flush it','Just because','#ffffff','-50%,0'))
q={r[2]:r for r in J('vip')}; x,y=q['roller'][:2]
show('vip',im('vip')+f'<div class="a" style="left:{x:.0f}px;top:{y-28:.0f}px;transform:translate(-50%,-100%);background:#1a1206f0;border:2px solid #ffcf5a;border-radius:6px;padding:7px 16px;font:700 24px \'Barlow Semi Condensed\';color:#ffdf8a;white-space:nowrap">★ Varrick Ashfall · Ashfall Company</div>')
# the plan
R=lambda x,y,w,h,c,a,b='',s=23:f'<div class="a" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:{c}2e;border:3px solid {c};border-radius:5px;padding:9px 12px;line-height:1.2"><b style="font-size:{s}px;color:#fff">{a}</b><div style="font-size:19px;color:#e6dfd0;margin-top:3px">{b}</div></div>'
D=lambda x,y,w,h:f'<div class="a" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:#f4e6c6"></div>'
show('plan','<div class="a" style="left:36px;top:24px;font:400 30px Michroma">How it fits together</div><div class="a" style="left:36px;top:70px;font-size:23px">One live place, no loading. Cream gaps are open doorways. Dashed is open air, looking down.</div>'
 '<div class="a" style="left:36px;top:120px;font:700 27px \'Barlow Semi Condensed\';color:#ffb04a">DOWNSTAIRS</div><div class="a" style="left:1040px;top:120px;font:700 27px \'Barlow Semi Condensed\';color:#ffcf7a">UPSTAIRS</div>'
 +R(330,160,370,500,'#b06ad8','Main floor','Tables, slots, Derby, Big Wheel, cashier')
 +R(36,160,270,190,'#ff5a8a','Lounge','Stage, dance floor, and Last Call, the big loud bar')
 +R(36,374,270,160,'#3affa0','Sports room','Screens, armchairs, payouts')
 +R(36,558,270,166,'#ffd03a','Rec room','Pool, darts, a couch')
 +R(724,160,270,130,'#3ae0e8','Arcade','Cabinets and prizes')
 +R(724,314,270,220,'#6a8aff','Bowling','Four lanes, shoes, booths')
 +R(724,558,128,166,'#4f9a8c','Bathroom','',21)
 +R(876,558,118,166,'#ff3a4a','?','Nobody’s told you',26)
 +'<div class="a" style="left:425px;top:285px;width:180px;height:180px;border-radius:50%;background:#ff8a3a44;border:4px solid #ff8a3a;display:flex;align-items:center;justify-content:center;font:700 25px \'Barlow Semi Condensed\'">OVERLOAD</div>'
 +'<div class="a b" style="left:345px;top:500px;margin:0">Stairs</div><div class="a b" style="left:620px;top:500px;margin:0">Lift</div>'
 +D(304,235,28,62)+D(304,425,28,62)+D(304,586,28,50)+D(698,200,28,62)+D(698,400,28,62)+D(698,586,28,50)+D(470,657,90,10)
 +'<div class="a" style="left:851px;top:612px;width:26px;height:46px;border:3px dashed #ff3a4a"></div><div class="a" style="left:390px;top:676px;font-size:21px;width:250px;text-align:center">▲ Way in from the ship</div>'
 +R(1040,160,520,564,'#ffcf7a','VIP balcony','Runs right round the hole')
 +'<div class="a" style="left:1150px;top:262px;width:300px;height:330px;background:#07080d;border:3px dashed #ffcf7a;border-radius:5px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:21px;line-height:1.3">Looking down on<br>the live main floor</div>'
 +'<div class="a b" style="left:1060px;top:510px;margin:0">Stairs</div><div class="a b" style="left:1482px;top:510px;margin:0">Lift</div>'
 +'<div class="a t" style="left:1062px;top:622px;--c:#7ac8ff"><b>High-limit tables</b>₵1,000 and up</div><div class="a t" style="left:1318px;top:622px;--c:#ffcf7a"><b>The Perch</b>Small, quiet, pricey bar</div>'
 +'<div class="a" style="left:36px;right:36px;top:784px;display:flex;gap:16px">'+''.join(f'<div style="flex:1;background:#141a24;border-top:4px solid {c};border-radius:5px;padding:12px 16px;font-size:21px;line-height:1.3"><b style="font-size:24px">{a}</b><br>{b}</div>' for a,b,c in [('Last Call','Loud, cheap, right by the band','#ff5a8a'),('The Perch','Best view in the place','#ffcf7a'),('The cooler','No menu. No labels. Don’t ask.','#ff3a4a')])+'</div>')
