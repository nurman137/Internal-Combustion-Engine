// Antarmuka: kontrol animasi, strip siklus 4 langkah, tombol tampilan, dan panel penjelasan.
// Semua teks diambil dari content/id.js.

import { STROKES, strokeAt } from './cycle.js';
import { TEXT } from './content/id.js';

export const SPEEDS = [0.25, 0.5, 1];

const $ = (id) => document.getElementById(id);

export function createUI({ params, initialSpeed, onPlayToggle, onSeek, onSpeed, onToggle, onReset, onSelect }) {
  const T = TEXT;
  const playBtn = $('play');
  const angleInput = $('angle');
  const angleOut = $('angle-value');
  const strip = $('cycle-strip');
  const speedBox = $('speed');
  const panel = $('panel');

  angleInput.setAttribute('aria-label', T.controls.angle);
  strip.setAttribute('aria-label', T.controls.cycle);
  speedBox.setAttribute('aria-label', T.controls.speed);
  $('view-tools').setAttribute('aria-label', T.controls.view);

  // --- Kontrol animasi -------------------------------------------------------
  playBtn.addEventListener('click', onPlayToggle);
  angleInput.addEventListener('input', () => onSeek(Number(angleInput.value), true));

  // Strip siklus: 4 segmen yang bisa diklik untuk lompat ke awal langkah
  const segments = STROKES.map((key, i) => {
    const s = T.strokes[key];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cycle-strip__seg cycle-strip__seg--${key}`;
    b.innerHTML = `<span class="cycle-strip__short">${s.short}</span><span class="cycle-strip__name">${s.name}</span>`;
    b.title = T.controls.jumpTo(s.name);
    b.setAttribute('aria-label', T.controls.jumpTo(s.name));
    // Power: lompat sedikit setelah TDC agar nyala pembakaran langsung terlihat
    b.addEventListener('click', () => onSeek(i * 180 + (key === 'power' ? 4 : 1), false));
    strip.append(b);
    return b;
  });
  const marker = document.createElement('span');
  marker.className = 'cycle-strip__marker';
  strip.append(marker);

  const speedBtns = SPEEDS.map((x) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip chip--small';
    b.textContent = `${String(x).replace('.', ',')}×`;
    b.addEventListener('click', () => {
      setSpeed(x);
      onSpeed(x);
    });
    speedBox.append(b);
    return { x, b };
  });
  function setSpeed(x) {
    for (const s of speedBtns) s.b.setAttribute('aria-pressed', String(s.x === x));
  }
  setSpeed(initialSpeed);

  // --- Tombol tampilan --------------------------------------------------------
  const toggles = {
    labels: $('toggle-labels'),
    belt: $('toggle-belt'),
    housing: $('toggle-housing'),
  };
  for (const [key, btn] of Object.entries(toggles)) {
    btn.textContent = T.controls[key];
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      onToggle(key, on);
    });
  }
  $('reset-view').textContent = T.controls.resetView;
  $('reset-view').addEventListener('click', onReset);

  // --- Panel penjelasan -------------------------------------------------------
  let shownStroke = null;
  let shownPart = null;
  let deeperOpen = false; // ingat status "Lebih dalam" saat berpindah langkah
  let statusEls = null;

  function deeperBlock(html) {
    if (!html) return '';
    return `<details class="deeper"${deeperOpen ? ' open' : ''}>
      <summary>${T.panel.deeper}</summary><div class="deeper__body">${html}</div></details>`;
  }

  function bindDeeper() {
    panel.querySelector('details.deeper')?.addEventListener('toggle', (e) => {
      deeperOpen = e.currentTarget.open;
    });
  }

  function renderStroke(key, index) {
    const s = T.strokes[key];
    const st = T.panel.status;
    panel.dataset.stroke = key;
    panel.innerHTML = `
      <p class="panel__eyebrow">${T.panel.stepOf(index)}</p>
      <h2 class="panel__title"><em>${s.name}</em><span>${s.id}</span></h2>
      <div class="panel__body">${s.summary}</div>
      <section class="state">
        <h3 class="label">${T.panel.statusTitle}</h3>
        <dl>
          <div><dt>${st.piston}</dt><dd data-s="piston"></dd></div>
          <div><dt>${st.intake}</dt><dd data-s="intake"></dd></div>
          <div><dt>${st.exhaust}</dt><dd data-s="exhaust"></dd></div>
          <div><dt>${st.spark}</dt><dd data-s="spark"></dd></div>
        </dl>
      </section>
      ${deeperBlock(s.deeper?.(params))}
      <p class="panel__hint">${T.panel.hint}</p>`;
    statusEls = Object.fromEntries([...panel.querySelectorAll('[data-s]')].map((el) => [el.dataset.s, el]));
    bindDeeper();
  }

  function renderPart(key) {
    const p = T.parts[key];
    panel.dataset.stroke = '';
    panel.innerHTML = `
      <p class="panel__eyebrow">${T.panel.partTag}</p>
      <h2 class="panel__title"><em>${p.name}</em><span>${p.id}</span></h2>
      <div class="panel__body"><p>${p.fn}</p></div>
      ${deeperBlock(p.deeper ? `<p>${p.deeper(params)}</p>` : '')}
      <button type="button" class="btn panel__back">${T.panel.back}</button>`;
    statusEls = null;
    panel.querySelector('.panel__back').addEventListener('click', () => onSelect(null));
    bindDeeper();
  }

  function setStatus(key, text, tone) {
    const el = statusEls?.[key];
    if (!el || (el.textContent === text && el.dataset.tone === tone)) return;
    el.textContent = text;
    el.dataset.tone = tone;
  }

  return {
    setPlaying(on) {
      playBtn.textContent = on ? T.controls.pause : T.controls.play;
      playBtn.setAttribute('aria-pressed', String(on));
    },

    /** Tampilkan info komponen (key dari TEXT.parts) atau kembali ke penjelasan siklus (null). */
    showPart(key) {
      shownPart = key;
      shownStroke = null;
      if (key) renderPart(key);
    },

    /** Dipanggil setiap kali sudut berubah. k = hasil kinematika, fx = status efek. */
    update(k, fx) {
      const d = k.deg;
      const s = strokeAt(d);
      angleInput.value = Math.round(d);
      angleOut.textContent = `${String(Math.round(d)).padStart(3, '0')}°`;
      marker.style.left = `${(d / 720) * 100}%`;
      segments.forEach((b, i) => b.classList.toggle('is-current', i === s.index));

      if (shownPart) return;
      if (shownStroke !== s.key) {
        shownStroke = s.key;
        renderStroke(s.key, s.index);
      }
      const v = T.panel.values;
      const crank = d % 360;
      const piston = crank < 2 || crank > 358 ? v.tdc : Math.abs(crank - 180) < 2 ? v.bdc
        : crank < 180 ? v.down : v.up;
      setStatus('piston', piston, 'plain');
      setStatus('intake', k.intakeLift > 0.05 ? v.open : v.closed, k.intakeLift > 0.05 ? 'mixture' : 'off');
      setStatus('exhaust', k.exhaustLift > 0.05 ? v.open : v.closed, k.exhaustLift > 0.05 ? 'exhaust' : 'off');
      setStatus('spark', fx.spark > 0 || fx.flame > 0.3 ? v.on : v.off, fx.spark > 0 || fx.flame > 0.3 ? 'combustion' : 'off');
    },
  };
}
