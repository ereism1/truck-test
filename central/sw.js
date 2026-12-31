/* O truco morava aqui na raiz e guardava uma cópia de si mesmo pra jogar sem internet.
   Este arquivo só tira essa cópia velha de quem já tinha aberto o jogo, e depois sai de cena. O truco tem o dele em /truco/. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const raiz = self.registration.scope;
  for (const nome of await caches.keys()) if (nome.startsWith('truco-') && await (await caches.open(nome)).match(raiz)) await caches.delete(nome);
  await self.clients.claim();
  const abas = await self.clients.matchAll({ type: 'window' });
  await self.registration.unregister();
  for (const a of abas) if (!a.url.startsWith(raiz + 'truco/')) a.navigate(a.url).catch(() => { });
})()));
