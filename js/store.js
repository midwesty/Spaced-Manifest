/* Saves: IndexedDB (bigger and sturdier than localStorage), plus export/import files. */
(function (root) {
'use strict';
const DB = 'spaced-manifest', STORE = 'saves';
function open() {
  return new Promise((res, rej) => {
    if (!root.indexedDB) return rej(new Error('No IndexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function put(key, value) {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(value, key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}
async function get(key) {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(STORE, 'readonly'); const q = t.objectStore(STORE).get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function del(key) {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}
/* rolling autosaves: slot "auto" plus the last 3 days kept as backups */
async function autosave(json, day, v) {   // v (v0.103): the game version that made this save, shown in the backups list
  try {
    await put('auto', { json, at: Date.now(), day, v });
    const list = (await get('backups')) || [];
    if (!list.length || list[list.length - 1].day !== day) {
      list.push({ json, at: Date.now(), day, v }); while (list.length > 3) list.shift();
      await put('backups', list);
    }
    return true;
  } catch (e) { try { localStorage.setItem('spaced-manifest-auto', JSON.stringify({ json, at: Date.now(), day })); return true; } catch (_) { return false; } }
}
async function loadAuto() {
  try { const v = await get('auto'); if (v) return v; } catch (e) {}
  try { const v = localStorage.getItem('spaced-manifest-auto'); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
async function backups() { try { return (await get('backups')) || []; } catch (e) { return []; } }
async function wipe() { try { await del('auto'); await del('backups'); } catch (e) {} try { localStorage.removeItem('spaced-manifest-auto'); } catch (e) {} }
function exportFile(json, name) {
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function importFile() {
  return new Promise((res, rej) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = () => { const f = i.files[0]; if (!f) return rej(new Error('No file')); const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(f); };
    i.click();
  });
}
root.STORE = { autosave, loadAuto, backups, wipe, exportFile, importFile, put, get, del };
})(window);
