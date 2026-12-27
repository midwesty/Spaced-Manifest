/* SPACED: Manifest — Fleet Hub client (v0.66).
   Talks to a friend group's Google Apps Script hub (hub/Code.gs). This file only moves
   messages; every change to a save goes through SIM.fleet* functions, which check first.
   "mock:" as the hub link runs the real hub script in memory, for tests and solo trying. */
(function (root) {
'use strict';

/* ---------- an in-memory stand-in for Google Sheets, so the real hub script runs anywhere ---------- */
function makeShim(password) {
  const sheets = {}, order = [];
  const mkSheet = name => {
    const data = [];
    const sh = {
      getName: () => name,
      getLastRow: () => data.length,
      appendRow: vals => { data.push(vals.map(store)); },
      setFrozenRows: () => {},
      deleteRows: (start, n) => { data.splice(start - 1, n); },
      getDataRange: () => ({ getValues: () => data.map(r => r.slice()) }),
      getRange: (r, c, nr, nc) => ({ setValues: vv => { for (let i = 0; i < nr; i++) { while (data.length < r + i) data.push([]); for (let j = 0; j < nc; j++) data[r - 1 + i][c - 1 + j] = store(vv[i][j]); } } })
    };
    return sh;
  };
  const store = v => typeof v === 'string' && v[0] === "'" ? v.slice(1) : v;   // Sheets hides the leading apostrophe
  const ss = {
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => { sheets[n] = mkSheet(n); order.push(n); return sheets[n]; },
    getSheets: () => order.map(n => sheets[n]),
    deleteSheet: sh => { const n = sh.getName(); delete sheets[n]; order.splice(order.indexOf(n), 1); }
  };
  ss.insertSheet('Sheet1');
  const props = { FLEET_PASSWORD: password };
  const files = {}, folders = {}; let fid = 0;   // v0.201: an in-memory Drive
  const mkFolder = name => { const id = 'F' + (++fid), f = { id, name, kids: [], getId: () => id, getFoldersByName: n => { const L = f.kids.filter(k => k.name === n); let i = 0; return { hasNext: () => i < L.length, next: () => L[i++] }; }, createFolder: n => { const k = mkFolder(n); f.kids.push(k); return k; },
    createFile: (a, b) => { const id2 = 'f' + (++fid), blob = typeof a === 'string' ? { str: String(b), bytes: null } : a; files[id2] = { id: id2, blob, trashed: false }; return { getId: () => id2 }; } }; folders[id] = f; return f; };
  const B64 = typeof btoa === 'function' ? { enc: u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }, dec: b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; } } : { enc: u => Buffer.from(u).toString('base64'), dec: b => new Uint8Array(Buffer.from(b, 'base64')) };
  const DriveApp = { createFolder: mkFolder, getFolderById: id => { if (!folders[id]) throw new Error('no folder'); return folders[id]; },
    getFileById: id => { const f = files[id]; if (!f || f.trashed) throw new Error('no file'); return { setTrashed: v => { f.trashed = !!v; }, getBlob: () => ({ getDataAsString: () => f.blob.str != null ? f.blob.str : '', getBytes: () => f.blob.bytes || new Uint8Array(0) }) }; } };
  const Utilities = { newBlob: (bytes, mime, name) => ({ str: null, bytes, mime, name }), base64Decode: b => B64.dec(b), base64Encode: u => B64.enc(u), sleep: () => {} };
  return {
    SpreadsheetApp: { getActive: () => ss, flush: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] == null ? null : String(props[k]), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getKeys: () => Object.keys(props) }) },
    DriveApp, Utilities, _files: files,
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
    _props: props, _ss: ss
  };
}
/* build a hub function from the Code.gs text; returns body → reply object */
function hubFromSource(src, password, opts) {
  const shim = makeShim(password);
  const make = new Function('SpreadsheetApp', 'PropertiesService', 'LockService', 'ContentService', 'DriveApp', 'Utilities', src + '\nreturn { doPost: doPost, setup: setup };');
  const hub = make(shim.SpreadsheetApp, shim.PropertiesService, shim.LockService, shim.ContentService, opts && opts.noDrive ? undefined : shim.DriveApp, shim.Utilities);
  hub.setup();
  const call = body => JSON.parse(hub.doPost({ postData: { contents: JSON.stringify(body) } }).getContent());
  call.shim = shim;
  return call;
}

/* ---------- talking to a hub ---------- */
const MOCK = { hub: null, loading: null };
async function mockHub() {
  if (MOCK.hub) return MOCK.hub;
  if (!MOCK.loading) MOCK.loading = fetch('hub/Code.gs', { cache: 'no-store' }).then(r => r.text()).then(src => { MOCK.hub = hubFromSource(src, 'test'); return MOCK.hub; });
  return MOCK.loading;
}
async function call(cfg, body) {
  const b = Object.assign({ pass: cfg.pass }, body);
  if (cfg.url === 'mock:') { const h = await mockHub(); await new Promise(r => setTimeout(r, 60)); return h(JSON.parse(JSON.stringify(b))); }
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(cfg.url || '')) throw new Error('That doesn’t look like a hub link. It should start with https://script.google.com/ and end with /exec.');
  let r;
  try { r = await fetch(cfg.url, { method: 'POST', body: JSON.stringify(b), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' }); }
  catch (e) { throw new Error('Can’t reach the hub. Check your connection, and that the script is deployed with access for Anyone.'); }
  const t = await r.text(); let j;
  try { j = JSON.parse(t); } catch (e) { throw new Error(r.ok ? 'The hub sent back a web page instead of data. Check the link ends in /exec and access is set to Anyone.' : 'The hub answered with error ' + r.status + '.'); }
  return j;
}

/* a separate, frozen copy of the game engine: friends' ships load into it for viewing, never into ours */
const SAND = { src: null };
if (typeof setTimeout === 'function' && root.document) setTimeout(() => { if (!SAND.src) fetch('js/sim.js').then(r => r.ok ? r.text() : null).then(t => { if (t && !SAND.src) SAND.src = t; }).catch(() => {}); }, 6000);   // v0.311: fetched at the start, so an update going live while you play never mixes versions
async function sandbox() {
  if (!SAND.src) SAND.src = await fetch('js/sim.js', { cache: 'no-store' }).then(r => r.text());
  const m = { exports: {} }; new Function('module', SAND.src)(m); return m.exports;
}
/* a pretend friend for the mock hub, so one player can try everything alone */
async function mockFriend(S0, D0) {
  const h = await mockHub(), F = { id: 'mockLark01', name: 'Wandering Lark', captain: 'Captain Ines Ruiz' };
  const base = { pass: 'test', ship: F };
  let r = h(Object.assign({ act: 'join' }, base)); if (!r.ok) return r.error;
  const code = root.SIM && root.SIM.brCode ? root.SIM.brCode(F.id) : 'bx', home = D0.cluster.home.id;
  h(Object.assign({ act: 'sync', info: { day: 40, awake: 18, asleep: 260, morale: 64, here: 'Kesh', colonies: 2, headline: 'Lark crew finish their first greenhouse', ver: 'test',
    seed: 424242, loc: { s: code + '_sys3', p: code + '_sys3_0', to: null, k: 0 }, vis: [code + '_sys1', code + '_sys2', code + '_sys3'],
    cols: [{ n: 'Lark Landing', s: home, p: home + '_2', pop: 9 }, { n: 'Greenhope', s: code + '_sys3', p: code + '_sys3_0', pop: 6 }] },
    posts: [{ kind: 'news', text: 'Greetings from the Lark. Our hydroponics finally work.' }],
    gale: JSON.stringify({ issue: 40, day: 39, awake: 18, morale: 64, food: 210, headline: 'Lark crew finish their first greenhouse', sections: [{ title: 'Ship news', items: [{ kind: 'good', text: 'The greenhouse is producing.' }, { kind: 'info', text: 'Two sleepers woke this week.' }] }], editorial: 'A good week. Keep the lights on, Lark.' }) }, base));
  try {   // the Lark's ship plans, built in a sandbox engine of its own
    const X = await sandbox(); X.setData(D0); X.newGame(424242); X.createCaptain({ first: 'Ines', last: 'Ruiz', stats: { might: 3, agility: 3, wit: 4, grit: 3, tech: 3, presence: 4 } }); X.renameShip('The Wandering Lark');
    for (let i = 0; i < 5; i++) { const s = X.S.suggestion; if (s) X.wake(s.id); X.S.res.air = 9999; X.advance(X.DAY / 2); }
    h(Object.assign({ act: 'sync', snap: JSON.stringify(X.shipSnapshot()) }, base));
  } catch (e) { console.warn('pretend ship plans:', e); }
  const me = S0.fh && S0.fh.id;
  if (!me) return 'Join first.';
  const t = Date.now().toString(36);
  h(Object.assign({ act: 'send', to: me, kind: 'gift', mid: 'mockG' + t, payload: JSON.stringify({ v: 1, gift: { kind: 'res', res: 'food', n: 25 } }) }, base));
  const tmpl = (D0.manifest.sleepers || [])[7];
  if (tmpl) {
    const pa = JSON.parse(JSON.stringify(tmpl)), kid = JSON.parse(JSON.stringify(tmpl));
    Object.assign(pa, { id: 'L1', name: { first: 'Odette', last: 'Varga' }, state: 'active', ageY: 36, ageAtSleep: 36, family: [{ id: 'L2', rel: 'child' }], children: ['L2'], cr: 140 });
    Object.assign(kid, { id: 'L2', name: { first: 'Pim', last: 'Varga' }, state: 'active', ageY: 9, ageAtSleep: 9, family: [{ id: 'L1', rel: 'parent' }], parents: ['L1'], earthProfession: 'None (born aboard)', cr: 0, skills: {} });
    h(Object.assign({ act: 'send', to: me, kind: 'crew', mid: 'mockC' + t, payload: JSON.stringify({ v: 1, ship: F.name, t: 40 * 1440, day: 40, lead: 'L1', people: [pa, kid] }) }, base));
  }
  return '';
}

root.FLEET = { call, hubFromSource, makeShim, mockHub, mockFriend, sandbox, _mock: MOCK };
if (typeof module !== 'undefined') module.exports = root.FLEET;
})(typeof window !== 'undefined' ? window : globalThis);
