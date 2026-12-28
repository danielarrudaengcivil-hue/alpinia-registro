// usado pela página e pelo sw.js: guarda pequena no aparelho e conversa com o Google
const SERVIDOR = 'https://script.google.com/macros/s/AKfycbypjYjacg4BwhRZ1D4gCuqzOvPGTGj7NmGskjmg4qBl4HAB4TMPK4kcT4ovBysW3CCZRQ/exec';
const guarda = (() => {
  const abre = () => new Promise((ok, no) => { const r = indexedDB.open('alpinia-adm', 1); r.onupgradeneeded = () => r.result.createObjectStore('g'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const faz = async (modo, f) => { const b = await abre(); try { return await new Promise((ok, no) => { const t = b.transaction('g', modo), r = f(t.objectStore('g')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { b.close(); } };
  return { le: k => faz('readonly', s => s.get(k)), poe: (k, v) => faz('readwrite', s => s.put(v, k)), tira: k => faz('readwrite', s => s.delete(k)) };
})();
async function pede(d, prazo) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), prazo || 30000);
  let r;
  try { r = await (await fetch(SERVIDOR, { method: 'POST', body: JSON.stringify(d), signal: c.signal })).json(); }
  catch { throw new Error('Sem resposta. Confira a internet e tente de novo.'); }
  finally { clearTimeout(t); }
  if (!r.ok) throw new Error(r.erro || 'Não deu certo. Tente de novo.');
  return r;
}
const NOMES = { not: 'Nova notificação registrada', man: 'Nova manutenção registrada', feito: 'Serviço concluído' };
const nomeia = e => (e.u ? 'Urgente: ' + NOMES[e.t].charAt(0).toLowerCase() + NOMES[e.t].slice(1) : NOMES[e.t]) || 'Novo registro no Alpínia';
const onde = e => [e.l, e.p && 'por ' + e.p].filter(Boolean).join(' · '); // local e primeiro nome de quem registrou
