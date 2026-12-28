/* ============================================================
   ObraIA · monitoramento de visitas e cliques
   ------------------------------------------------------------
   ÚNICO LUGAR PARA CONFIGURAR: cole os códigos entre as aspas.
   Enquanto os dois estiverem vazios, nada é medido e o aviso
   de cookies não aparece.
   ============================================================ */
const OBRAIA_CONFIG = {
  GA4_ID: 'G-KKXS1NLZ9Y',          // Google Analytics 4: começa com "G-"
  META_PIXEL_ID: '1220754070359943'  // Pixel da Meta: só números (15 ou 16 dígitos)
};

/* ============================================================
   Daqui para baixo não precisa mexer.
   - Google Analytics e Pixel só ligam depois que a pessoa toca
     em "Aceitar" no aviso de cookies (LGPD).
   - Não coleta nome, e-mail nem telefone: só páginas vistas,
     de onde a pessoa veio (inclusive links com UTM) e cliques.
   ============================================================ */
(function () {
  'use strict';
  var CHAVE = 'obraia_cookies';
  var ligado = !!(OBRAIA_CONFIG.GA4_ID || OBRAIA_CONFIG.META_PIXEL_ID);
  var ativo = false;

  function ler() { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } }
  function gravar(v) { try { v ? localStorage.setItem(CHAVE, v) : localStorage.removeItem(CHAVE); } catch (e) {} }

  // Nome do produto de cada página, usado nos relatórios
  var PAGINAS = {
    'motor-de-conteudo': 'Motor de Conteúdo', 'curso-claude': 'Curso Claude', 'curso-chatgpt': 'Curso ChatGPT', 'curso-n8n': 'Curso n8n',
    'combo-dominante-ia': 'Combo Dominante da IA', 'obraia': 'ObraIA', 'links': 'Link na bio'
  };
  function pagina(caminho) {
    var p = (caminho || location.pathname).split('/').pop().replace(/\.html$/, '');
    return PAGINAS[p] || 'Página inicial';
  }

  /* ---------- Levar a origem da visita até o pagamento ---------- */
  // Quem chega por um anúncio traz "etiquetas" no endereço (utm_...). Só elas são copiadas
  // para o link da Kiwify, que assim mostra de onde veio cada venda.
  // Não usa cookie nem guarda nada no aparelho, por isso não depende do aviso.
  var ETIQUETAS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'src', 'sck'];
  function levarOrigem(a) {
    try {
      var destino = new URL(a.href);
      if (destino.hostname !== 'pay.kiwify.com.br') return;
      var chegada = new URLSearchParams(location.search), mudou = false;
      ETIQUETAS.forEach(function (nome) {
        var valor = chegada.get(nome);
        if (valor && !destino.searchParams.has(nome)) { destino.searchParams.set(nome, valor); mudou = true; }
      });
      if (mudou) a.href = destino.toString();
    } catch (e) {}
  }
  function marcarLinks() { Array.prototype.forEach.call(document.querySelectorAll('a[href*="pay.kiwify.com.br"]'), levarOrigem); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', marcarLinks); else marcarLinks();

  /* ---------- Ligar Google Analytics e Pixel ---------- */
  function ligarGA4() {
    if (!OBRAIA_CONFIG.GA4_ID) return;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(OBRAIA_CONFIG.GA4_ID);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', OBRAIA_CONFIG.GA4_ID);
  }
  function ligarPixel() {
    if (!OBRAIA_CONFIG.META_PIXEL_ID) return;
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = true; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', OBRAIA_CONFIG.META_PIXEL_ID);
    fbq('track', 'PageView');
    // Páginas de produto contam como "viu o produto", que ajuda o anúncio a achar interessados
    var nome = pagina();
    if (nome !== 'Página inicial' && nome !== 'Link na bio') fbq('track', 'ViewContent', { content_name: nome });
  }
  function ligar() {
    if (ativo || !ligado) return;
    ativo = true; ligarGA4(); ligarPixel();
  }

  /* ---------- Enviar um acontecimento para os dois ---------- */
  // ga: nome no Google Analytics; px: [tipo, nome] no Pixel ('track' = evento padrão, 'trackCustom' = próprio)
  function evento(ga, dados, px) {
    if (!ativo) return;
    dados = dados || {};
    dados.pagina = pagina();
    if (window.gtag && OBRAIA_CONFIG.GA4_ID) gtag('event', ga, dados);
    if (window.fbq && px) fbq(px[0], px[1], { content_name: dados.produto || dados.mentoria || dados.destino || dados.pagina });
  }

  /* ---------- O que cada clique significa ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button');
    if (!el) return;
    var href = el.getAttribute('href') || '';
    var mentoria = el.getAttribute('data-mentoria');
    if (mentoria) return evento('abriu_questionario', { mentoria: 'Mentoria ' + mentoria }, ['trackCustom', 'AbriuQuestionario']);
    // Só o Analytics: o "início de compra" do Pixel é enviado pela própria Kiwify ao abrir o pagamento (senão conta em dobro).
    if (/pay\.kiwify\.com\.br/.test(href)) return evento('begin_checkout', { produto: pagina(), link: href });
    if (/wa\.me|whatsapp/.test(href)) return evento('clique_whatsapp', {}, ['track', 'Contact']);
    if (/instagram\.com/.test(href)) return evento('clique_instagram', {}, ['trackCustom', 'CliqueInstagram']);
    var interno = /^(index|links|obraia|combo-dominante-ia|curso-[a-z0-9]+)\.html/.exec(href);
    if (interno) return evento(pagina() === 'Link na bio' ? 'clique_bio' : 'clique_produto', { destino: href.indexOf('mentoria=') > -1 ? 'Mentoria ' + href.split('mentoria=')[1] : pagina(interno[1]) });
  }, true);

  // Questionário enviado (a página inicial avisa quando dá certo)
  window.addEventListener('obraia:lead', function (e) {
    evento('generate_lead', { mentoria: 'Mentoria ' + ((e.detail && e.detail.tipo) || '') }, ['track', 'Lead']);
  });

  /* ---------- Aviso de cookies (LGPD) ---------- */
  function aviso() {
    if (document.getElementById('obraia-cookies')) return;
    var css = document.createElement('style');
    css.textContent =
      '#obraia-cookies{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;max-width:560px;margin:0 auto;' +
      'background:rgba(22,22,21,.97);color:#F2F0EB;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:16px 18px;' +
      'font:14.5px/1.5 "Instrument Sans",system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.45);display:grid;gap:12px}' +
      '#obraia-cookies p{margin:0;color:#D6D3CC}#obraia-cookies a{color:#F2F0EB;text-decoration:underline;text-underline-offset:2px}' +
      '#obraia-cookies .bt{display:flex;gap:8px;justify-content:flex-end}' +
      '#obraia-cookies button{font:600 14px "Instrument Sans",system-ui,sans-serif;border-radius:999px;padding:10px 18px;cursor:pointer;border:1px solid rgba(255,255,255,.25);background:transparent;color:#F2F0EB}' +
      '#obraia-cookies button.sim{background:#F2843A;border-color:#F2843A;color:#141412}' +
      '@media (max-width:420px){#obraia-cookies .bt button{flex:1}}';
    document.head.appendChild(css);
    var barra = document.createElement('div');
    barra.id = 'obraia-cookies';
    barra.setAttribute('role', 'dialog');
    barra.setAttribute('aria-label', 'Aviso de cookies');
    barra.innerHTML =
      '<p>Uso cookies para saber como as pessoas chegam ao site e o que mais interessa, e para mostrar anúncios a quem já conhece o meu trabalho. ' +
      'Você pode recusar e usar o site normalmente. <a href="privacidade.html">Saiba mais</a></p>' +
      '<div class="bt"><button type="button" data-escolha="recusado">Recusar</button><button type="button" class="sim" data-escolha="aceito">Aceitar</button></div>';
    barra.addEventListener('click', function (e) {
      var b = e.target.closest('[data-escolha]');
      if (!b) return;
      var antes = ler();
      gravar(b.getAttribute('data-escolha'));
      barra.remove();
      if (b.getAttribute('data-escolha') === 'aceito') ligar();
      else if (antes === 'aceito') location.reload(); // desliga o que já estava rodando
    });
    document.body.appendChild(barra);
  }

  function iniciar() {
    if (!ligado) return;
    var escolha = ler();
    if (escolha === 'aceito') ligar();
    else if (!escolha) aviso();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  // Usado pelo botão "Mudar minha escolha" na página de privacidade
  window.ObraIA = {
    preferencias: function () { if (ligado) aviso(); },
    escolha: function () { return ler(); },
    configurado: ligado
  };
})();
