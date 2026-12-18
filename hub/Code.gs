// SPACED: Manifest fleet hub, version 7
/* SPACED: Manifest — Fleet Hub, version 7 (Google Apps Script)

   What this is: a tiny "mailroom" for a group of friends. Each game checks in every half
   minute or so, posts its news, and picks up gifts and crew sent to it. Nothing here can
   change anyone's save: every game checks what it reads and asks its player first.

   Setup (once):
     1. Make a blank Google Sheet. Do NOT share the Sheet itself with anyone.
     2. Extensions → Apps Script. Delete what's there, paste this whole file, save.
     3. Project Settings (gear) → Script Properties → add FLEET_PASSWORD = your password.
        Optional: FLEET_CAP = the most ships allowed (default 6).
     4. Pick "setup" in the function list at the top and press Run. Approve the permissions
        (Advanced → Go to project, because the script is yours). The tabs appear in the Sheet.
     5. Deploy → New deployment → type Web app. Execute as: Me. Who has access: Anyone.
        Copy the link ending in /exec. Players paste it and the password into Space → Comms.
   Updating later: paste the new file, then Deploy → Manage deployments → Edit (pencil) →
   Version: New version → Deploy. The link stays the same.
   Version 5 (v0.201) also keeps files in your Google Drive (saves, photos, big stations), in a folder
   it makes itself: "SPACED Manifest – fleet files". After pasting it, pick "setup" and press Run once
   so Google asks for Drive permission, then deploy the new version. The files stay private to you;
   players only reach them through this hub, with the fleet password.
   Version 6 (v0.211) adds voice notes and songs (two new tabs, Voice and Songs, and two more folders in
   that same Drive folder). After pasting it, pick "setup" and press Run once, then deploy the new version.
   Voice notes nobody saved clear themselves after a week. It also keeps track of who's in which Game Room
   (a small Room tab), so fleetmates can walk into each other's bars.
   Version 7 (v0.244) takes bigger songs (up to 40 MB each, 1 GB for the whole fleet), sent and fetched in
   pieces, and words bar invites properly in the feed. No new tabs: paste it and deploy the new version
   (running setup again is harmless but not needed). Older games keep working with it.

   Host tools, right in the Sheet:
     - Remove a player: in the Members tab, type removed in their status cell.
     - Everything else (Mail, Feed, Gale) is the game's own record; it trims itself. */

var HUB_V = 7;   // 7 (v0.244): songs up to 40 MB in pieces, a 1 GB fleet library, invite wording   // 6 (v0.211–0.215): voice notes, songs, Game Room presence   // 5 (v0.201): Drive saves, photos, big stations   // 4 (v0.72): space stations   // 2 (v0.67): room for each ship's galaxy, position and colonies; 3 (v0.68): ship plans for viewing
var TABS = {
  Members: ['shipId', 'ship', 'captain', 'joined', 'seen', 'status', 'info'],
  Mail: ['id', 'at', 'from', 'fromName', 'to', 'kind', 'payload', 'status', 'updated'],
  Feed: ['n', 'at', 'from', 'fromName', 'kind', 'text'],
  Gale: ['shipId', 'at', 'paper'],
  Ships: ['shipId', 'at', 'parts', 's1', 's2', 's3'],
  Stations: ['id', 'name', 'sys', 'founder', 'helm', 'helmAt', 'keeper', 'keeperAt', 'at', 'parts', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'],
  Files: ['id', 'at', 'owner', 'ownerName', 'kind', 'slot', 'name', 'day', 'v', 'to', 'cap', 'fileId', 'size'],
  Voice: ['id', 'at', 'from', 'fromName', 'to', 'mime', 'dur', 'text', 'fileId', 'size', 'saved', 'got', 'heard'],
  Songs: ['id', 'at', 'owner', 'ownerName', 'title', 'artist', 'list', 'mime', 'dur', 'fileId', 'size'],
  Room: ['shipId', 'at', 'venue', 'data']
};
var LIMIT = { roomData: 20000, roomMs: 20000, roomOpenMs: 60000, voiceMax: 2000000, voiceKeepMs: 604800000, voicePerShip: 80, songMax: 14000000, songBig: 40000000, songPart: 4800000, songFleet: 1000000000, songsPerShip: 40, songsAll: 240, saveMax: 20000000, saveKeep: 5, slots: 12, photoMax: 3000000, photosPerShip: 60, stDriveMax: 8000000, stCell: 45000, stMax: 360000, helmMs: 600000, keepMs: 180000, snapCell: 45000, snap: 135000, name: 60, text: 300, info: 16000, paper: 20000, payload: 45000, posts: 10, feedKeep: 600, feedTrim: 200, feedSend: 100 };

function setup() {
  var ss = SpreadsheetApp.getActive();
  try { driveRoot(); } catch (e) {}   // asks for Drive permission the first time
  for (var name in TABS) {   // a big sheet can make Google time out now and then: each tab gets a few tries (running setup again is always safe)
    for (var tries = 0; ; tries++) {
      try { var sh = ss.getSheetByName(name) || ss.insertSheet(name); if (sh.getLastRow() === 0) { sh.appendRow(TABS[name]); sh.setFrozenRows(1); } SpreadsheetApp.flush(); break; }
      catch (e) { if (tries >= 3) throw new Error('Google was too slow setting up the ' + name + ' tab. Wait a minute and run setup again (nothing is lost). ' + e.message); Utilities.sleep(3000 * (tries + 1)); }
    }
  }
  var blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);
  return 'The fleet hub is ready.';
}

function doGet() { return reply({ ok: true, hub: 'SPACED: Manifest fleet hub', v: HUB_V }); }

function doPost(e) {
  var out;
  try { out = handle(JSON.parse((e && e.postData && e.postData.contents) || '{}')); }
  catch (err) { out = { ok: false, error: String((err && err.message) || err) }; }
  return reply(out);
}

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- the requests a game can make ---------- */
function handle(b) {
  var props = PropertiesService.getScriptProperties(), pass = props.getProperty('FLEET_PASSWORD') || '';
  if (!pass) return { ok: false, error: 'The hub has no FLEET_PASSWORD yet. Add it in Project Settings → Script Properties.' };
  if (String(b.pass || '') !== pass) return { ok: false, error: 'Wrong fleet password.', code: 'pass' };
  var ship = b.ship || {};
  if (!okId(ship.id)) return { ok: false, error: 'This game has no ship id.' };
  var cap = Math.max(2, Math.min(20, parseInt(props.getProperty('FLEET_CAP'), 10) || 6));
  if (!SpreadsheetApp.getActive().getSheetByName('Members')) setup();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var me = findMember(ship.id);
    if (me && me.status === 'removed') return { ok: false, error: 'The host removed this ship from the fleet.', code: 'removed' };
    if (b.act === 'join') return join(ship, me, cap);
    if (!me || me.status !== 'active') return { ok: false, error: 'Not in this fleet yet. Join first.', code: 'member' };
    if (b.act === 'sync') return sync(b, ship, me);
    if (b.act === 'send') return send(b, me);
    if (b.act === 'claim') return claim(b, me);
    if (b.act === 'recall') return recall(b, me);
    if (b.act === 'leave') return leave(me);
    if (b.act === 'ship') return shipPlans(b);
    if (b.act === 'stfound') return stFound(b, me);
    if (b.act === 'stget') return stGet(b);
    if (b.act === 'sthelm') return stHelm(b, me);
    if (b.act === 'stkeep') return stKeep(b, me);
    if (b.act === 'stput') return stPut(b, me);
    if (b.act === 'dsave') return dSave(b, me);
    if (b.act === 'dlist') return dList(me);
    if (b.act === 'dload') return dLoad(b, me);
    if (b.act === 'ddel') return dDel(b, me);
    if (b.act === 'phput') return phPut(b, me);
    if (b.act === 'phlist') return phList(me);
    if (b.act === 'phget') return phGet(b, me);
    if (b.act === 'phdel') return phDel(b, me);
    if (b.act === 'vput') return vPut(b, me);
    if (b.act === 'vget') return vGet(b, me);
    if (b.act === 'vack') return vAck(b, me);
    if (b.act === 'vsave') return vSave(b, me);
    if (b.act === 'vdel') return vDel(b, me);
    if (b.act === 'sgput') return sgPut(b, me);
    if (b.act === 'sgpart') return sgPart(b, me);
    if (b.act === 'sglist') return sgList(me);
    if (b.act === 'sgget') return sgGet(b, me);
    if (b.act === 'sgedit') return sgEdit(b, me);
    if (b.act === 'sgdel') return sgDel(b, me);
    if (b.act === 'grp') return grPresence(b, me);
    return { ok: false, error: 'Unknown request.' };
  } finally { lock.releaseLock(); }
}

function join(ship, me, cap) {
  var now = Date.now();
  if (!me || me.status !== 'active') {
    var n = rows('Members').filter(function (m) { return m.status === 'active'; }).length;
    if (n >= cap) return { ok: false, error: 'The fleet is full (' + cap + ' ships).', code: 'full' };
  }
  var vals = [ship.id, txt(ship.name, LIMIT.name), txt(ship.captain, LIMIT.name), me ? me.joined : now, now, 'active', me ? me.info : '{}'];
  if (me) put('Members', me._r, vals); else add('Members', vals);
  if (!me || me.status !== 'active') post(ship.id, vals[1], 'join', vals[1] + ' joined the fleet.');
  return { ok: true, v: HUB_V, cap: cap, now: now, members: members() };
}

function sync(b, ship, me) {
  var now = Date.now(), info = typeof b.info === 'object' && b.info ? JSON.stringify(b.info) : (me.info || '{}');   // a check-in without news keeps the last news
  if (info.length > LIMIT.info) info = me.info || '{}';
  put('Members', me._r, [me.shipId, txt(ship.name, LIMIT.name) || me.ship, txt(ship.captain, LIMIT.name) || me.captain, me.joined, now, 'active', info]);
  var posts = Array.isArray(b.posts) ? b.posts.slice(0, LIMIT.posts) : [];
  for (var i = 0; i < posts.length; i++) { var p = posts[i] || {}; if (p.text) post(me.shipId, txt(ship.name, LIMIT.name) || me.ship, txt(p.kind, 20) || 'news', txt(p.text, LIMIT.text)); }
  if (typeof b.gale === 'string' && b.gale.length < LIMIT.paper) {
    var g = rows('Gale').filter(function (x) { return x.shipId === me.shipId; })[0], gv = [me.shipId, now, b.gale];
    if (g) put('Gale', g._r, gv); else add('Gale', gv);
  }
  if (typeof b.snap === 'string' && b.snap.length <= LIMIT.snap) {   // a look-only copy of the ship, split across up to three cells
    var parts = [b.snap.slice(0, LIMIT.snapCell), b.snap.slice(LIMIT.snapCell, 2 * LIMIT.snapCell), b.snap.slice(2 * LIMIT.snapCell)];
    var sr = rows('Ships').filter(function (x) { return x.shipId === me.shipId; })[0], sv = [me.shipId, now, parts.filter(function (x) { return x; }).length, parts[0], parts[1], parts[2]];
    if (sr) put('Ships', sr._r, sv); else add('Ships', sv);
  }
  trimFeed(); vTrim();
  var since = Number(b.since) || 0, galeSince = Number(b.galeSince) || 0;
  var feed = rows('Feed').filter(function (f) { return Number(f.n) > since; });
  var cursor = feed.length ? Number(feed[feed.length - 1].n) : since;
  if (feed.length > LIMIT.feedSend) feed = feed.slice(feed.length - LIMIT.feedSend);
  var mail = rows('Mail'), watch = {}, want = Array.isArray(b.watch) ? b.watch : [];
  for (var w = 0; w < want.length; w++) {
    var m = mail.filter(function (x) { return x.id === String(want[w]) && x.from === me.shipId; })[0];
    watch[want[w]] = m ? m.status : 'missing';
  }
  return {
    ok: true, v: HUB_V, now: now, cursor: cursor, members: members(),
    feed: feed.map(function (f) { return { n: Number(f.n), at: Number(f.at), from: f.from, fromName: f.fromName, kind: f.kind, text: f.text }; }),
    gales: rows('Gale').filter(function (x) { return Number(x.at) > galeSince && x.shipId !== me.shipId; }).map(function (x) { return { id: x.shipId, at: Number(x.at), paper: x.paper }; }),
    inbox: mail.filter(function (x) { return x.to === me.shipId && x.status === 'sent'; }).map(function (x) { return { id: x.id, at: Number(x.at), from: x.from, fromName: x.fromName, kind: x.kind, payload: x.payload }; }),
    watch: watch,
    stations: stList(),
    stMail: stMailFor(me),
    ships: rows('Ships').reduce(function (o, x) { if (x.shipId !== me.shipId) o[x.shipId] = Number(x.at); return o; }, {}),
    drive: driveOk(),
    voice: vFor(me, Number(b.voiceSince) || 0),
    songsAt: sgLatest(),
    rooms: grOpen(me),
    photos: rows('Files').filter(function (f) { return f.kind === 'photo' && Number(f.at) > (Number(b.photoSince) || 0) && f.owner !== me.shipId && (f.to === me.shipId || f.to === 'fleet'); }).map(function (f) { return { id: f.id, at: Number(f.at), from: f.owner, fromName: f.ownerName, to: f.to, cap: f.cap, day: Number(f.day) || 0 }; })
  };
}

function send(b, me) {
  var st = stRow(String(b.to || ''));
  if (st) { if ((b.kind !== 'gift' && b.kind !== 'crew') || typeof b.payload !== 'string' || b.payload.length > LIMIT.payload || !okId(b.mid)) return { ok: false, error: 'Bad donation.' };
    if (rows('Mail').some(function (x) { return x.id === b.mid; })) return { ok: true, dup: true };
    add('Mail', [b.mid, Date.now(), me.shipId, me.ship, st.id, b.kind, b.payload, 'sent', Date.now()]); post(me.shipId, me.ship, 'mail', me.ship + (b.kind === 'crew' ? ' sent crew to live aboard ' : ' donated to ') + st.name + (b.note ? ': ' + txt(b.note, 120) : '.')); return { ok: true }; }
  var to = findMember(String(b.to || ''));
  if (!to || to.status !== 'active') return { ok: false, error: 'That ship is not in the fleet.' };
  if (to.shipId === me.shipId) return { ok: false, error: 'You can’t send to yourself.' };
  if (!okId(b.mid)) return { ok: false, error: 'Bad mail id.' };
  if (b.kind !== 'gift' && b.kind !== 'crew') return { ok: false, error: 'Unknown kind of mail.' };
  if (typeof b.payload !== 'string' || b.payload.length > LIMIT.payload) return { ok: false, error: 'That package is too big to send.' };
  if (rows('Mail').some(function (x) { return x.id === b.mid; })) return { ok: true, dup: true };
  var now = Date.now();
  add('Mail', [b.mid, now, me.shipId, me.ship, to.shipId, b.kind, b.payload, 'sent', now]);
  if (b.invite) post(me.shipId, me.ship, 'mail', '💌 ' + me.ship + ' invited ' + to.ship + ' to ' + (txt(b.invite, 60) || 'their bar') + '.');   // v7: invites read as invites
  else post(me.shipId, me.ship, 'mail', me.ship + ' sent ' + (b.kind === 'crew' ? 'crew' : 'a gift') + ' to ' + to.ship + (b.note ? ': ' + txt(b.note, 120) : '.'));
  return { ok: true, now: now };
}

function claim(b, me) {
  var m = rows('Mail').filter(function (x) { return x.id === String(b.mid); })[0];
  if (!m || (m.to !== me.shipId && !stHeldBy(m.to, me.shipId))) return { ok: false, error: 'That delivery isn’t here.' };
  if (m.status !== 'sent') return { ok: false, error: 'That delivery was already ' + m.status + '.', code: 'gone' };
  var accept = !!b.accept, now = Date.now(), payload = m.payload;
  put('Mail', m._r, [m.id, m.at, m.from, m.fromName, m.to, m.kind, '', accept ? 'claimed' : 'declined', now]);
  if (!/"inv"\s*:/.test(String(m.payload))) post(me.shipId, me.ship, 'mail', me.ship + (accept ? ' welcomed ' : ' turned down ') + (m.kind === 'crew' ? 'crew' : 'a gift') + ' from ' + m.fromName + '.');   // (an invite being opened isn't news)
  return { ok: true, accept: accept, payload: accept ? payload : '' };
}

function shipPlans(b) {
  var x = rows('Ships').filter(function (r) { return r.shipId === String(b.id || ''); })[0];
  if (!x) return { ok: false, error: 'Their ship plans haven’t come through yet. They arrive the next time that player opens the game.' };
  return { ok: true, at: Number(x.at), snap: String(x.s1 || '') + String(x.s2 || '') + String(x.s3 || '') };
}

/* ---------- space stations: one copy each, here. One captain at the helm at a time; when nobody is,
   one online game keeps it running (the keeper). Both are leases that run out if that game goes quiet. ---------- */
function stRow(id) { return rows('Stations').filter(function (x) { return x.id === id; })[0] || null; }
function stLive(who, at, ms) { return who && Date.now() - Number(at || 0) < ms; }
function stHeldBy(id, ship) { var x = stRow(id); return !!x && ((stLive(x.helm, x.helmAt, LIMIT.helmMs) && x.helm === ship) || (!stLive(x.helm, x.helmAt, LIMIT.helmMs) && stLive(x.keeper, x.keeperAt, LIMIT.keepMs) && x.keeper === ship)); }
function stList() { return rows('Stations').map(function (x) { return { id: x.id, name: x.name, sys: x.sys, founder: x.founder, at: Number(x.at),
  helm: stLive(x.helm, x.helmAt, LIMIT.helmMs) ? x.helm : '', keeper: stLive(x.keeper, x.keeperAt, LIMIT.keepMs) ? x.keeper : '' }; }); }
function stMailFor(me) { return rows('Mail').filter(function (m) { return m.status === 'sent' && /^st/.test(m.to) && stHeldBy(m.to, me.shipId); }).map(function (m) { return { id: m.id, at: Number(m.at), to: m.to, from: m.from, fromName: m.fromName, kind: m.kind, payload: m.payload }; }); }
function stWrite(x, r, data, extra) {
  var old = r ? rows('Stations').filter(function (q) { return q._r === r; })[0] : null, oldFile = old && /^DRIVE:/.test(String(old.c1 || '')) ? String(old.c1).slice(6) : '';
  if (data.length > LIMIT.stCell * 8) {   // v5: too big for the Sheet: the station lives in a Drive file and the Sheet keeps a pointer
    var f = driveSub('stations').createFile('station-' + x.id + '-' + Date.now() + '.json', data); if (oldFile) trashFile(oldFile);
    data = 'DRIVE:' + f.getId();
  } else if (oldFile) trashFile(oldFile);
  var c = []; for (var i = 0; i < 8; i++) c.push(data.slice(i * LIMIT.stCell, (i + 1) * LIMIT.stCell));
  var v = [x.id, x.name, x.sys, x.founder, extra.helm, extra.helmAt, extra.keeper, extra.keeperAt, Date.now(), c.filter(function (q) { return q; }).length].concat(c);
  if (r) put('Stations', r, v); else add('Stations', v);
}
function stData(x) { var s = ''; for (var i = 1; i <= 8; i++) s += String(x['c' + i] || ''); if (/^DRIVE:/.test(s)) { try { return DriveApp.getFileById(s.slice(6)).getBlob().getDataAsString(); } catch (e) { return ''; } } return s; }
function stFound(b, me) {
  if (!okId(b.id) || !/^st/.test(b.id) || stRow(b.id)) return { ok: false, error: 'Bad station id.' };
  if (typeof b.data !== 'string' || b.data.length > (driveOk() ? LIMIT.stDriveMax : LIMIT.stMax)) return { ok: false, error: 'The station is too big to store.' };
  var now = Date.now(); stWrite({ id: b.id, name: txt(b.name, 40), sys: txt(b.sys, 80), founder: me.ship }, null, b.data, { helm: me.shipId, helmAt: now, keeper: '', keeperAt: 0 });
  post(me.shipId, me.ship, 'station', me.ship + ' founded the space station ' + txt(b.name, 40) + '.');
  return { ok: true, now: now };
}
function stGet(b) { var x = stRow(String(b.id || '')); if (!x) return { ok: false, error: 'No such station.' }; return { ok: true, at: Number(x.at), data: stData(x), helm: stLive(x.helm, x.helmAt, LIMIT.helmMs) ? x.helm : '' }; }
function stHelm(b, me) {
  var x = stRow(String(b.id || '')); if (!x) return { ok: false, error: 'No such station.' };
  var held = stLive(x.helm, x.helmAt, LIMIT.helmMs) && x.helm !== me.shipId;
  if (b.take) { if (held) { var who = findMember(x.helm); return { ok: false, error: 'The ' + (who ? who.ship : 'another ship') + ' has the helm right now.', code: 'held' }; }
    put('Stations', x._r, [x.id, x.name, x.sys, x.founder, me.shipId, Date.now(), x.keeper, x.keeperAt, x.at, x.parts, x.c1, x.c2, x.c3, x.c4, x.c5, x.c6, x.c7, x.c8]);
    return { ok: true, data: stData(x), at: Number(x.at) }; }
  if (x.helm === me.shipId) put('Stations', x._r, [x.id, x.name, x.sys, x.founder, '', 0, x.keeper, x.keeperAt, x.at, x.parts, x.c1, x.c2, x.c3, x.c4, x.c5, x.c6, x.c7, x.c8]);
  return { ok: true };
}
function stKeep(b, me) {   // keep a station running in the background when nobody has the helm
  var x = stRow(String(b.id || '')); if (!x) return { ok: false, error: 'No such station.' };
  if (stLive(x.helm, x.helmAt, LIMIT.helmMs)) return { ok: false, error: 'Someone has the helm.', code: 'helm' };
  if (stLive(x.keeper, x.keeperAt, LIMIT.keepMs) && x.keeper !== me.shipId) return { ok: false, error: 'Another game is keeping it.', code: 'kept' };
  var fresh = x.keeper !== me.shipId || !stLive(x.keeper, x.keeperAt, LIMIT.keepMs);
  put('Stations', x._r, [x.id, x.name, x.sys, x.founder, '', 0, me.shipId, Date.now(), x.at, x.parts, x.c1, x.c2, x.c3, x.c4, x.c5, x.c6, x.c7, x.c8]);
  return { ok: true, fresh: fresh, at: Number(x.at), data: fresh || b.want ? stData(x) : '' };
}
function stPut(b, me) {
  var x = stRow(String(b.id || '')); if (!x) return { ok: false, error: 'No such station.' };
  if (!stHeldBy(x.id, me.shipId)) return { ok: false, error: 'You don’t have the helm (or keep) of that station any more.', code: 'lost' };
  if (typeof b.data !== 'string' || b.data.length > (driveOk() ? LIMIT.stDriveMax : LIMIT.stMax)) return { ok: false, error: 'The station is too big to store.' };
  var helmNow = stLive(x.helm, x.helmAt, LIMIT.helmMs) && x.helm === me.shipId;
  stWrite({ id: x.id, name: txt(b.name, 40) || x.name, sys: typeof b.sys === 'string' ? txt(b.sys, 80) : x.sys, founder: x.founder }, x._r, b.data, helmNow ? { helm: b.release ? '' : me.shipId, helmAt: b.release ? 0 : Date.now(), keeper: x.keeper, keeperAt: x.keeperAt } : { helm: '', helmAt: 0, keeper: me.shipId, keeperAt: Date.now() });
  return { ok: true };
}

function recall(b, me) {
  var m = rows('Mail').filter(function (x) { return x.id === String(b.mid); })[0];
  if (!m || m.from !== me.shipId) return { ok: false, error: 'No such delivery.' };
  if (m.status !== 'sent') return { ok: false, error: 'Too late: it was already ' + m.status + '.', code: m.status };
  put('Mail', m._r, [m.id, m.at, m.from, m.fromName, m.to, m.kind, '', 'recalled', Date.now()]);
  return { ok: true };
}

function leave(me) {
  var now = Date.now(), mail = rows('Mail');
  put('Members', me._r, [me.shipId, me.ship, me.captain, me.joined, now, 'left', me.info]);
  for (var i = 0; i < mail.length; i++) { var m = mail[i];   // anything still in the post goes back to whoever sent it
    if (m.status === 'sent' && (m.to === me.shipId || m.from === me.shipId)) put('Mail', m._r, [m.id, m.at, m.from, m.fromName, m.to, m.kind, '', 'returned', now]); }
  post(me.shipId, me.ship, 'leave', me.ship + ' left the fleet. Signal lost.');
  return { ok: true };
}

/* ---------- v5: files in the host's Google Drive: saves (a few older copies each), photos, big stations.
   Nothing is shared publicly; games only reach a file through this hub, with the fleet password. ---------- */
function driveRoot() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('DRIVE_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('SPACED Manifest – fleet files'); props.setProperty('DRIVE_FOLDER', f.getId()); return f;
}
function driveSub(name) { var r = driveRoot(), it = r.getFoldersByName(name); return it.hasNext() ? it.next() : r.createFolder(name); }
function driveOk() { try { driveRoot(); return true; } catch (e) { return false; } }
function trashFile(id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
function noDrive() { return { ok: false, error: 'The fleet sheet can’t use Drive yet. The host: open the script, pick setup, press Run once and approve Drive.', code: 'drive' }; }
function fileRows(f) { return rows('Files').filter(f); }
function dSave(b, me) {
  if (!driveOk()) return noDrive();
  var slot = txt(b.slot, 40).replace(/[^A-Za-z0-9_-]/g, '') || 'auto';
  if (typeof b.data !== 'string' || !b.data.length || b.data.length > LIMIT.saveMax) return { ok: false, error: 'That save is too big for Drive.' };
  var mine = fileRows(function (x) { return x.kind === 'save' && x.owner === me.shipId; }), slots = {}; mine.forEach(function (x) { slots[x.slot] = 1; });
  if (!slots[slot] && Object.keys(slots).length >= LIMIT.slots) return { ok: false, error: 'Drive holds ' + LIMIT.slots + ' saves per ship. Delete one first.' };
  var now = Date.now(), id = 'd' + now.toString(36) + Math.floor(Math.random() * 1e6).toString(36), f = driveSub('saves').createFile(me.shipId + '-' + slot + '-' + now + '.json', b.data);
  add('Files', [id, now, me.shipId, me.ship, 'save', slot, txt(b.name, 60), Number(b.day) || 0, txt(b.v, 20), '', '', f.getId(), b.data.length]);
  var vers = fileRows(function (x) { return x.kind === 'save' && x.owner === me.shipId && x.slot === slot; }).sort(function (a, c) { return Number(c.at) - Number(a.at) || c._r - a._r; });
  var gone = vers.slice(LIMIT.saveKeep); for (var i = 0; i < gone.length; i++) trashFile(gone[i].fileId);
  delRows('Files', gone.map(function (x) { return x._r; }));
  return { ok: true, id: id, at: now };
}
function dList(me) { if (!driveOk()) return noDrive(); return { ok: true, saves: fileRows(function (x) { return x.kind === 'save' && x.owner === me.shipId; }).map(function (x) { return { id: x.id, at: Number(x.at), slot: x.slot, name: x.name, day: Number(x.day) || 0, v: x.v, size: Number(x.size) || 0 }; }) }; }
function dLoad(b, me) { var x = fileRows(function (q) { return q.kind === 'save' && q.id === String(b.id) && q.owner === me.shipId; })[0]; if (!x) return { ok: false, error: 'No such save.' };
  try { return { ok: true, data: DriveApp.getFileById(x.fileId).getBlob().getDataAsString(), at: Number(x.at) }; } catch (e) { return { ok: false, error: 'That file is gone from Drive.' }; } }
function dDel(b, me) { var L = fileRows(function (q) { return q.kind === 'save' && q.owner === me.shipId && (q.slot === String(b.slot) || q.id === String(b.id)); }); for (var i = 0; i < L.length; i++) trashFile(L[i].fileId); delRows('Files', L.map(function (x) { return x._r; })); return { ok: true, n: L.length }; }
function phPut(b, me) {
  if (!driveOk()) return noDrive();
  if (typeof b.data !== 'string' || !/^[A-Za-z0-9+\/=]+$/.test(b.data) || b.data.length > LIMIT.photoMax) return { ok: false, error: 'That photo is too big.' };
  var to = String(b.to || ''); if (to && to !== 'fleet') { var t = findMember(to); if (!t || t.status !== 'active' || t.shipId === me.shipId) return { ok: false, error: 'That ship is not in the fleet.' }; }
  var mine = fileRows(function (x) { return x.kind === 'photo' && x.owner === me.shipId; }).sort(function (a, c) { return Number(a.at) - Number(c.at); });
  if (mine.length >= LIMIT.photosPerShip) { trashFile(mine[0].fileId); delRows('Files', [mine[0]._r]); }
  var now = Date.now(), id = 'p' + now.toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  var f = driveSub('photos').createFile(Utilities.newBlob(Utilities.base64Decode(b.data), 'image/jpeg', me.shipId + '-' + id + '.jpg'));
  add('Files', [id, now, me.shipId, me.ship, 'photo', '', '', Number(b.day) || 0, '', to, txt(b.cap, 80), f.getId(), b.data.length]);
  if (to === 'fleet') post(me.shipId, me.ship, 'photo', me.ship + ' shared a photo with the fleet' + (b.cap ? ': ' + txt(b.cap, 80) : '.'));
  else if (to) post(me.shipId, me.ship, 'photo', me.ship + ' sent a photo to ' + findMember(to).ship + (b.cap ? ': ' + txt(b.cap, 80) : '.'));
  return { ok: true, id: id, at: now };
}
function phList(me) { if (!driveOk()) return noDrive(); return { ok: true, photos: fileRows(function (x) { return x.kind === 'photo' && (x.owner === me.shipId || x.to === me.shipId || x.to === 'fleet'); }).map(function (x) { return { id: x.id, at: Number(x.at), from: x.owner, fromName: x.ownerName, to: x.to, cap: x.cap, day: Number(x.day) || 0, mine: x.owner === me.shipId }; }) }; }
function phGet(b, me) { var x = fileRows(function (q) { return q.kind === 'photo' && q.id === String(b.id) && (q.owner === me.shipId || q.to === me.shipId || q.to === 'fleet'); })[0]; if (!x) return { ok: false, error: 'No such photo.' };
  try { return { ok: true, data: Utilities.base64Encode(DriveApp.getFileById(x.fileId).getBlob().getBytes()) }; } catch (e) { return { ok: false, error: 'That photo is gone from Drive.' }; } }
function phDel(b, me) { var x = fileRows(function (q) { return q.kind === 'photo' && q.id === String(b.id) && q.owner === me.shipId; })[0]; if (!x) return { ok: false, error: 'Only the ship that took it can delete it.' }; trashFile(x.fileId); delRows('Files', [x._r]); return { ok: true }; }
function delRows(name, rs) { rs = rs.slice().sort(function (a, c) { return c - a; }); var sh = sheet(name); for (var i = 0; i < rs.length; i++) sh.deleteRows(rs[i], 1); }

/* ---------- v6: voice notes (walkie-talkie style) and songs, kept in the host's Drive ---------- */
function vRows() { return rows('Voice'); }
function vSees(x, me) { return x.from === me.shipId || x.to === me.shipId || x.to === 'fleet'; }
function vList(s) { return String(s || '').split(',').filter(function (x) { return x; }); }
function vFor(me, since) {   // notes to me (or the whole fleet) that are new, plus every note of mine with who has it and who has heard it
  return vRows().filter(function (x) { return vSees(x, me) && (x.from === me.shipId || Number(x.at) > since); }).map(function (x) {
    return { id: x.id, at: Number(x.at), from: x.from, fromName: x.fromName, to: x.to, mime: x.mime, dur: Number(x.dur) || 0, text: x.text, saved: !!x.saved, got: vList(x.got), heard: vList(x.heard), mine: x.from === me.shipId, size: Number(x.size) || 0 };
  });
}
function vPut(b, me) {
  if (!driveOk()) return noDrive();
  if (typeof b.data !== 'string' || !/^[A-Za-z0-9+\/=]+$/.test(b.data) || b.data.length > LIMIT.voiceMax) return { ok: false, error: 'That voice note is too long.' };
  var to = String(b.to || 'fleet'); if (to !== 'fleet') { var t = findMember(to); if (!t || t.status !== 'active' || t.shipId === me.shipId) return { ok: false, error: 'That ship is not in the fleet.' }; }
  var mime = /^audio\/(webm|mp4|ogg|mpeg|aac|x-m4a)/.test(String(b.mime)) ? String(b.mime).split(';')[0] : 'audio/webm';
  var mine = vRows().filter(function (x) { return x.from === me.shipId && !x.saved; }).sort(function (a, c) { return Number(a.at) - Number(c.at); });
  if (mine.length >= LIMIT.voicePerShip) { trashFile(mine[0].fileId); delRows('Voice', [mine[0]._r]); }
  var now = Date.now(), id = 'v' + now.toString(36) + Math.floor(Math.random() * 1e6).toString(36), ext = mime.split('/')[1].replace('x-m4a', 'm4a').replace('mpeg', 'mp3');
  var f = driveSub('voice').createFile(Utilities.newBlob(Utilities.base64Decode(b.data), mime, me.shipId + '-' + id + '.' + ext));
  add('Voice', [id, now, me.shipId, me.ship, to, mime, Math.max(0, Math.min(120, Number(b.dur) || 0)), txt(b.text, 500), f.getId(), b.data.length, '', '', '']);
  post(me.shipId, me.ship, 'voice', '🎙 ' + me.ship + ' sent a voice note' + (to === 'fleet' ? ' to the fleet.' : ' to the ' + findMember(to).ship + '.'));
  return { ok: true, id: id, at: now };
}
function vGet(b, me) { var x = vRows().filter(function (q) { return q.id === String(b.id) && vSees(q, me); })[0]; if (!x) return { ok: false, error: 'That voice note is gone.' };
  try { return { ok: true, data: Utilities.base64Encode(DriveApp.getFileById(x.fileId).getBlob().getBytes()), mime: x.mime }; } catch (e) { return { ok: false, error: 'That voice note is gone from Drive.' }; } }
function vAck(b, me) {   // receipts: "got" when a game picks it up, "heard" when it's played
  var ids = Array.isArray(b.ids) ? b.ids.slice(0, 50).map(String) : [String(b.id)], kind = b.kind === 'heard' ? 'heard' : 'got', L = vRows(), n = 0;
  for (var i = 0; i < L.length; i++) { var x = L[i]; if (ids.indexOf(x.id) < 0 || x.from === me.shipId || !vSees(x, me)) continue; var got = vList(x.got), heard = vList(x.heard);
    if (got.indexOf(me.shipId) < 0) got.push(me.shipId); if (kind === 'heard' && heard.indexOf(me.shipId) < 0) heard.push(me.shipId);
    put('Voice', x._r, [x.id, x.at, x.from, x.fromName, x.to, x.mime, x.dur, x.text, x.fileId, x.size, x.saved, got.join(','), heard.join(',')]); n++; }
  return { ok: true, n: n };
}
function vSave(b, me) { var x = vRows().filter(function (q) { return q.id === String(b.id) && vSees(q, me); })[0]; if (!x) return { ok: false, error: 'That voice note is gone.' };
  put('Voice', x._r, [x.id, x.at, x.from, x.fromName, x.to, x.mime, x.dur, x.text, x.fileId, x.size, b.saved ? 'yes' : '', x.got, x.heard]); return { ok: true }; }
function vDel(b, me) { var x = vRows().filter(function (q) { return q.id === String(b.id) && q.from === me.shipId; })[0]; if (!x) return { ok: false, error: 'Only the ship that sent it can delete it.' }; trashFile(x.fileId); delRows('Voice', [x._r]); return { ok: true }; }
function vTrim() { var now = Date.now(), old = vRows().filter(function (x) { return !x.saved && now - Number(x.at) > LIMIT.voiceKeepMs; }); if (!old.length) return; for (var i = 0; i < old.length; i++) trashFile(old[i].fileId); delRows('Voice', old.map(function (x) { return x._r; })); }
function sgRows() { return rows('Songs'); }
function sgLatest() { var L = sgRows(); return L.length ? Math.max.apply(null, L.map(function (x) { return Number(x.at) || 0; })) + L.length : 0; }
function sgPut(b, me) {
  if (!driveOk()) return noDrive();
  if (!b.up && (typeof b.data !== 'string' || !/^[A-Za-z0-9+\/=]+$/.test(b.data) || b.data.length > LIMIT.songMax)) return { ok: false, error: 'That song is too big for one piece (about 10 MB). Update the game to send it in pieces.' };
  var mine = sgRows().filter(function (x) { return x.owner === me.shipId; }); if (mine.length >= LIMIT.songsPerShip) return { ok: false, error: 'Each ship can share ' + LIMIT.songsPerShip + ' songs. Remove one first.' };
  if (sgRows().length >= LIMIT.songsAll) return { ok: false, error: 'The fleet’s music library is full.' };
  var big = null; if (b.up) { big = sgPartsDone(b, me); if (!big.ok) return big; }
  var mime = /^audio\/(mpeg|mp4|ogg|wav|x-wav|webm|aac|x-m4a|flac)/.test(String(b.mime)) ? String(b.mime).split(';')[0] : 'audio/mpeg';
  var now = Date.now(), id = 's' + now.toString(36) + Math.floor(Math.random() * 1e6).toString(36), ext = (mime.split('/')[1] || 'mp3').replace('mpeg', 'mp3').replace('x-wav', 'wav').replace('x-m4a', 'm4a');
  var fid = big ? big.ids : driveSub('songs').createFile(Utilities.newBlob(Utilities.base64Decode(b.data), mime, me.shipId + '-' + id + '.' + ext)).getId();
  add('Songs', [id, now, me.shipId, me.ship, txt(b.title, 80) || 'Untitled', txt(b.artist, 60), txt(b.list, 40), mime, Math.max(0, Math.min(3600, Number(b.dur) || 0)), fid, big ? big.size : Math.floor(b.data.length * 3 / 4)]); sgSweep();
  post(me.shipId, me.ship, 'song', '🎵 ' + me.ship + ' added “' + (txt(b.title, 80) || 'Untitled') + '”' + (b.artist ? ' by ' + txt(b.artist, 60) : '') + ' to the fleet’s music.');
  return { ok: true, id: id, at: now };
}
/* v7: big songs arrive in pieces (each under the request limit); each piece is its own Drive file, and
   the song's row lists them in order. Fetching works the same way, one piece at a time. */
function sgBytes() { return sgRows().reduce(function (a, x) { return a + (Number(x.size) || 0); }, 0); }
function sgPart(b, me) {
  if (!driveOk()) return noDrive();
  var up = String(b.up || ''), i = Number(b.i), n = Number(b.n);
  if (!/^[a-z0-9]{6,24}$/.test(up) || !(i >= 0) || !(n >= 1) || i >= n || n > Math.ceil(LIMIT.songBig / LIMIT.songPart) + 1) return { ok: false, error: 'Bad song piece.' };
  if (typeof b.data !== 'string' || !/^[A-Za-z0-9+\/=]+$/.test(b.data) || b.data.length > Math.ceil(LIMIT.songPart * 4 / 3) + 8) return { ok: false, error: 'That piece is too big.' };
  if (sgBytes() + Number(b.total || 0) > LIMIT.songFleet) return { ok: false, error: 'The fleet’s music library is full (1 GB). Remove a song first.' };
  var props = PropertiesService.getScriptProperties(), key = 'up:' + me.shipId + ':' + up, st = JSON.parse(props.getProperty(key) || 'null') || { at: Date.now(), n: n, ids: [] };
  if (st.ids[i]) return { ok: true, dup: true };
  var f = driveSub('songs').createFile(Utilities.newBlob(Utilities.base64Decode(b.data), 'application/octet-stream', me.shipId + '-' + up + '-part' + i));
  st.ids[i] = f.getId(); st.n = n; props.setProperty(key, JSON.stringify(st));
  return { ok: true, got: st.ids.filter(function (x) { return x; }).length };
}
function sgPartsDone(b, me) {   // the last step of a big song: every piece is in, so it joins the library
  var props = PropertiesService.getScriptProperties(), key = 'up:' + me.shipId + ':' + String(b.up || ''), st = JSON.parse(props.getProperty(key) || 'null');
  if (!st || st.ids.length !== st.n || st.ids.some(function (x) { return !x; })) return { ok: false, error: 'Some of the song didn’t arrive. Try again.' };
  var size = Math.max(0, Number(b.size) || 0); if (size > LIMIT.songBig) return { ok: false, error: 'That song is too big (40 MB at most).' };
  if (sgBytes() + size > LIMIT.songFleet) return { ok: false, error: 'The fleet’s music library is full (1 GB). Remove a song first.' };
  props.deleteProperty(key); return { ok: true, ids: st.ids.join(','), size: size };
}
function sgSweep() {   // pieces of uploads that never finished, after a day
  try { var props = PropertiesService.getScriptProperties(), all = props.getKeys ? props.getKeys() : [], now = Date.now();
    for (var i = 0; i < all.length; i++) if (/^up:/.test(all[i])) { var st = JSON.parse(props.getProperty(all[i]) || 'null'); if (!st || now - st.at > 86400000) { (st && st.ids || []).forEach(function (id) { if (id) trashFile(id); }); props.deleteProperty(all[i]); } } } catch (e) {} }
function sgList(me) { if (!driveOk()) return noDrive(); return { ok: true, songs: sgRows().map(function (x) { return { id: x.id, at: Number(x.at), owner: x.owner, ownerName: x.ownerName, title: x.title, artist: x.artist, list: x.list, mime: x.mime, dur: Number(x.dur) || 0, size: Number(x.size) || 0, mine: x.owner === me.shipId }; }) }; }
function sgGet(b, me) { var x = sgRows().filter(function (q) { return q.id === String(b.id); })[0]; if (!x) return { ok: false, error: 'That song is gone.' };
  var ids = String(x.fileId).split(','), i = Math.max(0, Math.min(ids.length - 1, Number(b.part) || 0));   // v7: a big song comes back a piece at a time
  try { return { ok: true, data: Utilities.base64Encode(DriveApp.getFileById(ids[i]).getBlob().getBytes()), mime: x.mime, part: i, parts: ids.length }; } catch (e) { return { ok: false, error: 'That song is gone from Drive.' }; } }
function sgEdit(b, me) { var x = sgRows().filter(function (q) { return q.id === String(b.id) && q.owner === me.shipId; })[0]; if (!x) return { ok: false, error: 'Only the ship that added it can change it.' };
  put('Songs', x._r, [x.id, Date.now(), x.owner, x.ownerName, txt(b.title, 80) || x.title, b.artist != null ? txt(b.artist, 60) : x.artist, b.list != null ? txt(b.list, 40) : x.list, x.mime, x.dur, x.fileId, x.size]); return { ok: true }; }
function sgDel(b, me) { var x = sgRows().filter(function (q) { return q.id === String(b.id) && q.owner === me.shipId; })[0]; if (!x) return { ok: false, error: 'Only the ship that added it can remove it.' }; String(x.fileId).split(',').forEach(trashFile); delRows('Songs', [x._r]); return { ok: true }; }

/* ---------- v6: Game Room presence. Each ship has one row: which room it's in and a small note of where it stands, what it's
   doing and (for the host) who else is there. Games in a room poll this every few seconds. ---------- */
function grRows() { return rows('Room'); }
function grOpen(me) {   // rooms whose host is in them right now, other than our own
  var now = Date.now(), L = grRows(), out = [];
  for (var i = 0; i < L.length; i++) { var x = L[i]; if (!x.venue || now - Number(x.at) > LIMIT.roomOpenMs || x.shipId === me.shipId || String(x.venue).split(':')[0] !== x.shipId) continue; var d = {}; try { d = JSON.parse(x.data || '{}'); } catch (e) {}
    out.push({ venue: x.venue, host: x.shipId, name: d.vn || 'a bar', kind: d.vk || 'bar', ship: d.ship || '', n: L.filter(function (y) { return y.venue === x.venue && now - Number(y.at) < LIMIT.roomMs; }).length }); }
  return out;
}
function grPresence(b, me) {
  var now = Date.now(), venue = txt(b.venue, 80), data = typeof b.data === 'string' && b.data.length <= LIMIT.roomData ? b.data : '{}', L = grRows(), mine = L.filter(function (x) { return x.shipId === me.shipId; })[0];
  var vals = [me.shipId, now, venue, venue ? data : '']; if (mine) put('Room', mine._r, vals); else add('Room', vals);
  var here = !venue ? [] : L.filter(function (x) { return x.venue === venue && x.shipId !== me.shipId && now - Number(x.at) < LIMIT.roomMs; }).map(function (x) { var d = {}; try { d = JSON.parse(x.data || '{}'); } catch (e) {} return { id: x.shipId, at: Number(x.at), d: d }; });
  return { ok: true, now: now, here: here, open: grOpen(me) };
}

/* ---------- sheet helpers ---------- */
function sheet(name) { var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(name); if (!sh) { setup(); sh = ss.getSheetByName(name); } return sh; }
function rows(name) {
  var v = sheet(name).getDataRange().getValues(), h = TABS[name], out = [];
  for (var r = 1; r < v.length; r++) { var o = { _r: r + 1 }; for (var c = 0; c < h.length; c++) o[h[c]] = v[r][c] === '' || v[r][c] == null ? '' : (typeof v[r][c] === 'number' ? v[r][c] : String(v[r][c])); if (o[h[0]] !== '') out.push(o); }
  return out;
}
function put(name, r, vals) { sheet(name).getRange(r, 1, 1, vals.length).setValues([vals.map(safe)]); }
function add(name, vals) { sheet(name).appendRow(vals.map(safe)); }
function safe(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }   // text can never become a formula
function txt(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); }
function okId(v) { return typeof v === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(v); }
function findMember(id) { return rows('Members').filter(function (m) { return m.shipId === id; })[0] || null; }
function members() {
  return rows('Members').filter(function (m) { return m.status !== 'removed'; }).map(function (m) {
    var info = {}; try { info = JSON.parse(m.info || '{}'); } catch (e) {}
    return { id: m.shipId, ship: m.ship, captain: m.captain, joined: Number(m.joined), seen: Number(m.seen), status: m.status, info: info };
  });
}
function post(from, fromName, kind, text) {
  var f = rows('Feed'), n = f.length ? Number(f[f.length - 1].n) + 1 : 1;
  add('Feed', [n, Date.now(), from, fromName, kind, text]);
}
function trimFeed() { var sh = sheet('Feed'); if (sh.getLastRow() > LIMIT.feedKeep) sh.deleteRows(2, LIMIT.feedTrim); }
