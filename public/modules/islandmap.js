// Client Island: every client from the "clients" store appears as a pin on a fictional island drawn in SVG.
// A pin's position comes from a hash of the client's name (same name = same spot, always on land, never
// in the lake). Pin color = status (active / lead / churned). Tap a pin or a list entry for details.
// Reads the "clients" store only; nothing is saved. The island and its place names are imaginary.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1000, H = 650;
  const COAST = [[150, 320], [190, 230], [270, 170], [380, 140], [470, 90], [580, 110], [680, 95], [780, 150], [850, 230], [880, 320],
    [860, 410], [800, 470], [720, 520], [620, 560], [520, 540], [430, 580], [330, 560], [250, 500], [190, 440], [160, 380]];
  const LAKE = { x: 600, y: 300, rx: 55, ry: 32 };
  const PLACES = [
    { name: 'Mount Spreadsheet', x: 485, y: 245 },
    { name: 'Llama Ridge', x: 320, y: 230 },
    { name: 'Lake Liquidity', x: 600, y: 352 },
    { name: 'Invoice Hills', x: 745, y: 280 },
    { name: 'KPI Plains', x: 420, y: 390 },
    { name: 'Churn Cove', x: 265, y: 445 },
    { name: 'Pivot Point', x: 790, y: 420 },
    { name: 'Lead Lagoon Beach', x: 545, y: 495 },
  ];
  const STATUS = {
    active: { label: 'Active', color: '#5fd38d' },
    lead: { label: 'Lead', color: '#FFB06D' },
    churned: { label: 'Churned', color: '#FF7369' },
  };
  const statusOf = (c) => STATUS[c.status] || { label: c.status || 'Unknown', color: '#9a9cab' };

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function inside(x, y) {
    let inn = false;
    for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
      const [xi, yi] = COAST[i], [xj, yj] = COAST[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inn = !inn;
    }
    return inn;
  }
  function edgeDist(x, y) {
    let best = Infinity;
    for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
      const [ax, ay] = COAST[j], [bx, by] = COAST[i];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
    }
    return best;
  }
  const inLake = (x, y) => ((x - LAKE.x) / (LAKE.rx + 18)) ** 2 + ((y - LAKE.y) / (LAKE.ry + 22)) ** 2 < 1;

  const cache = new Map();
  function spot(name) {
    const key = String(name || '').trim().toLowerCase();
    if (cache.has(key)) return cache.get(key);
    const r = rng(hash(`island|${key}`));
    let p = { x: 420, y: 380 };
    for (let i = 0; i < 400; i++) {
      const x = 160 + r() * 720, y = 100 + r() * 480;
      if (inside(x, y) && !inLake(x, y) && edgeDist(x, y) >= 30) { p = { x: Math.round(x), y: Math.round(y) }; break; }
    }
    cache.set(key, p);
    return p;
  }
  const nearest = (p) => PLACES.reduce((b, pl) => (Math.hypot(pl.x - p.x, pl.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? pl : b), PLACES[0]);
  function coords(p) {
    const lat = ((H / 2 - p.y) / H) * 40, lon = ((p.x - W / 2) / W) * 60;
    return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  }

  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, String(v));
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    return el;
  }
  function coastPath() {
    const n = COAST.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m = mid(COAST[n - 1], COAST[0]);
    let d = `M${m[0]},${m[1]}`;
    for (let i = 0; i < n; i++) { const p = COAST[i], q = mid(p, COAST[(i + 1) % n]); d += ` Q${p[0]},${p[1]} ${q[0]},${q[1]}`; }
    return `${d}Z`;
  }

  function scenery() {
    const d = coastPath();
    const g = s('g', { 'aria-hidden': 'true' });
    g.append(
      s('defs', {}, s('radialGradient', { id: 'im-sea', cx: '50%', cy: '50%', r: '70%' },
        s('stop', { offset: '0%', 'stop-color': '#1b6f8c' }), s('stop', { offset: '100%', 'stop-color': '#0b3045' }))),
      s('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#im-sea)' }),
      ...[[60, 80], [880, 70], [70, 560], [900, 560], [50, 330], [935, 330], [500, 35], [520, 625], [250, 60], [760, 610]].map(([x, y]) =>
        s('path', { d: `M${x} ${y} q10 -8 20 0 t20 0`, fill: 'none', stroke: '#8fd3e6', 'stroke-width': 2, opacity: 0.45, 'stroke-linecap': 'round' })),
      s('ellipse', { cx: 90, cy: 150, rx: 24, ry: 12, fill: '#e8d29a' }),
      s('ellipse', { cx: 930, cy: 470, rx: 18, ry: 10, fill: '#e8d29a' }),
      s('ellipse', { cx: 705, cy: 610, rx: 14, ry: 7, fill: '#e8d29a' }),
      s('path', { d, fill: 'none', stroke: '#3aa6b9', 'stroke-width': 64, 'stroke-linejoin': 'round', opacity: 0.35 }),
      s('path', { d, fill: '#e8d29a', stroke: '#e8d29a', 'stroke-width': 26, 'stroke-linejoin': 'round' }),
      s('path', { d, fill: '#3f8f4e' }),
      s('ellipse', { cx: 330, cy: 250, rx: 75, ry: 42, fill: '#357a42' }),
      s('ellipse', { cx: 745, cy: 300, rx: 62, ry: 46, fill: '#357a42' }),
      s('ellipse', { cx: 420, cy: 410, rx: 90, ry: 40, fill: '#4b9c55' }),
      s('ellipse', { cx: LAKE.x, cy: LAKE.y, rx: LAKE.rx, ry: LAKE.ry, fill: '#2f86a8', stroke: '#bfe3ee', 'stroke-width': 3 }),
      s('polygon', { points: '440,220 475,160 510,220', fill: '#7d7a6e' }),
      s('polygon', { points: '465,177 475,160 485,177', fill: '#f4f4f4' }),
      s('polygon', { points: '490,224 522,178 554,224', fill: '#6c695f' }),
      s('polygon', { points: '513,191 522,178 531,191', fill: '#f4f4f4' }),
      ...[[210, 360], [820, 300], [610, 520], [380, 505], [700, 175], [300, 190]].map(([x, y]) =>
        s('text', { x, y, 'font-size': 22, 'text-anchor': 'middle' }, '🌴')),
      ...PLACES.map((p) => s('text', { x: p.x, y: p.y, 'text-anchor': 'middle', 'font-size': 15, 'font-style': 'italic', 'font-weight': 700,
        fill: '#f4f1e6', stroke: '#1f3d26', 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': 'Georgia, serif' }, p.name)),
      s('g', { transform: 'translate(935 95)' },
        s('circle', { r: 30, fill: 'rgba(0,0,0,.25)', stroke: '#cfe8f0', 'stroke-width': 2 }),
        s('polygon', { points: '0,-24 7,0 0,-5 -7,0', fill: '#FF7369' }),
        s('polygon', { points: '0,24 7,0 0,5 -7,0', fill: '#cfe8f0' }),
        s('text', { y: -34, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#cfe8f0' }, 'N')),
      s('text', { x: 28, y: 632, 'font-size': 18, 'font-weight': 800, fill: '#cfe8f0', 'font-family': 'Georgia, serif' }, 'Client Island · not to scale, not real'),
    );
    return g;
  }

  const css = document.createElement('style');
  css.textContent = `
    .im-wrap { overflow-x: auto; border-radius: 14px; border: 1px solid #1e2029; background: #0b3045; margin-top: 12px; }
    .im-map { display: block; width: 100%; min-width: 620px; height: auto; }
    .im-pin { cursor: pointer; }
    .im-pin:focus { outline: none; }
    .im-pin:focus-visible .im-drop { stroke: #fff; stroke-width: 3; }
    .im-chip[aria-pressed="true"] { background: #1f2130; color: #fff; border-color: #FFB06D; }
    .im-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; margin-top: 10px; }
    .im-item { display: flex; gap: 8px; align-items: center; text-align: left; background: #14161d; border: 1px solid #1e2029; border-radius: 10px; padding: 8px 10px; color: inherit; font: inherit; cursor: pointer; min-width: 0; }
    .im-item:hover { border-color: #2b2e3a; }
    .im-item[aria-pressed="true"] { border-color: #FFB06D; background: #1f1a14; }
    .im-dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }`;
  document.head.append(css);

  let redraw = null;
  Factory.on('store:clients', () => { if (redraw) redraw(); });

  Factory.register({
    id: 'islandmap', name: 'Client Island', icon: '🏝️', order: 23,
    render(el, { h, store, go }) {
      const clients = store('clients');
      let filter = 'all';
      let selectedId = null;

      const search = h('input', { type: 'search', placeholder: 'Find a client on the island…', 'aria-label': 'Search clients on the map' });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Filter by status', style: { marginTop: '10px' } });
      const pins = s('g', {});
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'im-map', role: 'group', 'aria-label': 'Map of Client Island with client pins' }, scenery(), pins);
      const wrap = h('div', { class: 'im-wrap' }, svg);
      const info = h('div', { 'aria-live': 'polite', style: { marginTop: '12px', scrollMarginTop: '12px' } });
      const count = h('p', { class: 'muted', style: { margin: '16px 0 0', fontSize: '13px' } });
      const list = h('div', { class: 'im-list' });

      const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

      function select(id, fromList) {
        selectedId = selectedId === id && !fromList ? null : id;
        draw();
        if (selectedId) {
          const c = clients.get(selectedId);
          if (c && wrap.scrollWidth > wrap.clientWidth) {
            const p = spot(c.name);
            wrap.scrollLeft = (p.x / W) * svg.clientWidth - wrap.clientWidth / 2;
          }
          if (fromList) wrap.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' });
        }
      }

      function drawInfo() {
        const c = selectedId ? clients.get(selectedId) : null;
        if (!c) {
          info.replaceChildren(h('p', { class: 'muted', style: { margin: '0' } }, clients.all().length
            ? 'Tap a pin (or a name below) to see who lives there.'
            : 'The island is empty. Open Clients to create the demo list.'));
          return;
        }
        const st = statusOf(c);
        const p = spot(c.name);
        const fact = (label, value) => h('div', { style: { minWidth: '0' } },
          h('div', { class: 'muted', style: { fontSize: '12px' } }, label),
          h('div', { style: { wordBreak: 'break-word' } }, value));
        info.replaceChildren(h('section', { class: 'card', 'aria-label': `Details for ${c.name || 'client'}`, style: { borderColor: st.color } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('b', { style: { fontSize: '17px', wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `📍 ${c.name || 'Unnamed client'}`),
            h('span', { class: 'pill', style: { color: st.color, borderColor: st.color } }, st.label)),
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', marginTop: '10px' } },
            fact('Island neighborhood', `Near ${nearest(p).name}`),
            fact('Imaginary coordinates', coords(p)),
            fact('Plan', c.plan || '—'),
            fact('Email', c.email || '—'),
            fact('Mailing address', c.address || '—')),
          h('div', { class: 'row', style: { marginTop: '10px' } },
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { selectedId = null; draw(); } }, 'Close'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => go('clients') }, '👥 Open Clients'))));
      }

      function draw() {
        if (!svg.isConnected) { if (redraw === draw) redraw = null; return; }
        const all = clients.all();
        if (selectedId && !clients.get(selectedId)) selectedId = null;
        const n = (k) => all.filter((c) => c.status === k).length;
        chips.replaceChildren(...[['all', `All · ${all.length}`], ['active', `🟢 Active · ${n('active')}`], ['lead', `🟠 Leads · ${n('lead')}`], ['churned', `🔴 Churned · ${n('churned')}`]]
          .map(([k, label]) => h('button', { class: 'btn line sm im-chip', type: 'button', 'aria-pressed': String(filter === k), onclick: () => { filter = k; draw(); } }, label)));

        const q = search.value.trim().toLowerCase();
        const shown = all.filter((c) => filter === 'all' || c.status === filter);
        const matches = (c) => !q || String(c.name || '').toLowerCase().includes(q);
        const ordered = shown.slice().sort((a, b) => spot(a.name).y - spot(b.name).y);
        const sel = ordered.find((c) => c.id === selectedId);
        const drawOrder = sel ? ordered.filter((c) => c !== sel).concat(sel) : ordered;

        pins.replaceChildren(...drawOrder.map((c) => {
          const p = spot(c.name);
          const st = statusOf(c);
          const on = c.id === selectedId;
          const hit = matches(c);
          return s('g', {
            class: 'im-pin', tabindex: 0, role: 'button', 'aria-pressed': String(on),
            'aria-label': `${c.name || 'Unnamed client'}, ${st.label}, near ${nearest(p).name}`,
            transform: `translate(${p.x} ${p.y}) scale(${on ? 1.45 : 1})`,
            opacity: !hit ? 0.18 : c.status === 'churned' ? 0.7 : 1,
            onclick: () => select(c.id),
            onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(c.id); } },
          },
            s('title', {}, `${c.name || 'Unnamed client'} (${st.label})`),
            s('ellipse', { cx: 0, cy: 2, rx: 8, ry: 3, fill: 'rgba(0,0,0,.35)' }),
            s('path', { class: 'im-drop', d: 'M0 0C-5 -9 -12 -15 -12 -24a12 12 0 1 1 24 0c0 9 -7 15 -12 24z', fill: st.color, stroke: on ? '#fff' : '#111', 'stroke-width': on ? 2.5 : 1.5 }),
            s('circle', { cx: 0, cy: -24, r: 5, fill: '#111', opacity: 0.55 }));
        }));

        const listed = shown.filter(matches).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
        count.textContent = `${shown.length} client${shown.length === 1 ? '' : 's'} on the map${q ? ` · ${listed.length} match${listed.length === 1 ? '' : 'es'} "${search.value.trim()}"` : ''}`;
        list.replaceChildren(...(listed.length ? listed.map((c) => {
          const st = statusOf(c);
          return h('button', { class: 'im-item', type: 'button', 'aria-pressed': String(c.id === selectedId), onclick: () => select(c.id, true) },
            h('span', { class: 'im-dot', style: { background: st.color }, 'aria-hidden': 'true' }),
            h('span', { style: { minWidth: '0' } },
              h('div', { style: { fontWeight: '700', wordBreak: 'break-word' } }, c.name || 'Unnamed client'),
              h('div', { class: 'muted', style: { fontSize: '12px' } }, `Near ${nearest(spot(c.name)).name}`)));
        }) : [h('p', { class: 'muted', style: { margin: '0' } }, all.length ? 'No clients match.' : 'No clients yet.')]));
        drawInfo();
      }

      search.addEventListener('input', draw);

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '8px' } },
          h('span', { class: 'muted' }, 'Every client lives somewhere on Client Island. Their spot is decided by the stars (well, a hash of their name).'),
          h('span', { class: 'pill demo' }, 'Imaginary island')),
        h('div', { class: 'card' }, search, chips),
        wrap,
        info,
        count,
        list,
      );
      redraw = draw;
      draw();
    },
  });
})();
