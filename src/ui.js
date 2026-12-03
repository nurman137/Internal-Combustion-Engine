// Antarmuka: pemilih mesin, kontrol animasi, strip siklus, tombol tampilan, dan panel penjelasan.
// Semua teks diambil dari content/id.js.

import { phaseAt, wrap } from './cycle.js';
import { TEXT } from './content/id.js';

export const SPEEDS = [0.25, 0.5, 1];

const $ = (id) => document.getElementById(id);
const T = TEXT;

export function createUI({
  params, engineKeys, initialSpeed,
  onEngine, onPlayToggle, onSeek, onJump, onSpeed, onToggle, onReset, onSelect, onFocus, onFocusCamera,
}) {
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

  // --- Pemilih mesin -----------------------------------------------------------
  $('engine-label').textContent = T.engines.label;
  const enginePicker = $('engine-picker');
  enginePicker.setAttribute('aria-label', T.engines.label);
  const engineBtns = engineKeys.map((key) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip engine-picker__btn';
    b.textContent = T.engines[key].button;
    b.addEventListener('click', () => onEngine(key));
    enginePicker.append(b);
    return { key, b };
  });

  // --- Kontrol animasi -----------------------------------------------------------
  playBtn.addEventListener('click', onPlayToggle);
  angleInput.addEventListener('input', () => onSeek(Number(angleInput.value), true));

  // Strip siklus: segmen fase sejajar slider (sudut crank global, 0..panjang siklus). Fase silinder yang
  // dijelaskan digeser sebesar offset-nya, jadi penanda di strip selalu sejajar dengan slider.
  // Fase yang melewati titik 0° dipecah dua.
  const marker = document.createElement('span');
  marker.className = 'cycle-strip__marker';
  strip.append(marker);
  let segments = []; // { b, start, end }

  function renderStrip() {
    for (const s of segments) s.b.remove();
    segments = [];
    const len = cyl.cycle.length;
    const off = cyl.offsets[cyl.focus - 1] ?? 0;
    for (const ph of cyl.cycle.phases) {
      const start = wrap(ph.start + off, len);
      const end = start + (ph.end - ph.start);
      const pieces = end > len + 0.01 ? [[start, len], [0, end - len]] : [[start, Math.min(end, len)]];
      for (const [a, b2] of pieces) {
        const s = S()[ph.key];
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `cycle-strip__seg cycle-strip__seg--${ph.key}`;
        b.style.left = `${(a / len) * 100}%`;
        b.style.width = `${((b2 - a) / len) * 100}%`;
        b.innerHTML = `<span class="cycle-strip__short">${s.short}</span><span class="cycle-strip__name">${s.name}</span>`;
        b.title = T.controls.jumpTo(s.name);
        b.setAttribute('aria-label', T.controls.jumpTo(s.name));
        // Lompat ke awal fase (fase pembakaran: sedikit setelah TDC agar nyala langsung terlihat)
        const startOfPhase = wrap(ph.start + off, len);
        const pad = ph.key === cyl.cycle.firePhase ? 4 : 1;
        b.addEventListener('click', () => onJump(wrap(startOfPhase + pad, len)));
        strip.insertBefore(b, marker);
        segments.push({ b, start: a, end: b2 });
      }
    }
  }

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

  // --- Tombol tampilan -----------------------------------------------------------
  const toggles = { labels: $('toggle-labels'), drive: $('toggle-belt'), housing: $('toggle-housing') };
  toggles.labels.textContent = T.controls.labels;
  toggles.housing.textContent = T.controls.housing;
  for (const [key, btn] of Object.entries(toggles)) {
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      onToggle(key, on);
    });
  }
  $('reset-view').textContent = T.controls.resetView;
  $('reset-view').addEventListener('click', onReset);
  $('focus-cyl').textContent = T.controls.focus;
  $('focus-cyl').addEventListener('click', onFocusCamera);

  // --- Tabel perbandingan mesin (dialog) -------------------------------------------
  const compare = $('compare');
  const C = T.compare;
  $('compare-open').textContent = C.open;
  $('compare-close').textContent = C.close;
  $('compare-title').textContent = C.title;
  let activeKey = null;
  function renderCompare() {
    const head = engineKeys.map((k) => `<th scope="col" class="${k === activeKey ? 'is-active' : ''}">
      ${T.engines[k].button}${k === activeKey ? `<small>${C.active}</small>` : ''}</th>`).join('');
    const rows = C.rows.map((r) => `<tr><th scope="row">${r.label}</th>${engineKeys
      .map((k) => `<td class="${k === activeKey ? 'is-active' : ''}">${r[k]}</td>`).join('')}</tr>`).join('');
    $('compare-body').innerHTML = `${C.intro}
      <div class="compare__scroll"><table><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
      <div class="compare__lessons">${C.lessons}</div>
      <p class="compare__note">${C.note}</p>`;
  }
  $('compare-open').addEventListener('click', () => {
    renderCompare();
    compare.showModal();
  });
  $('compare-close').addEventListener('click', () => compare.close());
  // Klik di luar kotak dialog = tutup
  compare.addEventListener('click', (e) => {
    if (e.target === compare) compare.close();
  });

  // --- Panel penjelasan ------------------------------------------------------------
  let shownStroke = null;
  let shownPart = null;
  let deeperOpen = false; // ingat status "Lebih dalam" saat berpindah langkah
  let statusEls = null;
  let firingEls = null;
  let cyl = { count: 1, offsets: [0], focus: 1, firingOrder: '', cycle: null };
  // Teks fase sesuai jenis siklus: 4-tak bensin atau 2-tak diesel
  const S = () => (cyl.cycle?.kind === '2T' ? T.strokesDiesel : T.strokes);
  const is2T = () => cyl.cycle?.kind === '2T';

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

  function firingTable() {
    if (cyl.count < 2) return '';
    const rows = cyl.offsets.map((_, n) => {
      const i = n + 1;
      return `<button type="button" class="firing__row${i === cyl.focus ? ' is-focus' : ''}" data-cyl="${i}"
        aria-label="${T.cylinders.cylinderLabel(i)}" aria-pressed="${i === cyl.focus}">
        <span class="firing__cyl">${i}</span><span class="firing__stroke" data-f="${i}"></span></button>`;
    }).join('');
    return `<section class="firing" style="--cols: ${Math.min(cyl.count, 6)}">
      <h3 class="label">${T.cylinders.tableTitle} · ${cyl.firingOrder}</h3>
      <div class="firing__rows">${rows}</div>
    </section>`;
  }

  function bindFiring() {
    firingEls = {};
    for (const row of panel.querySelectorAll('.firing__row')) {
      row.addEventListener('click', () => onFocus(Number(row.dataset.cyl)));
      const i = Number(row.dataset.cyl);
      firingEls[i] = row.querySelector('.firing__stroke');
    }
  }

  function renderStroke(key, index) {
    const s = S()[key];
    const st = T.panel.status;
    // Baris status: 4-tak = katup intake & busi; 2-tak diesel = scavenge ports & injektor
    const rows = is2T() ? ['piston', 'ports', 'exhaust', 'injection'] : ['piston', 'intake', 'exhaust', 'spark'];
    const multi = cyl.count > 1;
    const eyebrow = multi ? `${T.cylinders.short(cyl.focus)} · ${T.panel.stepOf(index)}` : T.panel.stepOf(index);
    const deeper = [s.deeper?.(params), multi ? T.cylinders.firingNote(cyl.firingOrder, cyl.count, cyl.cycle.length / cyl.count) : '']
      .filter(Boolean).join('');
    panel.dataset.stroke = key;
    panel.innerHTML = `
      <p class="panel__eyebrow">${eyebrow}</p>
      <h2 class="panel__title"><em>${s.name}</em><span>${s.id}</span></h2>
      <div class="panel__body">${s.summary}</div>
      ${firingTable()}
      <section class="state">
        <h3 class="label">${T.panel.statusTitle}${multi ? ` · ${T.cylinders.short(cyl.focus)}` : ''}</h3>
        <dl>
          ${rows.map((r) => `<div><dt>${st[r]}</dt><dd data-s="${r}"></dd></div>`).join('')}
        </dl>
      </section>
      ${deeperBlock(deeper)}
      <p class="panel__hint">${T.panel.hint}</p>`;
    statusEls = Object.fromEntries([...panel.querySelectorAll('[data-s]')].map((el) => [el.dataset.s, el]));
    bindFiring();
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
    firingEls = null;
    panel.querySelector('.panel__back').addEventListener('click', () => onSelect(null));
    bindDeeper();
  }

  function setText(el, text, tone) {
    if (!el || (el.textContent === text && el.dataset.tone === tone)) return;
    el.textContent = text;
    el.dataset.tone = tone;
  }

  return {
    setPlaying(on) {
      playBtn.textContent = on ? T.controls.pause : T.controls.play;
      playBtn.setAttribute('aria-pressed', String(on));
    },

    /** Mesin aktif: judul gambar, nomor lembar, tombol pemilih, label tombol penggerak camshaft. */
    setEngine(key, { sheet, sheets, driveToggle }) {
      for (const { key: k, b } of engineBtns) b.setAttribute('aria-pressed', String(k === key));
      activeKey = key;
      $('drawing-title').textContent = T.engines[key].title;
      $('sheet').textContent = `${sheet} / ${sheets}`;
      toggles.drive.textContent = T.controls[driveToggle];
      shownStroke = null;
    },

    /** Info silinder mesin aktif + silinder yang sedang dijelaskan (fokus). */
    setCylinders({ count, offsets, focus, firingOrder, cycle }) {
      cyl = { count, offsets, focus, firingOrder: firingOrder ?? '', cycle };
      angleInput.max = String(cycle.length - 1);
      renderStrip();
      shownStroke = null; // render ulang panel
    },

    setLoading(text) {
      $('loader-title').textContent = text;
    },

    /** Tampilkan info komponen (key dari TEXT.parts) atau kembali ke penjelasan siklus (null). */
    showPart(key) {
      shownPart = key;
      shownStroke = null;
      if (key) renderPart(key);
    },

    /**
     * Dipanggil setiap kali sudut berubah.
     * @param pose  hasil engine.setAngle ({ deg, cyls: [...] })
     * @param fx    status efek per silinder ([{ ignite, flame }])
     */
    update(pose, fx) {
      const g = pose.deg;
      angleInput.value = Math.round(g);
      angleOut.textContent = `${String(Math.round(g)).padStart(3, '0')}°`;
      marker.style.left = `${(g / cyl.cycle.length) * 100}%`;
      for (const sg of segments) sg.b.classList.toggle('is-current', g >= sg.start && g < sg.end);

      if (shownPart) return;
      const k = pose.cyls[cyl.focus - 1];
      const f = fx[cyl.focus - 1];
      const s = phaseAt(cyl.cycle, k.deg);
      if (shownStroke !== s.key) {
        shownStroke = s.key;
        renderStroke(s.key, s.index);
      }
      const v = T.panel.values;
      const crank = k.deg % 360;
      const piston = crank < 2 || crank > 358 ? v.tdc : Math.abs(crank - 180) < 2 ? v.bdc
        : crank < 180 ? v.down : v.up;
      const firing = f.ignite > 0 || (!is2T() && f.flame > 0.3);
      setText(statusEls?.piston, piston, 'plain');
      setText(statusEls?.intake, k.intakeLift > 0.05 ? v.open : v.closed, k.intakeLift > 0.05 ? 'mixture' : 'off');
      setText(statusEls?.exhaust, k.exhaustLift > 0.05 ? v.open : v.closed, k.exhaustLift > 0.05 ? 'exhaust' : 'off');
      setText(statusEls?.spark, firing ? v.on : v.off, firing ? 'combustion' : 'off');
      setText(statusEls?.injection, firing ? v.spraying : v.off, firing ? 'fuel' : 'off');
      setText(statusEls?.ports, k.portOpen > 0.02 ? v.open : v.closed, k.portOpen > 0.02 ? 'air' : 'off');

      if (firingEls) {
        pose.cyls.forEach((kc, n) => {
          const key = phaseAt(cyl.cycle, kc.deg).key;
          setText(firingEls[n + 1], S()[key].name, key);
        });
      }
    },
  };
}
