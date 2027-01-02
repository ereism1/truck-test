/* O que só existe no app: instalar, botão Voltar do Android, vibração e jogo sem internet.
   Este arquivo só entra na versão de celular; na página do Claude ele não é carregado. */
{
  const $ = id => document.getElementById(id);
  const nativo = !!window.Capacitor?.isNativePlatform?.();
  const instalado = nativo || matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  $('legal').hidden = false;

  /* vibração */
  const FORCA = { carta: 12, truco: [30, 40, 60], tique: 18, ganha: [40, 50, 40, 50, 90] };
  if (nativo || (navigator.vibrate && matchMedia('(pointer:coarse)').matches)) {
    $('l-vibra').hidden = false;
    const H = nativo && window.capacitorExports?.registerPlugin('Haptics');
    addEventListener('truco:lance', e => {
      const f = FORCA[e.detail]; if (!f) return;
      try { if (H) (e.detail === 'carta' || e.detail === 'tique' ? H.impact({ style: 'LIGHT' }) : H.vibrate({ duration: e.detail === 'ganha' ? 350 : 160 })).catch(() => { }); else navigator.vibrate(f); } catch { }
    });
  }

  /* botão Voltar do Android: fecha a janela aberta, depois vai pro menu, depois sai */
  if (nativo) {
    const App = window.capacitorExports.registerPlugin('App');
    App.addListener('backButton', () => {
      const d = [...document.querySelectorAll('dialog[open]')].at(-1);
      if (d) d.close(); else if (!$('jogo').hidden) $('b-menu').click(); else if (!$('online').hidden) document.querySelector('#online .volta').click(); else App.exitApp();
    });
  }

  /* instalar pelo navegador */
  if (!instalado) {
    let pedido = null;
    const b = document.createElement('button'); b.className = 'canto'; b.id = 'm-instala'; b.textContent = 'Instalar no celular'; b.hidden = !iphone;
    $('m-ajusta').before(b);
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; b.hidden = false; });
    addEventListener('appinstalled', () => { b.hidden = true; });
    $('x-instala').addEventListener('click', () => $('d-instala').close());
    b.addEventListener('click', async () => { if (pedido) { pedido.prompt(); const r = await pedido.userChoice; pedido = null; if (r.outcome === 'accepted') b.hidden = true; } else $('d-instala').showModal(); });
  }

  if (!nativo && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
}
