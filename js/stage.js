/* ============================================================
   OCN9 — stage.js
   Fundo de show (telão): prévias em vídeo e downloads.
   Os arquivos de 1080p ficam em assets/stage/; as prévias leves
   (960×540) em assets/stage/previa/. Texto vem do dicionário.
   ============================================================ */
(function () {
  'use strict';

  const dialog = document.getElementById('stageDialog');
  if (!dialog || !dialog.showModal) return;

  const DIR = 'assets/stage/';
  const BGS = [
    { id: 'vermelho', file: 'stageFileRed' },
    { id: 'petroleo', file: 'stageFileBlue' }
  ];
  const MARKS = [
    { id: '', label: 'stageOil' },
    { id: 'logo', label: 'stageLogo' },
    { id: 'simbolo', label: 'stageSymbol' }
  ];
  /* Tamanho em MB, para a lista de downloads. */
  const SIZES = {
    'vermelho-': 36, 'vermelho-logo': 51, 'vermelho-simbolo': 53,
    'petroleo-': 32, 'petroleo-logo': 46, 'petroleo-simbolo': 47
  };

  const video = dialog.querySelector('[data-stage-video]');
  const title = dialog.querySelector('[data-stage-title]');
  const get = dialog.querySelector('[data-stage-get]');
  const list = dialog.querySelector('[data-stage-files]');
  const panes = dialog.querySelectorAll('[data-stage-pane]');
  const state = { bg: 'vermelho', mark: '', pane: 'preview' };

  const strings = () => {
    const dict = window.OCN9_I18N || {};
    return document.documentElement.lang === 'pt-BR' ? dict.pt || {} : dict.en || {};
  };
  const slug = (bg, mark) => bg + '-oil-preto' + (mark ? '_' + mark : '');
  const full = (bg, mark) => DIR + 'OCN9-telao-30s-1080p_' + slug(bg, mark) + '.mp4';
  const preview = (bg, mark) => DIR + 'previa/previa_' + slug(bg, mark) + '.mp4';

  function syncPreview() {
    dialog.querySelectorAll('[data-stage-bg]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.stageBg === state.bg));
    });
    dialog.querySelectorAll('[data-stage-mark]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.stageMark === state.mark));
    });
    const src = preview(state.bg, state.mark);
    if (!video.src.endsWith(src)) {
      video.src = src;
      video.play().catch(() => {});
    }
    get.href = full(state.bg, state.mark);
  }

  function renderFiles(target) {
    target = target || list;
    if (!target) return;
    const t = strings();
    target.innerHTML = '';
    BGS.forEach(bg => {
      const group = document.createElement('li');
      group.className = 'stage__file-group';
      const head = document.createElement('p');
      head.className = 'stage__file-head';
      head.textContent = t[bg.file] || '';
      group.appendChild(head);
      MARKS.forEach(mark => {
        const a = document.createElement('a');
        a.className = 'btn stage__file';
        a.href = full(bg.id, mark.id);
        a.setAttribute('download', '');
        a.innerHTML = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><use href="#ph-download-simple"/></svg>';
        const name = document.createElement('span');
        name.textContent = t[mark.label] || '';
        const size = document.createElement('span');
        size.className = 'stage__size';
        size.textContent = SIZES[bg.id + '-' + mark.id] + ' MB';
        a.append(name, size);
        group.appendChild(a);
      });
      target.appendChild(group);
    });
  }

  function show(pane) {
    state.pane = pane;
    const t = strings();
    title.textContent = pane === 'preview' ? t.stageTitlePreview : t.stageTitleDownload;
    panes.forEach(el => { el.hidden = el.dataset.stagePane !== pane; });
    if (pane === 'preview') syncPreview();
    else { video.pause(); renderFiles(); }
  }

  document.querySelectorAll('[data-stage-open]').forEach(btn => {
    btn.addEventListener('click', () => {
      show(btn.dataset.stageOpen);
      dialog.showModal();
    });
  });

  dialog.addEventListener('click', event => {
    const bg = event.target.closest('[data-stage-bg]');
    const mark = event.target.closest('[data-stage-mark]');
    if (bg) { state.bg = bg.dataset.stageBg; syncPreview(); }
    if (mark) { state.mark = mark.dataset.stageMark; syncPreview(); }
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', () => video.pause());

  /* A lista de downloads também mora direto na vista Fundo de show. */
  const inline = document.querySelector('[data-stage-files-inline]');
  renderFiles(inline);

  /* Troca de idioma: o título e as listas são escritos aqui, então
     precisam ser refeitos. */
  document.querySelectorAll('[data-lang]').forEach(btn => {
    btn.addEventListener('click', () => {
      renderFiles(inline);
      if (dialog.open) show(state.pane);
    });
  });
})();
