/* ==========================================================================
   NIKI SOFTWARE — interacciones
   ========================================================================== */

(() => {
  'use strict';

  // Le avisa al CSS que este script corrió: sin esto, la red de seguridad de [data-reveal] muestra todo a los 3 s.
  document.documentElement.classList.add('js-ready');

  // Cada función corre aislada: si una falla, el resto de la página sigue funcionando.
  const safe = (name, fn) => {
    try { fn(); } catch (err) { console.error(`[niki] ${name}:`, err); }
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* -------------------- REVEAL AL SCROLLEAR -------------------- */
  // Va primero: es lo que vuelve visible el contenido.
  safe('reveal', () => {
    const revealEls = $$('[data-reveal]');
    // Escalonado: los hermanos dentro de una misma grilla entran de a uno.
    $$('.projects, .pay, .contact-cards, .stats').forEach(group => {
      $$('[data-reveal], li', group).forEach((el, i) => el.style.setProperty('--d', `${i * 0.09}s`));
    });
    // Terminada la entrada se quita el retardo escalonado, para que hover, imán y tilt respondan al instante.
    const settle = el => setTimeout(() => el.classList.add('revealed'), 1700);
    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach(el => el.classList.add('in', 'revealed'));
    } else {
      const io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          e.target.classList.add('in');
          settle(e.target);
          io.unobserve(e.target);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      revealEls.forEach(el => io.observe(el));
    }

    /* Escenas con secuencia propia (sin data-reveal: un transform en el contenedor rompe el mix-blend). */
    const playEls = $$('[data-play]');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      playEls.forEach(el => el.classList.add('in'));
    } else {
      const po = new IntersectionObserver(entries => {
        entries.forEach(e => {
          // Entra (>= 25 % visible): arranca la secuencia. Sale por completo: se rearma para la próxima vez.
          if (e.intersectionRatio >= 0.25) e.target.classList.add('in');
          else if (!e.isIntersecting) e.target.classList.remove('in');
        });
      }, { threshold: [0, 0.25] });
      playEls.forEach(el => po.observe(el));
    }
  });

  /* -------------------- NAV + PROGRESO -------------------- */
  safe('nav', () => {
    const nav = $('#nav');
    const navToggle = $('#navToggle');
    const navLinks = $('#navLinks');
    const progress = $('.progress');

    const setMenu = open => {
      navLinks.classList.toggle('open', open);
      nav.classList.toggle('menu-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    };
    navToggle.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
    $$('a', navLinks).forEach(a => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        nav.classList.toggle('scrolled', y > 30);
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();

    /* Link activo */
    const sections = $$('main section[id]').filter(s => $(`a[href="#${s.id}"]`, navLinks));
    if (sections.length && 'IntersectionObserver' in window) {
      const spy = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          $$('a', navLinks).forEach(a => a.removeAttribute('aria-current'));
          const link = $(`a[href="#${e.target.id}"]`, navLinks);
          if (link) link.setAttribute('aria-current', 'true');
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      sections.forEach(s => spy.observe(s));
    }
  });

  /* -------------------- AÑO -------------------- */
  safe('año', () => {
    const yearEl = $('#year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  });

  /* -------------------- SLIDESHOW ABOUT -------------------- */
  safe('aboutSlider', () => {
    const imgs = $$('.photo-stack img');
    if (imgs.length < 2) return;
    let idx = 0;
    imgs[0].classList.add('is-active');
    if (reduceMotion) return;
    setInterval(() => {
      imgs[idx].classList.remove('is-active');
      idx = (idx + 1) % imgs.length;
      imgs[idx].classList.add('is-active');
    }, 4000);
  });

  /* -------------------- CONTADORES -------------------- */
  safe('contadores', () => {
    const counters = $$('[data-count]');
    const runCounter = el => {
      const end = Number(el.dataset.count);
      const prefix = el.dataset.prefix || '';
      const suffix = el.dataset.suffix || '';
      if (reduceMotion) { el.textContent = `${prefix}${end}${suffix}`; return; }
      const t0 = performance.now();
      const dur = 1400;
      const step = now => {
        const k = Math.min((now - t0) / dur, 1);
        const eased = 1 - Math.pow(1 - k, 4);
        el.textContent = `${prefix}${Math.round(end * eased)}${suffix}`;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if ('IntersectionObserver' in window) {
      const co = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          runCounter(e.target);
          co.unobserve(e.target);
        });
      }, { threshold: 0.6 });
      counters.forEach(el => co.observe(el));
    }
  });

  /* -------------------- CARRUSELES INFINITOS -------------------- */
  // La animación corre de 0 a -50 %, así que la pista es: [juegos] + [los mismos juegos clonados].
  // Se repite el juego tantas veces como haga falta para que cada mitad cubra la pantalla; si no, en monitores
  // anchos (2560 px o más) queda un hueco vacío a la derecha. La duración se escala para mantener la velocidad.
  safe('carruseles', () => {
    const tracks = $$('.reel-track, .band-track');
    const base = new Map(tracks.map(t => [t, {
      nodes: Array.from(t.children),
      dur: parseFloat(getComputedStyle(t).animationDuration) || 60
    }]));
    const asClone = node => {
      const clone = node.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      $$('img', clone).forEach(img => { img.alt = ''; });
      return clone;
    };
    let builtFor = 0;
    const build = () => {
      builtFor = window.innerWidth;
      tracks.forEach(track => {
        const { nodes, dur } = base.get(track);
        track.replaceChildren(...nodes);
        const pitch = track.scrollWidth; // un juego, con el hueco final incluido (ver padding-right en el CSS)
        const copies = reduceMotion || !pitch ? 1 : Math.max(1, Math.ceil(window.innerWidth / pitch));
        const half = [...nodes];
        for (let c = 1; c < copies; c++) nodes.forEach(n => half.push(asClone(n)));
        track.replaceChildren(...half, ...half.map(asClone));
        track.style.animationDuration = `${(dur * copies).toFixed(1)}s`;
      });
    };
    build();
    // Las medidas de la banda dependen de la tipografía: se recalcula cuando termina de cargar.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    let timer;
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { if (window.innerWidth > builtFor) build(); }, 200);
    });
  });

  /* -------------------- TILT + LUZ QUE SIGUE AL PUNTERO -------------------- */
  safe('tilt', () => {
    if (!finePointer || reduceMotion) return;
    $$('.tilt').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.classList.add('is-tilting');
        card.style.setProperty('--ry', `${((px - 0.5) * 6).toFixed(2)}deg`);
        card.style.setProperty('--rx', `${((0.5 - py) * 6).toFixed(2)}deg`);
        card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('is-tilting');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });

    /* Botones magnéticos */
    $$('.magnet').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        el.style.transform = `translate(${(dx * 10).toFixed(1)}px, ${(dy * 8).toFixed(1)}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  });

  /* -------------------- MODAL DE VIDEO (Loom) -------------------- */
  safe('modal', () => {
    const modal = $('#videoModal');
    const frame = $('#vmFrame');
    const title = $('#vmTitle');
    const LOOM_ID = /^[a-f0-9]{32}$/;
    let lastTrigger = null;

    const RATIO = /^\d{3,4}\/\d{3,4}$/;
    let timers = [];
    let onLoomMessage = null;
    const stopListening = () => {
      if (onLoomMessage) window.removeEventListener('message', onLoomMessage);
      onLoomMessage = null;
    };

    // Loom tarda 10 s o más en arrancar: mientras tanto se muestra la miniatura con un spinner,
    // y si pasa de 12 s aparece un link para verlo directo en Loom.
    const buildLoading = (id, btn) => {
      const box = document.createElement('div');
      box.className = 'vm-loading';
      box.setAttribute('role', 'status');
      const thumb = $('img', btn);
      if (thumb && (thumb.currentSrc || thumb.src)) box.style.setProperty('--poster', `url("${thumb.currentSrc || thumb.src}")`);
      const spin = document.createElement('i');
      spin.className = 'vm-spin';
      spin.setAttribute('aria-hidden', 'true');
      const msg = document.createElement('p');
      msg.textContent = 'Cargando el video…';
      const link = document.createElement('a');
      link.href = `https://www.loom.com/share/${id}`;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Está tardando: verlo directo en Loom';
      link.hidden = true;
      box.append(spin, msg, link);
      return { box, link };
    };

    const closeModal = () => { if (modal.open) modal.close(); };
    $$('[data-loom]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.loom;
        if (!LOOM_ID.test(id)) return;
        lastTrigger = btn;
        title.textContent = btn.dataset.title || 'Demo';
        const [rw, rh] = (RATIO.test(btn.dataset.ratio || '') ? btn.dataset.ratio : '16/9').split('/').map(Number);
        frame.style.setProperty('--ratio', (rw / rh).toFixed(4));

        const iframe = document.createElement('iframe');
        iframe.src = `https://www.loom.com/embed/${id}?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true&autoplay=1`;
        iframe.title = `Demo: ${btn.dataset.title || 'proyecto'}`;
        iframe.allow = 'autoplay; fullscreen; picture-in-picture';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';

        const { box, link } = buildLoading(id, btn);
        const reveal = () => { iframe.classList.add('ready'); box.classList.add('done'); };
        // Tras "load", Loom puede tardar varios segundos en pintar el reproductor (gris). Avisa con un evento "ready"
        // de player.js por postMessage: se espera esa señal, validando que venga de Loom y de este iframe.
        stopListening();
        onLoomMessage = e => {
          if (e.origin !== 'https://www.loom.com' || e.source !== iframe.contentWindow) return;
          let d = e.data;
          if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
          if (d && d.context === 'player.js' && d.event === 'ready') timers.push(setTimeout(reveal, 300));
        };
        window.addEventListener('message', onLoomMessage);
        // Plan B por si el aviso nunca llega: 6 s después de "load" se destapa igual.
        iframe.addEventListener('load', () => timers.push(setTimeout(reveal, 6000)));
        timers.forEach(clearTimeout);
        // Mientras tanto el overlay sigue y a los 12 s aparece el link a Loom.
        timers = [setTimeout(() => { link.hidden = false; }, 12000)];
        frame.replaceChildren(box, iframe);
        modal.showModal();
      });
    });
    $('#vmClose').addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    modal.addEventListener('close', () => {
      timers.forEach(clearTimeout);
      stopListening();
      frame.replaceChildren(); // corta el video al cerrar
      if (lastTrigger) lastTrigger.focus();
    });
  });

  /* -------------------- ELEGÍ TU CAMINO: panel activo + mano que apunta -------------------- */
  // Los paneles son enlaces reales: sin JS siguen funcionando. Esto suma el estado "activo" (atenúa a los demás)
  // y gira la mano para que la punta del dedo apunte al panel que el visitante mira (mouse, teclado o toque).
  safe('pick', () => {
    const stage = $('#pickStage');
    const list = $('.pick-list');
    if (!stage || !list) return;
    const panels = $$('.pick-panel', list);
    const hand = $('#pickHand');
    const clip = hand && hand.parentElement;
    const wide = window.matchMedia('(min-width: 861px)');
    const num = (value, fallback) => {
      const parts = (value || fallback).split(' ').map(Number);
      return parts.length === 2 && parts.every(Number.isFinite) ? parts : fallback.split(' ').map(Number);
    };
    const [tipX, tipY] = hand ? num(hand.dataset.tip, '0.824 0.211') : [0, 0];
    const [pivX, pivY] = hand ? num(hand.dataset.pivot, '0.02 0.9') : [0, 0];
    if (hand) hand.style.transformOrigin = `${pivX * 100}% ${pivY * 100}%`;

    // Gira y escala la mano alrededor de la muñeca hasta que la punta del dedo cae sobre el borde izquierdo del panel.
    const aim = (index, touching) => {
      if (!hand) return;
      stage.classList.toggle('is-touch', touching);
      if (!wide.matches) { hand.style.removeProperty('--hr'); hand.style.removeProperty('--hs'); return; }
      const li = panels[index].parentElement;
      const c = clip.getBoundingClientRect();
      const r = li.getBoundingClientRect();
      const hx = c.left + hand.offsetLeft, hy = c.top + hand.offsetTop;
      const hw = hand.offsetWidth, hh = hand.offsetHeight;
      const px = hx + pivX * hw, py = hy + pivY * hh;
      const dx1 = hx + tipX * hw - px, dy1 = hy + tipY * hh - py;
      const dx2 = r.left - (touching ? 4 : 30) - px, dy2 = r.top + r.height / 2 - py;
      const turn = (Math.atan2(dy2, dx2) - Math.atan2(dy1, dx1)) * 180 / Math.PI;
      const scale = Math.min(1.25, Math.max(0.8, Math.hypot(dx2, dy2) / Math.hypot(dx1, dy1)));
      hand.style.setProperty('--hr', `${turn.toFixed(2)}deg`);
      hand.style.setProperty('--hs', scale.toFixed(3));
    };

    let current = -1;
    const setActive = index => {
      current = index;
      panels.forEach((p, i) => p.classList.toggle('is-active', i === index));
      list.classList.toggle('has-active', index >= 0);
      aim(index >= 0 ? index : 0, index >= 0);
    };
    panels.forEach((panel, i) => {
      panel.addEventListener('pointerenter', () => setActive(i));
      panel.addEventListener('pointerdown', () => setActive(i));
      panel.addEventListener('focus', () => setActive(i));
    });
    list.addEventListener('pointerleave', () => setActive(-1));
    list.addEventListener('focusout', e => { if (!list.contains(e.relatedTarget)) setActive(-1); });

    // La posición de reposo depende del ancho y de la tipografía: se recalcula al cargar y al redimensionar.
    const rest = () => aim(current >= 0 ? current : 0, current >= 0);
    rest();
    window.addEventListener('load', rest);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rest);
    let timer;
    window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(rest, 120); });
  });

  /* -------------------- HERO: globo de puntos rojos en el espacio -------------------- */
  // Los continentes son una grilla de puntos (filas cada 1,25° de latitud, de -57° a 80°) guardada como bits:
  // 1 = tierra. Se dibuja en proyección ortográfica, centrado y grande detrás del título, con: galaxia y estrellas
  // que titilan, halo y borde iluminado, una red facetada con nodos de luz, arcos desde Salta, órbitas con un cometa
  // y destellos en ciudades. Sin movimiento: un solo cuadro quieto.
  safe('globo', () => {
    const cv = $('#heroGlobe');
    if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    const hero = $('#hero');
    const D = Math.PI / 180, TAU = Math.PI * 2;

    const LAND = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAMAhAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAIAHAAAAAAAAAAAEAAAAAAAAAAAAAAAAAPABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMADAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAwAMAAAAAAAAAAAAAAAAAAACAAQAAAAAAAADwAQAAAAAAAAAAAAAAAAAAEAAMAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAABgACAAAAAAAAAMAfAAAAAAAAAAAAAAAAAAAAAAAoAAAAAAAAAAD8AQAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAA/gcAAAAAAAAAAAAAAAAAAAAPAGAAAAAAAAAAAPB/AAAAAAAAAAAAAAAAAAAA8AcAAAAAAAAAAAAA8D8AAAAAAAAAAAAAAAAAAADwHwAAAAAAAAAAAACA/wYAAAAAAAgAAAAAAAAAGID8AwAAAAAAAAAAAADg/wMAAAAAAPwAAAAAAAAA+AH9BwAAAAAAAAAAAAAA/x8AAAAAAPAPAAAAAAAAwH/8fwAAAAAAAAAAAAAA4P8HAAAAAAD8BwAAAAAAAOD//38AAAAAAAAAAAAAAMD/HwAAAAAA+B8AAAAAAAAA////AwAAAAAAAAAAAAAA/P8DAAAAAID/BwAAAAAAAOD///8AAAAAAAAAAAAAAAD+/wEAAAAAwP8HAAAAAAAA4P///wEAAAAAAAAAAAAAAPj/BwAAAAAA/x8AAAAAAAAA////DwAAAAAAAAAAAAAAgP//AAAAAADg/w8MAAAAAADg////AQAAAAAAAAAAAAAAwP//AQAAAADw/w8cAAAAAADg////AQAAAAAAAAAAAAAAgP//HwAAAADA/z9wAAAAAAAA////AwAAAAAAAAAAAAAAAPj//wEAAAAA/v8DDwAAAAAAgP//fwAUAAAAAAAAAAAAAAD+//8AAAAAgP//gAMAAAAAAAD+/x8AAAAAAAAAAAAAAAAA////AAAAAID//wMPAAAAAAAA+P8fAAAgAAAAAAAAAAAAAP7//wcAAAAA/v8/PAAAAAAAAMD/9wAAAAAAAAAAAAAAAAD4//9/AAAAAMD//w8HAAAAAAAA8D8OAAAAAAAAAAAAAAAAAP///w8AAAAA8P//AwEAAAAAAAC4DwcAAAAAAAAAAAAAAACA////DwAAAADw//8DAQAAAAAAAIAPAwAAAAAAAAAAAAAAAID///8/AAAAAMD//wcAAAAAAAAAAAgEAAAAAAAAAAAAAAAAAP////8BAAAAAP//HwAAAAAAAAAAACAAAAAAAAAAAAAAAAAA+P///x8AAAAA+P//AAAAAAAAAIAIAGCAAAAAAAAAAAAAAACA/////wMAAAAA//8fAAAAAAAAwIEBeAYAAAAAAAAAAAAAAADw////fwAAAADg//8DAAAAAAAALwAA/gAAAAAAAAAAAAAAAAD+////HwAAAAD4//8AAAAAAAAAAAAIvwMAAAAAAAAAAAAAAAD/////AwAAAAD8//8AAAAAAAAYAAbgDwYAAAAAAAAAAAAAAAD/////AQAAAAD///8AAAAAAAAemqL9AwIAAAAAAAAAAAAAAID///8OAAAAAAD///8BAAAAAAAenwFEIAAAAAAAAAAAAAAAAAH///8BAAAAAID///8DAAAAAACHPwQWAAAAAAAAAAAAAAAAAAD///8AAAAAAAD///8HAAAAAICDP04AAAAAAAAAAAAAAAAAAAD+//8AAAAAAAD///8PAAAAAICFPgAAAAAAAAAAAAAAAAAAAAD8/38AAAAAAAD///8fAAAAAMAGPAAAAAAAAAAAAAAAAAAAAAD8/38AAAAAAID///8/AAAAADADHAAAAAAAAAAAAAAAAAAAAAD+/w8AAACAP/j///8fAAAAAIQBGAAAAAAAAAAAAAAAAAAAAID/PwAAAADw//////8PAAAwADAAAAEAAAAAAAAAAAAAAAAAAPT/DwAAAAD///////8DAAAEAAIAeAAAAAAAAAAAAAAAAAAAILl/AAAAAPD//////38AAFgAAAQABAAAAAAAAAAAAAAAAACAgX8FAAAAgP//////3wcAwAEAYQAJAAAAAAAAAAAAAAAAAAAGEAAAAAAA/v////9/AAAADwDEBwAAAAAAAAAAAAAAAAAAABwAAAAAAAD+//////8DAAAeAPgPAAAAAAAAAAAAAAAAAACAPwAAAAAAAP7/////fw8AAB8A/AcwAAAAAAAAAAAAAAAAAOAPAAAAAAAA///////PHwDABwD/AQQAAAAAAAAAAAAAAADAPwAAAAAAAOD///////gHAPwB7A/AAAAAAAAAAAAAAAAAgP8DRAQAAAAA/v/////j/wDgH+A/AAIAAAAAAAAAAQAAAIAfDoADAAAAAPz/////4/8D4D/gPwMAAAAAAAAAAAAAAADADw4YAAAAAAD+//////n/AfA//J8AAAAAAAAAAAAAAAAA+AHAAAAAAADg/////9//P+D/z/8PAAAAAAAAAAAAAAAA5A/AAAAAAAAA/////z//f8D/////EQAAAAAAAAAAAAAA5A8AAAAAAAAA/////5//GeD/////AwAAAAAAAAAAAAAA/QdAAAAAAADA//////Mf8v//////AAAAAAAAAAAAAADoPwACAAAAAAD8////73/0//////8BAAAAAAAAAAAAAOR/AAIAAAAAAPz////3n////////wAAAAAAAAAAAACA/x9AAAAAAAAA///////5//////8fAAAAAAAAAAAAAPr//wEAAAAAAPz/v///////////DwAAAAAAAAAAAAD9//8AAAAAAAD+/+OB/////////wMBAAAAAAAAAADw//8fAAAAAADg/wcA+P///////w8MAAAAAAAAAADw////AAAAAACA/wMA+P///////wcZAAAAAAAAAAD///8/AAAAAADIP0DA////////H+YDAAAAAAAAAP7//38AAAAAABh+ALb//v////8fhwMAAAAAAACA////DwAAAACAD3DM/8f//////zgQAAAAAAAAAP7//38AAAAAAB+AzP+P/////38IEAAAAAAAAID///8fAAAAAOAH8PH/+f/////vAQEAAAAAAAD+////AQAAAMAfmI/x8f//////AQAAAAAAAAD///9/AAAAAPiD+QGP//////9/GAAAAAAAAPz///8LAAAAAP/8gc///////38UAAAAAACA////9wYAAADg77/9+P//////AwEAAAAAAP7///8BAAAA+P///Pz//////wQAAAAAAOD///8PBwAA4P///////////wMAAAAAAND///8jAwAA4P//////////fwEAAAAAwP////8FAAAg//////////9/AQAAAADg///v/wAAgM7//////////wcCAAAA4P//3/8BAIDP/////////3+AQAAAAP7///4HAAA25P///////z+BAQAEAP//H/8AAACG4v///////wEcAEAA/v8f/AEAAAbl////////AQcAYOD//4AfAAAgcPz//////wcMAPjg/3/ACQAAAJ////////+QAOD///+BExAAAJ/////////HAPz//z8wwAEA+P7//////88H+P//H2BwAADc/////////4D////i8IABvPf//////y8BAADwdPjyHzEAAAAAAIADAAA4DPz/gQAAAAAAgAMAbjgO/P8BBQAAAACAP+cmgz8APkD/////4ABcP/wAwAD0//8HAMC3g38AAMT9HwMAgMGDfwAAwf8CAAAMAP4BAAI/CAAA1vAPABB8CACAeP8BAAIBAABK/0AAAAAAoPuDAQgA';
    const raw = atob(LAND);
    const S = 1.25, LAT0 = -57, LAT1 = 80;
    const cphi = [], sphi = [], lam = [];
    let i = 0;
    for (let lat = LAT0; lat <= LAT1 + 1e-9; lat += S) {
      const n = Math.max(1, Math.floor(360 * Math.cos(lat * D) / S + 0.5));
      for (let j = 0; j < n; j++, i++) {
        if (raw.charCodeAt(i >> 3) & (1 << (i & 7))) {
          cphi.push(Math.cos(lat * D)); sphi.push(Math.sin(lat * D)); lam.push((-180 + (j + 0.5) * 360 / n) * D);
        }
      }
    }
    const N = lam.length;
    const FX = new Float32Array(N), FY = new Float32Array(N), FZ = new Float32Array(N);

    // Generador fijo: las estrellas y los destellos quedan siempre en el mismo lugar.
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const vec = (lat, lon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];
    const SALTA = [-24.79, -65.41];
    const DEST = [[-34.6, -58.4], [-33.45, -70.66], [-23.55, -46.63], [-12.05, -77.04], [4.71, -74.07], [19.43, -99.13], [25.76, -80.19], [40.42, -3.7]];
    const arcs = DEST.map(([la, lo], k) => {
      const a = vec(SALTA[0], SALTA[1]), b = vec(la, lo);
      const w = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
      const pts = [];
      for (let s = 0; s <= 40; s++) {
        const t = s / 40, sa = Math.sin((1 - t) * w) / Math.sin(w), sb = Math.sin(t * w) / Math.sin(w);
        const h = 1 + Math.sin(Math.PI * t) * Math.min(0.3, w * 0.22);
        pts.push([(a[0] * sa + b[0] * sb) * h, (a[1] * sa + b[1] * sb) * h, (a[2] * sa + b[2] * sb) * h]);
      }
      return { pts, off: k * 0.37 };
    });

    // Red facetada: puntos repartidos sobre una cáscara apenas por encima del globo, unidos con sus 3 vecinos.
    const M = 46, net = [];
    for (let k = 0; k < M; k++) {
      const z = 1 - (2 * k + 1) / M, r = Math.sqrt(1 - z * z), a = k * 2.39996 + 0.4;
      net.push([r * Math.cos(a) * 1.035, r * Math.sin(a) * 1.035, z * 1.035]);
    }
    const edges = [];
    net.forEach((p, a) => {
      net.map((q, b) => [b, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2])
        .filter(([b]) => b !== a).sort((x, y) => x[1] - y[1]).slice(0, 3)
        .forEach(([b]) => { if (!edges.some(e => (e[0] === b && e[1] === a))) edges.push([a, b]); });
    });
    const netPhase = net.map(() => rnd() * TAU);

    // Destellos en ciudades: algunos puntos de tierra titilan.
    const cities = Array.from({ length: 34 }, () => [Math.floor(rnd() * N), rnd() * TAU, 0.6 + rnd() * 1.4]);

    // Sprite de luz: se escala para nodos, destellos, Salta y el cometa.
    const glow = document.createElement('canvas');
    glow.width = glow.height = 64;
    { const g = glow.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,190,175,0.85)');
      gr.addColorStop(0.45, 'rgba(255,60,45,0.28)'); gr.addColorStop(1, 'rgba(255,40,30,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    const light = (x, y, r, a) => { if (a <= 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(glow, x - r, y - r, r * 2, r * 2); };

    let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, back = null, front = null, twinkle = [];
    const mobile = window.matchMedia('(max-width: 860px)');

    const paintLayers = () => {
      // Fondo: nebulosas, banda de galaxia y estrellas fijas.
      back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height;
      const l = back.getContext('2d'); l.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed = 11;
      const neb = (x, y, r, c) => { const g = l.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); l.fillStyle = g; l.fillRect(x - r, y - r, r * 2, r * 2); };
      neb(W * 0.12, H * 0.18, W * 0.32, 'rgba(120, 14, 30, 0.22)');
      neb(W * 0.9, H * 0.12, W * 0.26, 'rgba(150, 20, 60, 0.16)');
      neb(W * 0.78, H * 0.45, W * 0.2, 'rgba(90, 10, 40, 0.14)');
      neb(W * 0.05, H * 0.7, W * 0.22, 'rgba(110, 12, 20, 0.14)');
      // Banda diagonal de polvo de estrellas (la "vía láctea").
      const band = 900;
      for (let s = 0; s < band; s++) {
        const u = rnd(), v = (rnd() + rnd() + rnd() - 1.5) * 0.16;
        const x = u * W, y = H * (0.05 + u * 0.5 + v);
        l.globalAlpha = 0.08 + rnd() * 0.3; l.fillStyle = rnd() < 0.4 ? '#ffc2b8' : '#ffffff';
        l.fillRect(x, y, 0.8, 0.8);
      }
      const stars = Math.round(W * H / 1100);
      for (let s = 0; s < stars; s++) {
        const x = rnd() * W, y = rnd() * H, big = rnd();
        const r = big < 0.04 ? 1.8 : big < 0.2 ? 1.2 : 0.75;
        l.globalAlpha = 0.25 + rnd() * 0.6;
        l.fillStyle = rnd() < 0.25 ? '#ffb8ae' : rnd() < 0.15 ? '#cfd8ff' : '#ffffff';
        l.beginPath(); l.arc(x, y, r / 2 + 0.2, 0, TAU); l.fill();
        if (big < 0.012) { // estrellas brillantes con cruz de luz
          l.globalAlpha = 0.5; l.strokeStyle = '#ffffff'; l.lineWidth = 0.6;
          l.beginPath(); l.moveTo(x - 6, y); l.lineTo(x + 6, y); l.moveTo(x, y - 6); l.lineTo(x, y + 6); l.stroke();
        }
      }
      twinkle = Array.from({ length: Math.round(W * H / 9000) }, () => [rnd() * W, rnd() * H, rnd() * TAU, 0.6 + rnd() * 1.8, 2 + rnd() * 4]);
      l.globalAlpha = 1;
      // Atmósfera exterior y cuerpo del globo.
      const halo = l.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.32);
      halo.addColorStop(0, 'rgba(255, 50, 40, 0.42)'); halo.addColorStop(0.25, 'rgba(225, 29, 38, 0.18)'); halo.addColorStop(1, 'rgba(225, 29, 38, 0)');
      l.fillStyle = halo; l.fillRect(cx - R * 1.35, cy - R * 1.35, R * 2.7, R * 2.7);
      const body = l.createRadialGradient(cx, cy - R * 0.2, R * 0.05, cx, cy, R);
      body.addColorStop(0, '#1d0507'); body.addColorStop(0.75, '#0c0204'); body.addColorStop(1, '#1a0406');
      l.beginPath(); l.arc(cx, cy, R, 0, TAU); l.fillStyle = body; l.fill();

      // Frente: borde iluminado por dentro (más fuerte arriba) y línea de luz en el contorno.
      front = document.createElement('canvas'); front.width = cv.width; front.height = cv.height;
      const f = front.getContext('2d'); f.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rim = f.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
      rim.addColorStop(0, 'rgba(255, 60, 50, 0)'); rim.addColorStop(0.7, 'rgba(255, 60, 50, 0.1)'); rim.addColorStop(1, 'rgba(255, 110, 95, 0.5)');
      f.beginPath(); f.arc(cx, cy, R, 0, TAU); f.fillStyle = rim; f.fill();
      const top = f.createLinearGradient(0, cy - R, 0, cy + R * 0.2);
      top.addColorStop(0, 'rgba(255, 200, 190, 0.95)'); top.addColorStop(0.5, 'rgba(255, 90, 75, 0.55)'); top.addColorStop(1, 'rgba(255, 60, 50, 0.15)');
      f.lineWidth = Math.max(1.5, R * 0.006); f.strokeStyle = top;
      f.beginPath(); f.arc(cx, cy, R, 0, TAU); f.stroke();
      f.globalAlpha = 0.5; f.lineWidth = Math.max(4, R * 0.03); f.strokeStyle = 'rgba(255, 70, 55, 0.25)'; f.stroke();
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      if (!W || !H) return;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const vh = window.innerHeight;
      if (mobile.matches) { R = W * 0.62; cx = W * 0.5; cy = Math.min(vh, H) * 0.52; }
      else { R = Math.min(W * 0.46, vh * 0.9); cx = W * 0.5; cy = Math.min(vh, H) * 0.2 + R; }
      paintLayers();
      draw(last);
    };

    const cam = { px: 0, py: 0, tx: 0, ty: 0 };
    const t0 = performance.now();
    let last = t0;

    const draw = now => {
      if (!back) return;
      const t = reduceMotion ? 6 : (now - t0) / 1000;
      cam.px += (cam.tx - cam.px) * 0.05; cam.py += (cam.ty - cam.py) * 0.05;
      const lon0 = (-95 + t * 4 + cam.px * 10) * D;
      const p0 = (-30 + cam.py * 5) * D, cp = Math.cos(p0), sp = Math.sin(p0);
      const c0 = Math.cos(-lon0), s0 = Math.sin(-lon0);
      const proj = v => {
        const ex = v[0] * c0 - v[1] * s0, ey = v[0] * s0 + v[1] * c0;
        const x = ey, y = cp * v[2] - sp * ex, z = sp * v[2] + cp * ex;
        return [cx + R * x, cy - R * y, z, z > 0 || x * x + y * y > 1];
      };

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(back, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Estrellas que titilan (encima del fondo, fuera del globo).
      ctx.globalCompositeOperation = 'lighter';
      for (const [x, y, ph, sp2, r] of twinkle) {
        if ((x - cx) ** 2 + (y - cy) ** 2 < (R * 1.02) ** 2) continue;
        const a = 0.5 + 0.5 * Math.sin(t * sp2 + ph);
        light(x, y, r * (0.6 + a * 0.6), a * a * 0.9);
      }
      ctx.globalCompositeOperation = 'source-over';

      // Puntos de tierra. Cara oculta muy tenue; cara visible con más luz hacia el borde, como un vidrio iluminado,
      // así el centro (donde va el texto) queda más oscuro.
      const sz = Math.max(1.2, R * 0.0068), bk = sz * 0.7;
      ctx.fillStyle = '#ff4a3d'; ctx.globalAlpha = 0.08;
      let m = 0;
      for (let k = 0; k < N; k++) {
        const l = lam[k] - lon0, cl = Math.cos(l), cf = cphi[k];
        const z = sp * sphi[k] + cp * cf * cl;
        const px = cx + R * cf * Math.sin(l), py = cy - R * (cp * sphi[k] - sp * cf * cl);
        if (z < 0) ctx.fillRect(px - bk / 2, py - bk / 2, bk, bk);
        else { FX[m] = px; FY[m] = py; FZ[m] = z; m++; }
      }
      for (let k = 0; k < m; k++) {
        const z = FZ[k], e = 1 - z, s = sz * (0.6 + 0.4 * z);
        ctx.globalAlpha = 0.42 + 0.5 * e * e + 0.08 * z;
        ctx.fillStyle = e > 0.55 ? '#ff8e7e' : '#ff4436';
        ctx.fillRect(FX[k] - s / 2, FY[k] - s / 2, s, s);
      }

      ctx.globalCompositeOperation = 'lighter';
      // Red facetada que gira un poco más lento que la tierra.
      const nl = lon0 * 0.55 + 0.6;
      const nc = Math.cos(-nl), ns = Math.sin(-nl);
      const NP = net.map(v => {
        const ex = v[0] * nc - v[1] * ns, ey = v[0] * ns + v[1] * nc;
        return [cx + R * ey, cy - R * (cp * v[2] - sp * ex), sp * v[2] + cp * ex];
      });
      ctx.lineWidth = Math.max(0.8, R * 0.0018); ctx.strokeStyle = '#ff7a68';
      for (const [a, b] of edges) {
        const za = NP[a][2], zb = NP[b][2];
        const vis = Math.min(za, zb);
        ctx.globalAlpha = vis > 0 ? 0.16 + 0.22 * (1 - vis) : 0.04;
        ctx.beginPath(); ctx.moveTo(NP[a][0], NP[a][1]); ctx.lineTo(NP[b][0], NP[b][1]); ctx.stroke();
      }
      NP.forEach(([x, y, z], k) => {
        if (z < -0.05) return;
        const tw = 0.55 + 0.45 * Math.sin(t * 1.6 + netPhase[k]);
        light(x, y, R * (0.018 + 0.02 * tw), (0.35 + 0.65 * (1 - Math.abs(z))) * tw);
      });

      // Destellos en ciudades.
      for (const [k, ph, s] of cities) {
        const l = lam[k] - lon0, cl = Math.cos(l), cf = cphi[k];
        const z = sp * sphi[k] + cp * cf * cl;
        if (z <= 0.05) continue;
        const a = Math.max(0, Math.sin(t * s + ph));
        light(cx + R * cf * Math.sin(l), cy - R * (cp * sphi[k] - sp * cf * cl), R * 0.016 * (0.5 + a), a * a * 0.8);
      }

      // Arcos desde Salta: trazo tenue y una luz que lo recorre.
      ctx.lineCap = 'round';
      for (const a of arcs) {
        const P = a.pts.map(proj);
        ctx.globalAlpha = 0.3; ctx.strokeStyle = '#ff5a48'; ctx.lineWidth = Math.max(1, R * 0.0028);
        ctx.beginPath();
        let on = false;
        for (const [x, y, , v] of P) { if (v) { on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } else on = false; }
        ctx.stroke();
        const ph = (t * 0.3 + a.off) % 1.4, head = Math.floor(ph * 40), tail = Math.max(0, head - 10);
        ctx.strokeStyle = '#ffd6cc'; ctx.lineWidth = Math.max(1.4, R * 0.005);
        for (let s = tail; s < Math.min(head, 40); s++) {
          if (!P[s][3] || !P[s + 1][3]) continue;
          ctx.globalAlpha = 0.95 * (s - tail + 1) / (head - tail + 1);
          ctx.beginPath(); ctx.moveTo(P[s][0], P[s][1]); ctx.lineTo(P[s + 1][0], P[s + 1][1]); ctx.stroke();
        }
        if (head <= 40 && P[head] && P[head][3]) light(P[head][0], P[head][1], R * 0.02, 0.9);
      }

      // Salta: luz fuerte y pulso.
      const [sx, sy, , sv] = proj(vec(SALTA[0], SALTA[1]));
      if (sv) {
        const ph = (t % 2.4) / 2.4;
        ctx.globalAlpha = 1 - ph; ctx.strokeStyle = '#ff7a68'; ctx.lineWidth = Math.max(1, R * 0.004);
        ctx.beginPath(); ctx.arc(sx, sy, R * (0.015 + ph * 0.075), 0, TAU); ctx.stroke();
        light(sx, sy, R * 0.05, 1);
      }

      // Órbitas: elipses de luz alrededor del globo, con un cometa; la mitad de atrás queda tapada por el globo.
      for (const [rx, ry, rot, spd, off] of [[1.14, 0.2, -0.13, 0.16, 0], [1.24, 0.12, 0.09, -0.11, 2.2]]) {
        const cr = Math.cos(rot), sr = Math.sin(rot), head = (t * spd * TAU + off) % TAU;
        for (let s = 0; s < 120; s++) {
          const th = s / 120 * TAU, th2 = (s + 1) / 120 * TAU;
          const pt = q => { const ex = Math.cos(q) * rx * R, ey = Math.sin(q) * ry * R; return [cx + ex * cr - ey * sr, cy + ex * sr + ey * cr]; };
          const [x1, y1] = pt(th), [x2, y2] = pt(th2);
          const behind = Math.sin(th) < 0 && (x1 - cx) ** 2 + (y1 - cy) ** 2 < R * R;
          if (behind) continue;
          let d = ((head - th) % TAU + TAU) % TAU; // distancia detrás del cometa
          const tailA = d < 1.6 ? (1 - d / 1.6) : 0;
          ctx.globalAlpha = 0.12 + 0.8 * tailA * tailA;
          ctx.strokeStyle = tailA > 0.3 ? '#ffd0c4' : '#ff5a48';
          ctx.lineWidth = Math.max(1, R * (0.002 + 0.004 * tailA));
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        const hx = Math.cos(head) * rx * R, hy = Math.sin(head) * ry * R;
        const bx = cx + hx * cr - hy * sr, by = cy + hx * sr + hy * cr;
        if (!(Math.sin(head) < 0 && (bx - cx) ** 2 + (by - cy) ** 2 < R * R)) light(bx, by, R * 0.04, 1);
      }

      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(front, 0, 0);
    };

    resize();
    new ResizeObserver(() => resize()).observe(cv);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
    if (reduceMotion) return; // queda un cuadro quieto

    if (finePointer) {
      window.addEventListener('pointermove', e => {
        cam.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        cam.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });
    }

    // Solo anima con el hero a la vista y la pestaña visible; "running" evita loops duplicados.
    // Si arrancó el globo 3D (public/js/globe3d.js marca <html class="globe-3d">), este queda quieto y escondido;
    // vuelve solo si el 3D pierde el contexto de WebGL.
    let visible = true, running = false;
    const is3d = () => document.documentElement.classList.contains('globe-3d');
    const tick = now => {
      if (!visible || is3d()) { running = false; return; }
      requestAnimationFrame(tick);
      if (now - last < 15) return; // tope ~60 fps
      last = now;
      draw(now);
    };
    const start = () => { if (running || !visible || is3d()) return; running = true; requestAnimationFrame(tick); };
    document.addEventListener('globe:fallback', () => { resize(); start(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; start(); }).observe(hero);
    }
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; start(); });
    start();
  });

  /* -------------------- HISTORIA AL SCROLLEAR: momentos con escenario fijo -------------------- */
  // Cada [data-moment] recibe --p (0 a 1) según cuánto se scrolleó dentro de él; el CSS deriva todo de ese número.
  // [data-pan] (apps) fija su escenario y corre las tarjetas de costado: el alto de la sección se calcula para que
  // el recorrido vertical sea igual al horizontal. Sin movimiento o en pantallas chicas, la fila se desliza con el dedo.
  safe('momentos', () => {
    if (reduceMotion) return; // el CSS ya muestra el estado final (--p: 1) y las secciones no se estiran
    const moments = $$('[data-moment]');
    const pan = $('[data-pan]');
    const track = pan && $('.pan-track', pan);
    const viewport = pan && $('.pan-viewport', pan);
    const panMQ = window.matchMedia('(min-width: 861px) and (min-height: 700px)');
    const clamp01 = v => Math.min(1, Math.max(0, v));
    let panOn = false;
    let dist = 0;

    const measure = () => {
      if (!pan || !track) return;
      panOn = panMQ.matches;
      pan.classList.toggle('is-pinned', panOn);
      if (!panOn) {
        pan.style.removeProperty('height');
        track.style.removeProperty('transform');
        return;
      }
      viewport.scrollLeft = 0;
      dist = Math.max(0, track.scrollWidth - viewport.clientWidth);
      pan.style.height = `${window.innerHeight + dist}px`;
    };

    const update = () => {
      const vh = window.innerHeight;
      moments.forEach(m => {
        const r = m.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return; // lejos de la pantalla: no se toca
        const span = r.height - vh;
        m.style.setProperty('--p', (span > 0 ? clamp01(-r.top / span) : 1).toFixed(4));
      });
      if (panOn && dist > 0) {
        const p = clamp01(-pan.getBoundingClientRect().top / dist);
        track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px, 0, 0)`;
      }
    };

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { update(); ticking = false; });
    };
    const refresh = () => { measure(); update(); };

    // Con teclado: al enfocar una tarjeta que está fuera de cuadro, se baja lo justo para traerla.
    // (El navegador intentaría scrollear el contenedor por su cuenta y desalinearía la fila.)
    if (pan) {
      pan.addEventListener('focusin', e => {
        if (!panOn) return;
        const card = e.target.closest('.p-card');
        if (!card) return;
        viewport.scrollLeft = 0;
        const target = clamp01((card.offsetLeft + card.offsetWidth / 2 - viewport.clientWidth / 2) / (dist || 1));
        const top = window.scrollY + pan.getBoundingClientRect().top + target * dist;
        window.scrollTo({ top, behavior: 'instant' });
      });
    }

    refresh();
    window.addEventListener('scroll', onScroll, { passive: true });
    let timer;
    window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(refresh, 120); });
    window.addEventListener('load', refresh);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  });

  /* -------------------- SEMINARIOS: fotos de fondo que se alternan -------------------- */
  // Arranca recién cuando la primera foto terminó de enfocarse (--p del momento >= 0.62), para que el
  // desenfoque inicial siempre caiga sobre la misma foto. Se pausa fuera de pantalla.
  safe('fotosSeminario', () => {
    const moment = $('#ver');
    const imgs = moment ? $$('.focus-sharp', moment) : [];
    if (imgs.length < 2 || reduceMotion) return;
    let idx = 0;
    let visible = false;
    const show = i => {
      imgs[idx].classList.remove('is-active');
      idx = i;
      imgs[idx].classList.add('is-active');
    };
    // Las fotos son lazy: se piden antes de que toque mostrarlas, así el fundido no cae sobre una imagen a medio cargar.
    const preload = () => imgs.forEach(img => { img.loading = 'eager'; });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) preload();
      }, { rootMargin: '200px 0px' }).observe(moment);
    }
    setInterval(() => {
      if (!visible || document.hidden) return;
      const p = parseFloat(moment.style.getPropertyValue('--p'));
      if (Number.isFinite(p) && p < 0.62) { if (idx !== 0) show(0); return; }
      show((idx + 1) % imgs.length);
    }, 4500);
  });
})();
