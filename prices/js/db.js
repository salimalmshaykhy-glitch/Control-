// التخزين على الجهاز في IndexedDB: سجل واحد فيه كل الحالة.
import { emptyState } from './core.js?v=7';

const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('arkhas', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
let conn;
const db = () => (conn ||= open().catch((e) => { conn = null; throw e; }));

export async function load() {
  const d = await db();
  const s = await new Promise((ok, no) => {
    const q = d.transaction('kv').objectStore('kv').get('state');
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
  const e = emptyState();
  return s ? { ...e, ...s, settings: { ...e.settings, ...s.settings } } : e;
}

export async function save(state) {
  state.rev = Date.now();
  const copy = structuredClone(state);
  const d = await db();
  await new Promise((ok, no) => {
    const t = d.transaction('kv', 'readwrite');
    t.objectStore('kv').put(copy, 'state');
    t.oncomplete = ok;
    t.onerror = t.onabort = () => no(t.error);
  });
}
