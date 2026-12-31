/* Keeps the screen files (js/ui.js and js/ui/*.js) wired together. Run from the repo root. Needs two parsers, kept outside the repo:
     mkdir -p /tmp/an && (cd /tmp/an && npm init -y && npm i acorn eslint-scope); export NODE_PATH=/tmp/an/node_modules
   node tools/dev/split_ui.js check                 names used but defined nowhere (run after editing any screen file)
   node tools/dev/split_ui.js link                  rewrites every file's import and export lines to match what the code uses
   node tools/dev/split_ui.js move <part> "<header>" name1 name2 ... [init:<text on a page-wide hook's line>]
                                                    moves those functions out of js/ui.js into js/ui/<part>.js, text unchanged */
const fs=require('fs'),path=require('path'),ac=require('acorn'),es=require('eslint-scope');
const R=path.join(__dirname,'..','..','js')+path.sep,F=R+'ui.js';
const parse=s=>ac.parse(s,{ecmaVersion:2022,sourceType:'module',locations:true,ranges:true});
const mod=ast=>es.analyze(ast,{ecmaVersion:2022,sourceType:'module'}).scopes.find(s=>s.type==='module');
// strip machine-made import/export blocks, analyse, then write them again
const strip=s=>s.replace(/\/\* ---------- shared with the other screen files[\s\S]*?\*\/\n(?:import [^\n]*\n|export [^\n]*\n)+/g,'');
const HEAD='/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */\n';
function load(){const o={'ui.js':strip(fs.readFileSync(F,'utf8'))};for(const f of fs.existsSync(R+'ui')?fs.readdirSync(R+'ui').sort():[])o['ui/'+f]=strip(fs.readFileSync(R+'ui/'+f,'utf8'));return o}
function link(files){ // work out who needs what, and write imports and exports
  const defs={},need={},A={};
  for(const f in files){A[f]=mod(parse(files[f]));for(const v of A[f].variables){if(defs[v.name])throw Error('defined twice: '+v.name+' in '+defs[v.name]+' and '+f);defs[v.name]=f}}
  const exp={};
  for(const f in files){need[f]={};for(const r of A[f].through){const n=r.identifier.name,d=defs[n];if(!d||d===f)continue;
      if(r.isWrite())throw Error(`${f} writes ${n}, owned by ${d}`);
      let s=r.from;while(s&&s.type!=='function'&&s.type!=='module')s=s.upper;if(f!=='ui.js'&&(!s||s.type==='module'))throw Error(`${f} uses ${n} while loading (line ${r.identifier.loc.start.line})`);
      (need[f][d]=need[f][d]||new Set()).add(n);(exp[d]=exp[d]||new Set()).add(n)}}
  const out={};
  for(const f in files){let b=HEAD;const rel=d=>f==='ui.js'?'./'+d:d==='ui.js'?'../ui.js':'./'+d.slice(3);
    for(const d of Object.keys(files))if(need[f][d])b+=`import { ${[...need[f][d]].sort().join(', ')} } from '${rel(d)}';\n`;
    if(exp[f])b+=`export { ${[...exp[f]].sort().join(', ')} };\n`;
    const s=files[f],i=s.indexOf('*/\n')+3;out[f]=b===HEAD?s:s.slice(0,i)+b+s.slice(i)}
  return {out,need,exp};
}
function save(o){fs.mkdirSync(R+'ui',{recursive:true});for(const f in o)fs.writeFileSync(R+f,o[f])}
const KNOWN='MPA MPG document String window localStorage Promise Object fetch Error SIM JSON STORE AUDIO location sessionStorage INTRO CAMCHAT setTimeout Date setInterval V3D Math innerWidth addEventListener Array URL URLSearchParams FILMS clearInterval JUKE FLEET DECKVIEW console clearTimeout REEL Set undefined Boolean Map RegExp Number MutationObserver confirm prompt MPB BATTLE BVIEW HULLRUN PITFIGHT PITVIEW HRVIEW FileReader navigator SpeechSynthesisUtterance speechSynthesis Audio MediaRecorder Blob atob Uint8Array isFinite matchMedia GROOM CARDUI PITCH PTUI POOL POOLUI SLUI RLUI Proxy HD HDUI SYNTHSONG encodeURI LIVEV CSS Event Image innerHeight crypto CompressionStream Response btoa DecompressionStream'.split(' ');   // the browser's own names, and the globals from the other js files
function check(){const f=load(),{out}=link(f),all=new Set(),M={};let bad=0;
  for(const k in f){M[k]=mod(parse(f[k]));M[k].variables.forEach(v=>all.add(v.name));if(fs.readFileSync(R+k,'utf8')!==out[k]){bad++;console.log(k+': import/export lines are out of date (run link)')}}
  for(const k in M)for(const r of M[k].through)if(!all.has(r.identifier.name)&&!KNOWN.includes(r.identifier.name)){bad++;console.log('UNKNOWN NAME',k,r.identifier.name)}
  console.log(bad?bad+' problems':'OK: no missing connections in '+Object.keys(f).length+' screen files');process.exitCode=bad?1:0}
if(process.argv[2]==='check')check();
else if(process.argv[2]==='link'){save(link(load()).out);check()}
else if(process.argv[2]==='move'){process.argv.splice(2,1);

  const [part,header,...names]=process.argv.slice(2);const files=load();const src=files['ui.js'],L=src.split('\n'),ast=parse(src),want=new Set(names.filter(n=>!n.startsWith('init:')));
  const inits=names.filter(n=>n.startsWith('init:')).map(n=>n.slice(5));const take=new Set(),initL=[];
  const nameOf=b=>b.type==='FunctionDeclaration'?[b.id.name]:b.type==='VariableDeclaration'?b.declarations.map(d=>d.id.name):[];
  const got=new Set();
  for(const b of ast.body){const ns=nameOf(b);const isI=!ns.length&&inits.some(p=>L[b.loc.start.line-1].includes(p));
    if(ns.some(n=>want.has(n))||isI){if(!isI&&!ns.every(n=>want.has(n)))throw Error('split declaration '+ns);ns.forEach(n=>got.add(n));for(let l=b.loc.start.line;l<=b.loc.end.line;l++){(isI?initL:[]).includes(l)||0;if(isI){if(!initL.includes(l))initL.push(l)}else take.add(l)}}}
  for(const n of want)if(!got.has(n))throw Error('not found '+n);
  for(const b of ast.body){const ls=[];for(let l=b.loc.start.line;l<=b.loc.end.line;l++)ls.push(l);const t=ls.some(l=>take.has(l)||initL.includes(l));if(t){const ns=nameOf(b);const ok=ns.length?ns.every(n=>want.has(n)):initL.includes(b.loc.start.line);if(!ok)throw Error('shares a line with something staying: line '+b.loc.start.line)}}
  // comments sitting directly above come along
  const comm=[];ac.parse(src,{ecmaVersion:2022,sourceType:'module',locations:true,onComment:comm});const cl=new Set();for(const c of comm)if(!L[c.loc.start.line-1].slice(0,c.loc.start.column).trim()&&!(L[c.loc.end.line-1].slice(c.loc.end.column).trim()))for(let l=c.loc.start.line;l<=c.loc.end.line;l++)cl.add(l);
  for(const l of [...take,...initL])for(let k=l-1;cl.has(k)&&!take.has(k);k--)take.add(k);
  const I='init'+part[0].toUpperCase()+part.slice(1);
  let body=[...take].sort((a,b)=>a-b).map(l=>L[l-1]).join('\n')+'\n';
  if(initL.length)body+=`function ${I}() {   // page-wide hooks, set up once by ui.js at the same moment as before\n${initL.sort((a,b)=>a-b).map(l=>'  '+L[l-1]).join('\n')}\n}\n`;
  const first=initL[0];files['ui.js']=L.flatMap((x,i)=>i+1===first?[I+'();']:take.has(i+1)||initL.includes(i+1)?[]:[x]).join('\n');
  if(files['ui/'+part+'.js'])throw Error('exists');files['ui/'+part+'.js']=`/* SPACED: Manifest — ${header} */\n${body}`;
  const r=link(files);save(r.out);const me='ui/'+part+'.js';console.log(me,Buffer.byteLength(r.out[me])/1000|0,'KB; borrows',Object.values(r.need[me]).reduce((a,s)=>a+s.size,0),'; lends',(r.exp[me]||new Set()).size,'; ui.js now',Buffer.byteLength(r.out['ui.js'])/1000|0,'KB');
}
else console.log('check, link or move: see the top of this file');
