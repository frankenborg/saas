// Procrastination Tracker: time tracking for the things we do instead of work.
// Start/stop a timer per category, or log minutes by hand. Shows a weekly pie chart drawn with SVG.
// Finished entries go to the "procrastination" store (local only): { category, start, duration (ms) }.
// The running timer survives navigation/reloads under a meta key. Emits "procrastination:logged".
(() => {
  const KEY = 'saasfactory-meta.procrastinationTimer'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const DAY = 24 * 60 * 60 * 1000;
  const MAX = DAY; // a single session is capped at 24 hours
  const CATS = [
    { id: 'pretending', label: 'Pretending to Work', emoji: '🧐', color: '#FF7369' },
    { id: 'desktop', label: 'Reorganising Desktop', emoji: '🗂️', color: '#FFB06D' },
    { id: 'lunch', label: 'Long Lunch', emoji: '🍝', color: '#5fd38d' },
    { id: 'coffee', label: '"Quick" Coffee Break', emoji: '☕', color: '#7dd3fc' },
    { id: 'scrolling', label: 'Doomscrolling', emoji: '📱', color: '#c084fc' },
    { id: 'apps', label: 'Researching Productivity Apps', emoji: '🔎', color: '#f472b6' },
    { id: 'watercooler', label: 'Watercooler Diplomacy', emoji: '🚰', color: '#facc15' },
    { id: 'renaming', label: 'Renaming Files', emoji: '🏷️', color: '#a3a3ff' },
  ];
  const OTHER = { id: 'other', label: 'Other', emoji: '❓', color: '#8b8d9a' };
  const catOf = (id) => CATS.find((c) => c.id === id) || OTHER;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, ...kids) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
    for (const k of kids) if (k != null) e.append(k instanceof Node ? k : String(k));
    return e;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const clock = (ms) => { const s = Math.floor(Math.max(0, ms) / 1000); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
  const fmt = (ms) => {
    const m = Math.round(Math.max(0, ms) / 60000);
    if (m < 1) return '<1 min';
    const hh = Math.floor(m / 60), mm = m % 60;
    return hh ? `${hh} h${mm ? ` ${mm} min` : ''}` : `${mm} min`;
  };
  const weekStart = (offset) => { const n = new Date(); const day = (n.getDay() + 6) % 7; return new Date(n.getFullYear(), n.getMonth(), n.getDate() - day + offset * 7); };
  const verdict = (ms) => {
    const h = ms / 3600000;
    if (h <= 0) return 'Suspiciously productive week. HR has been notified.';
    if (h < 2) return 'Amateur hour. Literally. You can do less than this.';
    if (h < 8) return 'Solid procrastination. You are getting good at not getting good.';
    if (h < 20) return 'Impressive avoidance. Your to-do list is filing a complaint.';
    return 'Legendary. You have achieved full-time procrastination. Promotion pending.';
  };

  function loadTimer() {
    try {
      const t = JSON.parse(localStorage.getItem(KEY));
      if (t && CATS.some((c) => c.id === t.cat) && Number.isFinite(Number(t.startedAt))) return { cat: t.cat, startedAt: Number(t.startedAt) };
    } catch { /* corrupt */ }
    return null;
  }
  const saveTimer = (t) => { try { if (t) localStorage.setItem(KEY, JSON.stringify(t)); else localStorage.removeItem(KEY); } catch { /* blocked */ } };

  function pie(slices, total) {
    const cx = 100, cy = 100, r = 92;
    const root = svg('svg', { viewBox: '0 0 200 200', width: '220', height: '220', role: 'img', style: 'max-width:100%;height:auto;display:block' });
    const desc = total ? slices.map((s) => `${s.cat.label} ${Math.round((s.ms / total) * 100)}%`).join(', ') : 'No procrastination logged this week';
    root.setAttribute('aria-label', `Weekly pie chart: ${desc}`);
    if (!total) {
      root.append(svg('circle', { cx, cy, r, fill: '#1f2130' }),
        svg('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', fill: '#8b8d9a', 'font-size': '14', 'font-family': 'system-ui, sans-serif' }, 'Nothing yet'));
      return root;
    }
    let a = -Math.PI / 2;
    for (const s of slices) {
      const frac = s.ms / total;
      const title = svg('title', {}, `${s.cat.label}: ${fmt(s.ms)} (${Math.round(frac * 100)}%)`);
      if (frac >= 0.9999) { root.append(svg('circle', { cx, cy, r, fill: s.cat.color }, title)); break; }
      const b = a + frac * Math.PI * 2;
      const x0 = cx + r * Math.cos(a), y0 = cy + r * Math.sin(a);
      const x1 = cx + r * Math.cos(b), y1 = cy + r * Math.sin(b);
      const large = b - a > Math.PI ? 1 : 0;
      root.append(svg('path', {
        d: `M${cx} ${cy} L${x0.toFixed(3)} ${y0.toFixed(3)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(3)} ${y1.toFixed(3)} Z`,
        fill: s.cat.color, stroke: '#14161d', 'stroke-width': '2', 'stroke-linejoin': 'round',
      }, title));
      a = b;
    }
    return root;
  }

  Factory.register({
    id: 'procrastination', name: 'Procrastination', icon: '⏳', order: 32,
    render(el, { h, store, toast, emit }) {
      const log = store('procrastination');
      let timer = loadTimer();
      let offset = 0;

      // --- Timer
      const catSel = h('select', { id: 'pc-cat' }, ...CATS.map((c) => h('option', { value: c.id }, `${c.emoji} ${c.label}`)));
      if (timer) catSel.value = timer.cat;
      const elapsedEl = h('div', { style: { fontSize: 'clamp(36px, 11vw, 56px)', fontWeight: '900', lineHeight: '1.1', fontVariantNumeric: 'tabular-nums' } });
      const nowEl = h('div', { class: 'muted', 'aria-live': 'polite' });
      const startBtn = h('button', { class: 'btn', type: 'button' });

      function save(cat, start, duration, how) {
        const rec = log.add({ category: cat, start, duration: Math.min(MAX, Math.round(duration)) });
        emit('procrastination:logged', rec);
        toast(`${catOf(cat).emoji} Logged ${fmt(rec.duration)} of ${catOf(cat).label}${how || ''}`);
        drawWeek();
      }

      startBtn.addEventListener('click', () => {
        if (timer) {
          const d = Date.now() - timer.startedAt;
          const t = timer; timer = null; saveTimer(null);
          if (d < 1000) toast('That was too short to count. Try harder at not trying.');
          else save(t.cat, t.startedAt, d);
        } else {
          const cat = CATS.some((c) => c.id === catSel.value) ? catSel.value : CATS[0].id;
          timer = { cat, startedAt: Date.now() }; saveTimer(timer);
          toast(`${catOf(cat).emoji} Procrastination started. Look busy.`);
        }
        tick();
      });
      catSel.addEventListener('change', () => {
        if (!timer || catSel.value === timer.cat || !CATS.some((c) => c.id === catSel.value)) return;
        // Switching category while running: log the old part, continue with the new one.
        const d = Date.now() - timer.startedAt;
        if (d >= 1000) save(timer.cat, timer.startedAt, d, ' (switched)');
        timer = { cat: catSel.value, startedAt: Date.now() }; saveTimer(timer); tick();
      });

      function tick() {
        if (timer) {
          const c = catOf(timer.cat);
          elapsedEl.textContent = clock(Math.min(MAX, Date.now() - timer.startedAt));
          elapsedEl.style.color = c.color;
          const txt = `Currently: ${c.emoji} ${c.label}`;
          if (nowEl.textContent !== txt) nowEl.textContent = txt;
          startBtn.textContent = '⏹ Stop & log';
        } else {
          elapsedEl.textContent = clock(0);
          elapsedEl.style.color = '#e9e9ee';
          if (nowEl.textContent !== 'Not procrastinating. Suspicious.') nowEl.textContent = 'Not procrastinating. Suspicious.';
          startBtn.textContent = '▶ Start procrastinating';
        }
      }

      // --- Manual entry
      const mCat = h('select', { id: 'pc-m-cat' }, ...CATS.map((c) => h('option', { value: c.id }, `${c.emoji} ${c.label}`)));
      const mMin = h('input', { id: 'pc-m-min', type: 'number', min: 1, max: 1440, step: 1, inputmode: 'numeric', value: 15 });
      const mDate = h('input', { id: 'pc-m-date', type: 'date', value: iso(new Date()) });
      function addManual() {
        const min = Math.round(Number(mMin.value));
        if (!Number.isFinite(min) || min < 1 || min > 1440) { toast('Enter between 1 and 1440 minutes'); return; }
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(mDate.value || '');
        if (!m) { toast('Pick a date'); return; }
        const d = new Date(+m[1], +m[2] - 1, +m[3]);
        const now = new Date();
        const start = iso(d) === iso(now) ? Math.max(d.getTime(), now.getTime() - min * 60000) : d.getTime() + 12 * 3600000;
        const cat = CATS.some((c) => c.id === mCat.value) ? mCat.value : CATS[0].id;
        save(cat, start, min * 60000);
      }
      mMin.addEventListener('keydown', (e) => { if (e.key === 'Enter') addManual(); });

      // --- Week view
      const weekLabel = h('b', { style: { flex: '1', textAlign: 'center', minWidth: '0' } });
      const prevBtn = h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Previous week', onclick: () => { offset--; drawWeek(); } }, '←');
      const nextBtn = h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Next week', onclick: () => { if (offset < 0) { offset++; drawWeek(); } } }, '→');
      const pieHolder = h('div', { style: { flex: '0 1 220px', minWidth: '160px', margin: '0 auto' } });
      const legend = h('ul', { style: { listStyle: 'none', margin: '0', padding: '0', flex: '1 1 220px', minWidth: '0', display: 'grid', gap: '6px' } });
      const totalEl = h('div', { class: 'big' });
      const topEl = h('div', { class: 'big', style: { fontSize: '20px', wordBreak: 'break-word' } });
      const verdictEl = h('p', { style: { margin: '10px 0 0', fontStyle: 'italic', color: '#FFB06D' } });
      const list = h('div', { class: 'list' });

      function drawWeek() {
        const ws = weekStart(offset);
        const we = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 7);
        weekLabel.textContent = `${offset === 0 ? 'This week' : offset === -1 ? 'Last week' : 'Week'} · ${ws.toLocaleDateString()} – ${new Date(we.getTime() - 1).toLocaleDateString()}`;
        nextBtn.disabled = offset >= 0;
        nextBtn.style.opacity = offset >= 0 ? '.4' : '1';

        const entries = log.all().filter((x) => { const t = Number(x.start || x.created); return t >= ws.getTime() && t < we.getTime(); })
          .sort((a, b) => Number(b.start || b.created) - Number(a.start || a.created));
        const sums = new Map();
        for (const x of entries) { const c = catOf(x.category); sums.set(c.id, (sums.get(c.id) || 0) + (Number(x.duration) || 0)); }
        const slices = [...sums.entries()].map(([id, ms]) => ({ cat: catOf(id), ms })).filter((s) => s.ms > 0).sort((a, b) => b.ms - a.ms);
        const total = slices.reduce((s, x) => s + x.ms, 0);

        pieHolder.replaceChildren(pie(slices, total));
        legend.replaceChildren(...(slices.length ? slices.map((s) => h('li', { class: 'row', style: { flexWrap: 'nowrap', gap: '10px' } },
          h('span', { 'aria-hidden': 'true', style: { width: '14px', height: '14px', borderRadius: '4px', background: s.cat.color, flex: '0 0 auto' } }),
          h('span', { style: { flex: '1', minWidth: '0', wordBreak: 'break-word' } }, `${s.cat.emoji} ${s.cat.label}`),
          h('span', { style: { fontWeight: '800', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } }, `${fmt(s.ms)} · ${Math.round((s.ms / total) * 100)}%`)))
          : [h('li', { class: 'muted' }, 'No procrastination logged this week. Start the timer above.')]));
        totalEl.textContent = fmt(total);
        topEl.textContent = slices.length ? `${slices[0].cat.emoji} ${slices[0].cat.label}` : '—';
        verdictEl.textContent = verdict(total);

        if (!entries.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No entries this week.')); return; }
        list.replaceChildren(...entries.map((x) => {
          const c = catOf(x.category);
          return h('div', { class: 'card', style: { padding: '12px', borderLeft: `3px solid ${c.color}` } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, `${c.emoji} ${c.label}`),
                h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '2px' } }, new Date(Number(x.start || x.created)).toLocaleString())),
              h('span', { style: { fontWeight: '800', fontVariantNumeric: 'tabular-nums' } }, fmt(x.duration)),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete ${c.label} entry`, onclick: () => { log.remove(x.id); toast('Entry deleted. It never happened.'); drawWeek(); } }, 'Delete')));
        }));
      }

      el.append(
        h('p', { class: 'muted' }, 'Track the time you spend not working. Billable to nobody. Stored only in this browser.'),
        h('div', { class: 'card' },
          h('label', { for: 'pc-cat', style: { marginTop: '0' } }, 'What are you avoiding work with?'), catSel,
          h('div', { style: { textAlign: 'center', margin: '18px 0 8px' } }, elapsedEl, nowEl),
          h('div', { class: 'row', style: { justifyContent: 'center' } }, startBtn)),
        h('div', { class: 'card', style: { marginTop: '16px' } },
          h('h3', {}, '✍️ Log time by hand'),
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'pc-m-cat' }, 'Category'), mCat),
            h('div', {}, h('label', { for: 'pc-m-min' }, 'Minutes'), mMin),
            h('div', {}, h('label', { for: 'pc-m-date' }, 'Date'), mDate)),
          h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn', type: 'button', onclick: addManual }, 'Log it'))),
        h('section', { class: 'card', 'aria-label': 'Weekly breakdown', style: { marginTop: '16px' } },
          h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, prevBtn, weekLabel, nextBtn),
          h('div', { class: 'row', style: { marginTop: '14px', gap: '20px', alignItems: 'center' } }, pieHolder, legend),
          verdictEl),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Procrastinated this week'), totalEl),
          h('div', { class: 'card' }, h('h3', {}, 'Favourite distraction'), topEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Entries'),
        list,
      );

      tick(); drawWeek();
      const iv = setInterval(() => { if (!el.isConnected || !el.contains(elapsedEl)) { clearInterval(iv); return; } if (timer) tick(); }, 1000);
    },
  });
})();
