/* ============================================================
   OCN9 — nav.js
   Menu lateral e vistas. Uma vista por vez, escolhida pelo hash
   (#ensaios, #demos…); sem hash ou com hash desconhecido, abre
   o Início. Abaixo de 960px o menu vira gaveta.
   Também: copiar código de cor com um clique ([data-copy]).
   ============================================================ */
(function () {
  'use strict';

  var views = Array.prototype.slice.call(document.querySelectorAll('[data-view]'));
  if (!views.length) return;

  var links = Array.prototype.slice.call(document.querySelectorAll('[data-nav]'));
  var sidebar = document.getElementById('sidebar');
  var openBtn = document.querySelector('[data-nav-open]');
  var scrim = document.querySelector('.scrim');
  var content = document.getElementById('main');
  var HOME = 'inicio';

  function route() {
    var id = decodeURIComponent(location.hash.slice(1));
    var found = views.some(function (v) { return v.dataset.view === id; });
    return found ? id : HOME;
  }

  function show(focus) {
    var id = route();
    views.forEach(function (v) { v.hidden = v.dataset.view !== id; });
    links.forEach(function (a) {
      if (a.dataset.nav === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    setDrawer(false);
    if (focus && content) content.focus({ preventScroll: true });
  }

  /* --- gaveta (celular e tablet) --- */
  function setDrawer(open) {
    document.body.classList.toggle('has-drawer', open);
    if (scrim) scrim.hidden = !open;
    if (openBtn) openBtn.setAttribute('aria-expanded', String(open));
  }

  if (openBtn) openBtn.addEventListener('click', function () { setDrawer(true); });
  document.querySelectorAll('[data-nav-close]').forEach(function (el) {
    el.addEventListener('click', function () { setDrawer(false); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('has-drawer')) {
      setDrawer(false);
      if (openBtn) openBtn.focus();
    }
  });

  window.addEventListener('hashchange', function () { show(true); });
  show(false);

  /* --- copiar código de cor --- */
  var toast = document.querySelector('[data-toast]');
  var toastTimer = 0;

  function say(text) {
    if (!toast) return;
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 1600);
  }

  function copied() {
    var dict = window.OCN9_I18N || {};
    var lang = document.documentElement.lang === 'pt-BR' ? 'pt' : 'en';
    return (dict[lang] && dict[lang].copied) || 'Copied';
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    /* file:// e http sem TLS: o caminho antigo ainda funciona. */
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      area.remove();
      if (ok) resolve(); else reject();
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-copy]');
    if (!btn) return;
    var value = btn.dataset.copy;
    copyText(value).then(function () {
      say(copied() + ' · ' + value);
      btn.classList.add('is-copied');
      setTimeout(function () { btn.classList.remove('is-copied'); }, 1200);
    }, function () { say(value); });
  });
})();
