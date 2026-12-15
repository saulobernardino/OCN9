/* ============================================================
   OCN9 — app.js
   Comportamento da página. Sem dependências.
   Blocos: tema · idioma · moodboard · modal · player.
   Cada bloco é isolado e sai sem erro se o markup dele não
   existir na página — assim o arquivo serve para as próximas
   páginas do projeto sem edição.
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_THEME = 'ocn9:theme';
  var STORAGE_LANG = 'ocn9:lang';

  /* Padrões da marca. O HTML já nasce com eles (lang="en",
     data-theme="dark"); estes valores são o mesmo par, para quando o
     JS precisa decidir sem uma escolha salva. */
  var DEFAULT_THEME = 'dark';
  var DEFAULT_LANG = 'en';

  /* localStorage falha em modo privado e em file:// em alguns
     navegadores. Nunca deixe isso derrubar a página. */
  function readStore(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      /* silencioso por projeto: a preferência só não persiste */
    }
  }

  /* ==========================================================
     TEMA
     Escuro (a UI negativa da marca) é o padrão, definido já no
     atributo data-theme do <html>. O botão troca e persiste.
     ========================================================== */
  var themeToggle = document.querySelector('[data-theme-toggle]');

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') || DEFAULT_THEME;
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeToggle) {
      themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
    }
    /* Os ícones são SVG: `el.hidden` só existe em HTMLElement, então
       o atributo precisa ser escrito na mão. */
    document.querySelectorAll('[data-theme-icon]').forEach(function (icon) {
      icon.toggleAttribute('hidden', icon.getAttribute('data-theme-icon') !== theme);
    });
    if (persist) writeStore(STORAGE_THEME, theme);
  }

  /* O padrão é DEFAULT_THEME, não o sistema operacional: a UI negativa
     é a aplicação padrão da marca, e a página é uma peça de marca antes
     de ser um documento. O visitante troca no botão e a escolha fica. */
  var savedTheme = readStore(STORAGE_THEME);
  applyTheme(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : DEFAULT_THEME, false);

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
    });
  }

  /* ==========================================================
     IDIOMA
     ========================================================== */
  var DICT = window.OCN9_I18N || {};

  /* Dicionário em vigor. O player escreve rótulos que o HTML não tem
     como carregar (o nome muda com o estado), e lê daqui. */
  var STRINGS = {};

  /* Preenchido pelo bloco do player, mais abaixo. setLang chama no
     fim: o dicionário acabou de reescrever os rótulos estáticos e os
     que dependem de estado precisam voltar. */
  var syncPlayer = null;

  function setLang(lang, persist) {
    var dict = DICT[lang] || DICT[DEFAULT_LANG] || {};
    STRINGS = dict;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var value = dict[el.dataset.i18n];
      if (value !== undefined) el.innerHTML = value;
    });
    /* Mesmo dicionário, outro destino: controle só com ícone leva o
       texto no atributo, não no conteúdo. */
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var value = dict[el.dataset.i18nAria];
      if (value !== undefined) el.setAttribute('aria-label', value);
    });
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    document.querySelectorAll('[data-lang]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    });
    if (syncPlayer) syncPlayer();
    if (persist) writeStore(STORAGE_LANG, lang);
  }

  document.querySelectorAll('[data-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setLang(btn.dataset.lang, true);
    });
  });

  var savedLang = readStore(STORAGE_LANG);
  setLang(savedLang === 'pt' || savedLang === 'en' ? savedLang : DEFAULT_LANG, false);

  /* ==========================================================
     MOODBOARD
     Monta a grade a partir da contagem de arquivos em
     assets/moodboard/. A altura provisória segura o layout da
     coluna até a imagem chegar; um arquivo que falte some.

     A imagem entra no DOM já montada, e não por `new Image()`:
     um <img loading="lazy"> fora do documento nunca entra no
     viewport, então o navegador adia o carregamento para sempre
     e nem load nem error disparam.
     ========================================================== */
  var moodboard = document.getElementById('moodboard-grid');

  if (moodboard) {
    var MOOD_HEIGHTS = [220, 240, 260, 230, 250, 235, 245, 225, 255, 240];

    MOOD_HEIGHTS.forEach(function (height, index) {
      var id = 'mood' + String(index + 1).padStart(2, '0');

      var item = document.createElement('div');
      item.className = 'moodboard__item';
      item.style.minHeight = height + 'px';

      var img = document.createElement('img');
      img.src = 'assets/moodboard/' + id + '.jpg';
      img.alt = 'Referência visual ' + id;
      img.loading = 'lazy';
      img.addEventListener('load', function () {
        item.style.minHeight = '';
      });
      img.addEventListener('error', function () {
        item.remove();
      });

      var caption = document.createElement('div');
      caption.className = 'moodboard__caption';
      caption.textContent = id;

      item.appendChild(img);
      item.appendChild(caption);
      moodboard.appendChild(item);
    });
  }

  /* ==========================================================
     MODAL
     Um só overlay serve letras e textos de contexto.
     Fecha no X, no fundo e no Esc; devolve o foco a quem abriu
     e prende o Tab dentro do diálogo enquanto está aberto.
     ========================================================== */
  var overlay = document.getElementById('modal');
  var modalTitle = document.getElementById('modalTitle');
  var modalBody = document.getElementById('modalBody');
  var modalClose = document.getElementById('modalClose');
  var modalBox = overlay ? overlay.querySelector('.modal') : null;
  var lastFocused = null;

  var FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

  function openModal(title, html, imageSrc) {
    if (!overlay) return;
    modalBox.classList.remove('modal--media');
    modalTitle.textContent = title;
    modalBody.innerHTML = html + (imageSrc
      ? '<img class="modal__image" src="' + imageSrc + '" alt="" onerror="this.remove()">'
      : '');
    modalBody.scrollTop = 0;
    lastFocused = document.activeElement;
    overlay.classList.add('is-open');
    document.body.classList.add('has-overlay');
    modalClose.focus();
  }

  function closeModal() {
    if (!overlay) return;
    overlay.classList.remove('is-open');
    document.body.classList.remove('has-overlay');
    /* Devolve o foco a quem abriu. Se não houver alvo focável — o modal
       foi aberto por script, por exemplo — tira o foco do botão que
       acabou de sumir, em vez de deixá-lo preso num elemento oculto. */
    if (lastFocused && typeof lastFocused.focus === 'function' && lastFocused !== document.body) {
      lastFocused.focus();
    } else {
      modalClose.blur();
    }
  }

  if (overlay) {
    modalClose.addEventListener('click', closeModal);

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });

    document.addEventListener('keydown', function (e) {
      if (!overlay.classList.contains('is-open')) return;

      if (e.key === 'Escape') {
        closeModal();
        return;
      }

      if (e.key !== 'Tab') return;

      var items = overlay.querySelectorAll(FOCUSABLE);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* --- Letras: o conteúdo já está no card, escondido --- */
  document.querySelectorAll('[data-lyrics]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var card = btn.closest('.track');
      if (!card) return;
      var body = card.querySelector('.track__lyrics');
      if (!body) return;
      var title = card.querySelector('.track__title').textContent.trim();
      var bpm = card.querySelector('.track__bpm');
      openModal(bpm ? title + '  ·  ' + bpm.textContent.trim() : title, body.innerHTML, null);
    });
  });

  /* --- Merch: clicar abre a imagem grande, com a legenda de título.
         A legenda é lida na hora do clique, já no idioma ativo. --- */
  document.querySelectorAll('[data-zoom]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var img = btn.querySelector('img');
      var caption = btn.closest('figure').querySelector('figcaption');
      if (!img) return;
      openModal(caption ? caption.textContent.trim() : '', '', null);
      var big = document.createElement('img');
      big.className = 'modal__photo';
      big.src = img.getAttribute('src');
      big.alt = img.alt;
      modalBody.appendChild(big);
      modalBox.classList.add('modal--media');
    });
  });

  /* --- Textos de contexto (botão "?") --- */
  var HELP = {
    arquetipos: {
      image: 'assets/help/arquetipos.jpg',
      pt: {
        title: 'Arquétipo',
        body:
          '<p class="modal__heading">Conceito</p>' +
          '<p class="modal__text">Arquétipos ajudam a moldar a personalidade de uma marca, criando uma conexão emocional com o público. São doze padrões narrativos — cada um com um desejo central e uma forma própria de falar.</p>' +
          '<p class="modal__heading">O arquétipo do Oil Can No. 9</p>' +
          '<p class="modal__text"><strong>Everyman — urbano.</strong> Desejo central: <strong>pertencimento</strong>. Fala de igual para igual, sem pose de estrela nem de gênio incompreendido. É a banda que ensaia depois do expediente e sabe disso.</p>' +
          '<p class="modal__heading">Exemplos de marcas com o arquétipo Everyman</p>' +
          '<p class="modal__text">Volkswagen, IKEA.</p>'
      },
      en: {
        title: 'Archetype',
        body:
          '<p class="modal__heading">Concept</p>' +
          '<p class="modal__text">Archetypes help shape a brand’s personality, creating an emotional connection with its audience. There are twelve narrative patterns — each with a core desire and a way of speaking of its own.</p>' +
          '<p class="modal__heading">Oil Can No. 9’s archetype</p>' +
          '<p class="modal__text"><strong>Everyman — urban.</strong> Core desire: <strong>belonging</strong>. Speaks as an equal — no rock-star pose, no misunderstood-genius act. It is the band that rehearses after work and knows it.</p>' +
          '<p class="modal__heading">Brands with the Everyman archetype</p>' +
          '<p class="modal__text">Volkswagen, IKEA.</p>'
      }
    }
  };

  document.querySelectorAll('[data-help]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var entry = HELP[btn.dataset.help];
      if (!entry) return;
      var lang = document.documentElement.lang === 'pt-BR' ? 'pt' : 'en';
      var content = entry[lang] || entry.pt;
      openModal(content.title, content.body, entry.image);
    });
  });

  /* ==========================================================
     PLAYER
     Um <audio> só, compartilhado. Isso resolve de graça o
     problema que quatro <audio controls> tinham: dois nunca
     tocam juntos porque só existe um elemento.

     A fila é lida do DOM, na ordem em que os cards estão —
     reordenar as faixas no HTML reordena o player junto, sem
     lista duplicada em lugar nenhum.

     Modo contínuo nasce DESLIGADO. Quem clica em uma faixa quer
     aquela faixa; quem quer o disco inteiro clica em "Tocar
     tudo", que liga o modo. O botão da barra troca a qualquer
     momento, e avançar/voltar na mão funciona dos dois jeitos —
     o modo só decide o que acontece quando a faixa acaba.
     ========================================================== */
  var dock = document.getElementById('player');
  var audio = document.getElementById('playerAudio');

  if (dock && audio) {
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-track][data-src]'));
    var titleEl = document.getElementById('playerTitle');
    var curEl = document.getElementById('playerCur');
    var durEl = document.getElementById('playerDur');
    var range = document.getElementById('playerRange');
    var queue = document.getElementById('playerQueue');
    var listEl = document.getElementById('playerList');
    var queueBtn = dock.querySelector('[data-p="queue"]');
    var mixBtn = dock.querySelector('[data-p="mix"]');
    var seqBtn = dock.querySelector('[data-p="seq"]');
    var mainBtn = dock.querySelector('[data-p="toggle"]');
    var playAllBtns = Array.prototype.slice.call(document.querySelectorAll('[data-play-all]'));

    var index = -1;        /* faixa carregada; -1 = player fechado */
    var sequential = false;
    var scrubbing = false;

    function t(key, fallback) {
      return STRINGS[key] !== undefined ? STRINGS[key] : fallback;
    }

    function nameOf(card) {
      var name = card.querySelector('.track__title').textContent.trim();
      /* Ensaio e pré-produção têm faixas de mesmo nome: na barra e na
         fila, a marca diz qual das duas está tocando. */
      return card.dataset.tag ? name + ' · ' + t(card.dataset.tag, '') : name;
    }

    /* Lista de faixas a que o card pertence (ensaios, pré-produção). */
    function groupOf(card) {
      var list = card.closest('[data-tracklist]');
      return list ? list.dataset.tracklist : '';
    }

    function bpmOf(card) {
      var el = card.querySelector('.track__bpm');
      return el ? el.textContent.trim() : '';
    }

    /* Duração só existe depois dos metadados; até lá, traço. */
    function clock(seconds) {
      if (!isFinite(seconds) || seconds < 0) return '—:—';
      var total = Math.floor(seconds);
      return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
    }

    var mixDialog = document.getElementById('mixDialog');
    var mixer = window.createOCN9Mixer && window.createOCN9Mixer(mixDialog, t, clock, setIcons);

    function openMix(card, trigger) {
      if (!mixer || !card || !mixer.has(card.dataset.slug)) return;
      audio.pause();
      setQueue(false);
      render();
      mixer.open(card.dataset.slug, nameOf(card), trigger);
    }

    function setIcons(scope, playing) {
      scope.querySelectorAll('[data-play-icon]').forEach(function (icon) {
        icon.toggleAttribute('hidden', icon.getAttribute('data-play-icon') !== (playing ? 'pause' : 'play'));
      });
    }

    /* Um único lugar desenha o estado — barra, cards e fila saem
       sempre da mesma leitura, então não têm como divergir. */
    function render() {
      var playing = index >= 0 && !audio.paused;

      cards.forEach(function (card, i) {
        var isCurrent = i === index;
        var btn = card.querySelector('[data-play]');
        var label = card.querySelector('[data-play-label]');
        var cardPlaying = isCurrent && playing;
        card.classList.toggle('is-current', isCurrent && index >= 0);
        if (btn) {
          btn.setAttribute('aria-pressed', String(cardPlaying));
          setIcons(btn, cardPlaying);
        }
        if (label) label.textContent = cardPlaying ? t('pause', 'Pause') : 'Play';
      });

      listEl.querySelectorAll('.player__item').forEach(function (item, i) {
        item.classList.toggle('is-current', i === index);
        /* O nome traz a marca traduzida: refaz a cada troca de idioma. */
        item.querySelector('.player__name').textContent = nameOf(cards[i]);
      });

      if (mainBtn) {
        setIcons(mainBtn, playing);
        mainBtn.setAttribute('aria-label', playing ? t('pPause', 'Pause') : t('pPlay', 'Play'));
      }
      if (seqBtn) seqBtn.setAttribute('aria-pressed', String(sequential));
      if (mixBtn) mixBtn.hidden = !mixer || index < 0 || !mixer.has(cards[index].dataset.slug);
      titleEl.textContent = index >= 0 ? nameOf(cards[index]) : '—';
    }

    syncPlayer = render;

    function progress() {
      var ratio = isFinite(audio.duration) && audio.duration ? audio.currentTime / audio.duration : 0;
      if (!scrubbing) range.value = String(Math.round(ratio * 1000));
      /* Propriedade custom, não estilo de estado: o CSS pinta o
         trecho já tocado a partir dela. */
      range.style.setProperty('--p', (ratio * 100).toFixed(2) + '%');
      curEl.textContent = clock(audio.currentTime);
    }

    function openDock() {
      if (!dock.hidden) return;
      dock.hidden = false;
      document.body.classList.add('has-player');
    }

    function closeDock() {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      index = -1;
      setQueue(false);
      dock.hidden = true;
      document.body.classList.remove('has-player');
      range.value = '0';
      range.style.setProperty('--p', '0%');
      curEl.textContent = '0:00';
      durEl.textContent = '0:00';
      render();
    }

    function load(i) {
      if (i < 0 || i >= cards.length) return;
      index = i;
      audio.src = cards[i].dataset.src;
      durEl.textContent = '—:—';
      curEl.textContent = '0:00';
      range.value = '0';
      range.style.setProperty('--p', '0%');
      announce();
    }

    /* play() pode ser recusado (política de autoplay). Se for, o
       estado tem de voltar a "pausado" em vez de mentir. */
    function start() {
      if (mixer && mixDialog.open) return;
      openDock();
      var attempt = audio.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
      render();
    }

    function toggle() {
      if (index < 0) return;
      if (audio.paused) start();
      else { audio.pause(); render(); }
    }

    function step(delta) {
      if (index < 0 || (mixer && mixDialog.open)) return;
      /* Convenção de tocador: "anterior" no meio da faixa volta ao
         começo dela, e só na cabeça é que pula para a de trás. */
      if (delta < 0 && audio.currentTime > 3) {
        audio.currentTime = 0;
        return;
      }
      load((index + delta + cards.length) % cards.length);
      start();
    }

    function setQueue(open) {
      queue.hidden = !open;
      if (queueBtn) queueBtn.setAttribute('aria-expanded', String(open));
    }

    /* Integração com as teclas de mídia e a tela de bloqueio. */
    function announce() {
      if (!('mediaSession' in navigator) || index < 0) return;
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: nameOf(cards[index]),
        artist: 'Oil Can No. 9',
        album: t(cards[index].dataset.album || 'slPre', 'Pre-production')
      });
    }

    /* ---- fila ---- */
    cards.forEach(function (card, i) {
      var item = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'player__item';

      var n = document.createElement('span');
      n.className = 'player__index';
      n.textContent = String(i + 1).padStart(2, '0');

      var name = document.createElement('span');
      name.className = 'player__name';
      name.textContent = nameOf(card);

      var meta = document.createElement('span');
      meta.className = 'player__meta';
      meta.textContent = bpmOf(card);

      btn.appendChild(n);
      btn.appendChild(name);
      btn.appendChild(meta);
      btn.addEventListener('click', function () {
        load(i);
        start();
        /* Escolher na fila é pedir para ver a faixa: o card também
           é onde estão letra e downloads — e a fila estava por cima
           dele. */
        setQueue(false);
        card.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });

      item.appendChild(btn);
      listEl.appendChild(item);
    });

    /* ---- gatilhos ---- */
    cards.forEach(function (card, i) {
      var cardMixBtn = card.querySelector('[data-open-mix]');
      if (cardMixBtn && mixer && mixer.has(card.dataset.slug)) {
        cardMixBtn.hidden = false;
        cardMixBtn.addEventListener('click', function () { openMix(card, cardMixBtn); });
      }
      var btn = card.querySelector('[data-play]');
      if (!btn) return;
      btn.addEventListener('click', function () {
        if (i === index) { toggle(); return; }
        /* Tocar uma faixa é pedir uma faixa: o modo contínuo não
           liga sozinho aqui. */
        load(i);
        start();
      });
    });

    /* Cada "Tocar tudo" toca a própria lista, do primeiro card dela
       até o último; o modo contínuo para no fim da lista. */
    playAllBtns.forEach(function (btn) {
      var group = btn.dataset.playAll;
      var first = -1;
      var count = 0;
      cards.forEach(function (card, i) {
        if (groupOf(card) !== group) return;
        if (first < 0) first = i;
        count++;
      });
      var countEl = btn.querySelector('[data-play-all-count]');
      if (countEl) countEl.textContent = String(count);
      btn.hidden = count === 0;
      btn.addEventListener('click', function () {
        sequential = true;
        load(first);
        start();
      });
    });

    dock.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-p]');
      if (!btn) return;
      var action = btn.dataset.p;
      if (action === 'toggle') toggle();
      else if (action === 'next') step(1);
      else if (action === 'prev') step(-1);
      else if (action === 'close') closeDock();
      else if (action === 'queue') setQueue(queue.hidden);
      else if (action === 'mix') openMix(cards[index], btn);
      else if (action === 'seq') {
        sequential = !sequential;
        render();
      }
    });

    /* A fila cobre conteúdo: fecha ao clicar fora e no Esc. */
    document.addEventListener('click', function (e) {
      if (!queue.hidden && !dock.contains(e.target)) setQueue(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !queue.hidden) {
        setQueue(false);
        if (queueBtn) queueBtn.focus();
      }
    });

    range.addEventListener('pointerdown', function () { scrubbing = true; });
    range.addEventListener('input', function () {
      var ratio = Number(range.value) / 1000;
      range.style.setProperty('--p', (ratio * 100).toFixed(2) + '%');
      if (isFinite(audio.duration)) curEl.textContent = clock(ratio * audio.duration);
    });
    range.addEventListener('change', function () {
      if (isFinite(audio.duration)) audio.currentTime = (Number(range.value) / 1000) * audio.duration;
      scrubbing = false;
    });

    audio.addEventListener('loadedmetadata', function () { durEl.textContent = clock(audio.duration); });
    audio.addEventListener('timeupdate', progress);
    audio.addEventListener('play', render);
    audio.addEventListener('pause', render);

    audio.addEventListener('ended', function () {
      var hasNext = index < cards.length - 1 && groupOf(cards[index + 1]) === groupOf(cards[index]);
      if (sequential && hasNext && !(mixer && mixDialog.open)) {
        load(index + 1);
        start();
      } else {
        render();
      }
    });

    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('previoustrack', function () { step(-1); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { step(1); });
    }

    /* setLang roda antes deste bloco existir, então a primeira
       pintura dos rótulos de estado acontece aqui. */
    render();
  }
})();
