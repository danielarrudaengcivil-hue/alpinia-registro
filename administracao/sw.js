importScripts('base.js');
let troca = false; // só recarrega quem já estava com uma versão anterior, nunca a primeira instalação
self.addEventListener('install', () => { troca = !!self.registration.active; self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  if (troca) for (const c of await self.clients.matchAll({ type: 'window' })) if (c.url.startsWith(self.registration.scope)) c.navigate(c.url).catch(() => {});
})()));
// a página é sempre conferida no servidor: sem isso o iPhone pode abrir a versão guardada
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).catch(() => fetch(e.request))); });

// o aviso chega vazio; o tipo e a contagem vêm do Google. Sem resposta em 5 segundos, mostra o aviso assim mesmo:
// o iPhone cancela a permissão de quem recebe um aviso e não mostra nada
self.addEventListener('push', e => e.waitUntil((async () => {
  let titulo = 'Novo registro no Alpínia', n = 1, quem = '', marca = String(Date.now());
  const visto = await guarda.le('visto').catch(() => 0) || 0;
  try {
    const r = await pede({ aviso: 'resumo', chave: await guarda.le('chave') }, 5000), u = r.eventos[r.eventos.length - 1];
    n = Math.max(0, r.seq - visto);
    if (n && u) { titulo = nomeia(u); quem = onde(u); } else titulo = 'Os avisos estão funcionando';
  } catch { n = (await guarda.le('conta').catch(() => 0) || 0) + 1; }
  await guarda.poe('conta', n).catch(() => {});
  await self.registration.showNotification(titulo, { body: [quem, n > 1 ? n + ' registros novos. Toque para ver.' : quem ? '' : 'Toque para ver.'].filter(Boolean).join('\n'), icon: 'natal-192.png', tag: marca, lang: 'pt-BR' });
  if (navigator.setAppBadge) await (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage('novo');
})()));

self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const c = (await self.clients.matchAll({ type: 'window' })).find(x => x.url.startsWith(self.registration.scope));
  return c ? c.focus() : self.clients.openWindow('./');
})()); });

// o serviço de entrega às vezes troca o endereço do aparelho
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => {
  const pub = await guarda.le('pub'), chave = await guarda.le('chave'); if (!pub || !chave) return;
  const s = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pub });
  await pede({ aviso: 'ligar', chave, endereco: s.endpoint, antigo: e.oldSubscription && e.oldSubscription.endpoint });
})()));
