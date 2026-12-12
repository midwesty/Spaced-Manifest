const fs=require('fs');const src=fs.readFileSync(__dirname+'/sim_test.js','utf8').split('\n').slice(0,14).join('\n');eval('var EVENTS_ON=false;'+src);
const A=freshSim(); A.newGame(11); A.createCaptain({name:{first:'a',last:'b'}}); let calls=0;
for(let d=0;d<60;d++){ A.advance(A.DAY); calls+= (A.S.distress||[]).length; for(const x of (A.S.distress||[]).slice()){ const o=A.distressOdds(x.id); if(d%2){ const r=A.answerDistress(x.id); console.log('day',d,'odds',o.odds.toFixed(2),o.parts.map(p=>p.join(':')).join(','),r.text);} } }
console.log('wrecks',A.S.wrecks.length, 'rescued', A.S.rescued.length);
const w=A.S.wrecks.find(w=>w.sys===A.S.map.here); if(w){console.log(JSON.stringify(A.rescueWreck(w.id))); console.log(A.decideRescued(A.S.rescued[0].id,'join'));}
