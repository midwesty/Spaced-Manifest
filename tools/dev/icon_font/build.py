"""Builds assets/fonts/manifest-icons.woff2 and prints the character range for css/look.css.
Needs: pip install fonttools brotli, and npm i @tabler/icons-webfont (MIT) somewhere.
Run: python3 tools/dev/icon_font/build.py <folder with node_modules>
map.txt: one emoji and a Tabler icon name a line (a:b tries a, then b; :f for the filled one)."""
import json,os,re,sys
from fontTools.ttLib import TTFont
from fontTools import subset
H=os.path.dirname(os.path.abspath(__file__)); P=sys.argv[1]+'/node_modules/@tabler/icons-webfont/dist/fonts/'
css={}
def names(cssf): 
    t=open(P+'../'+cssf).read(); return {m.group(1):int(m.group(2),16) for m in re.finditer(r'\.ti-([a-z0-9-]+):before\s*{\s*content:\s*"\\([0-9a-f]+)"',t)}
N=names('tabler-icons.css'); print(len(N))
miss=[];M={}
for l in open(os.path.join(H,'map.txt')):
    if not l.strip(): continue
    e,v=l.split(); fill=v.endswith(':f'); v=v[:-2] if fill else v
    got=None
    for n in v.split(':'):
        for k in ([n+'-filled',n] if fill else [n]):
            if k in N: got=k; break
        if got: break
    if not got: miss.append((e,v))
    else: M[ord(e[0])]=got
print('missing',miss)
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
import glob
F=[TTFont(f) for f in glob.glob(P+'tabler-icons.*.woff2')+glob.glob(P+'tabler-icons.woff2')]
def find(cp):
    for f in F:
        c=f.getBestCmap()
        if cp in c: return f,c[cp]
f0,g0=find(N['square']); gs=f0.getGlyphSet(); from fontTools.pens.boundsPen import BoundsPen
b=BoundsPen(gs); gs[g0].draw(b); print('upm',f0['head'].unitsPerEm,'square',b.bounds,'adv',gs[g0].width,'glyf' in f0)
upm=f0['head'].unitsPerEm; cx=(b.bounds[0]+b.bounds[2])/2; cy=(b.bounds[1]+b.bounds[3])/2; em=(b.bounds[2]-b.bounds[0])/20*24   # the drawn square is 3 to 21 plus its line
E=1000; Z=1160; s=Z/em; glyphs={'.notdef':TTGlyphPen(None).glyph(),'space':TTGlyphPen(None).glyph()}; adv={'.notdef':(E,0),'space':(300,0)}; cm={32:'space'}; done={}
for cp,name in M.items():
    key=name+('_r' if cp==0x25C0 else '')
    if key not in done:
        f,g=find(N[name]); gs=f.getGlyphSet(); pen=TTGlyphPen(None); fx=-1 if key.endswith('_r') else 1
        rec=DecomposingRecordingPen(gs); gs[g].draw(rec); rec.replay(TransformPen(pen,(s*fx,0,0,s,E*1.2/2-cx*s*fx,350-cy*s))); gn='i'+str(len(done)); glyphs[gn]=pen.glyph(); adv[gn]=(1200,0); done[key]=gn
    cm[cp]=done[key]
cm[0xFE0F]='vs'; glyphs['vs']=TTGlyphPen(None).glyph(); adv['vs']=(0,0)
fb=FontBuilder(E,isTTF=True); order=list(glyphs); fb.setupGlyphOrder(order); fb.setupCharacterMap(cm); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics({g:(adv[g][0],glyphs[g].xMin if hasattr(glyphs[g],'xMin') else 0) for g in order}); fb.setupHorizontalHeader(ascent=950,descent=-250); fb.setupNameTable({'familyName':'Manifest Icons','styleName':'Regular'}); fb.setupOS2(sTypoAscender=950,sTypoDescender=-250,usWinAscent=1000,usWinDescent=260); fb.setupPost()
fb.font.flavor='woff2'; out=os.path.join(H,'../../../assets/fonts/manifest-icons.woff2'); fb.save(out); print(len(done),'icons',len(cm),'chars',os.path.getsize(out),'bytes')
cps=sorted(c for c in cm if c!=32); r=[]; 
for c in cps:
    if r and c==r[-1][1]+1: r[-1][1]=c
    else: r.append([c,c])
print(','.join('U+%X'%a if a==b_ else 'U+%X-%X'%(a,b_) for a,b_ in r))
