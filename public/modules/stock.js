// Startup stock ticker: a completely fictional share price for "SaaS Factory Inc." (ticker SAAS).
// It reacts to the shared stores through Factory events. New clients raise the price, removed clients
// nudge it down and deleted notes crash it. The price history is saved under a meta key (local only):
//   { price, history: [{ t, p, why }], counts: { clients, notes } }
// Adds a Dashboard widget. Emits "stock:moved" with { price, pct, why }. Not a real stock, not financial advice.
(() => {
  const KEY = 'saasfactory-meta.stock'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const IPO = 100;
  const MAX_POINTS = 120;
  const round2 = (n) => Math.round(n * 100) / 100;
  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const countOf = (name) => { try { return Factory.store(name).all().length; } catch { return 0; } };

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object' && Number.isFinite(Number(s.price))) {
        const history = Array.isArray(s.history) ? s.history
          .filter((x) => x && Number.isFinite(Number(x.p)) && Number.isFinite(Number(x.t)))
          .map((x) => ({ t: Number(x.t), p: Math.max(0.01, Number(x.p)), why: String(x.why || '').slice(0, 120) }))
          .slice(-MAX_POINTS) : [];
        return { price: Math.max(0.01, Number(s.price)), history: history.length ? history : [{ t: Date.now(), p: IPO, why: 'IPO day' }] };
      }
    } catch { /* corrupt */ }
    return { price: IPO, history: [{ t: Date.now(), p: IPO, why: 'IPO day 🔔' }] };
  }
  let state = load();
  // Resync counts on every load so changes made elsewhere (other tabs) don't cause phantom moves.
  let counts = { clients: countOf('clients'), notes: countOf('notes') };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ price: state.price, history: state.history, counts })); } catch { /* full or blocked */ } };
  save();

  function say(text) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = text; t.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 2500);
  }

  let redraw = null;
  function move(pct, why, announce) {
    const before = state.price;
    state.price = Math.max(0.01, round2(before * (1 + pct)));
    state.history.push({ t: Date.now(), p: state.price, why });
    if (state.history.length > MAX_POINTS) state.history = state.history.slice(-MAX_POINTS);
    save();
    const real = before ? (state.price - before) / before : 0;
    Factory.emit('stock:moved', { price: state.price, pct: real, why });
    if (announce) say(`${real >= 0 ? '📈' : '📉'} SAAS ${real >= 0 ? '+' : '−'}${Math.abs(real * 100).toFixed(1)}%: ${why}`);
    if (redraw) redraw();
  }

  Factory.on('store:clients', (items) => {
    const n = Array.isArray(items) ? items.length : 0;
    const diff = n - counts.clients;
    counts.clients = n;
    if (diff > 0) move(Math.min(0.5, diff * (0.02 + Math.random() * 0.04)), diff === 1 ? 'New client signed 🤝' : `${diff} new clients signed 🤝`, diff === 1);
    else if (diff < 0) move(-Math.min(0.3, -diff * (0.01 + Math.random() * 0.02)), diff === -1 ? 'A client left 👋' : `${-diff} clients left 👋`, diff === -1);
    else save();
  });

  Factory.on('store:notes', (items) => {
    const n = Array.isArray(items) ? items.length : 0;
    const diff = n - counts.notes;
    counts.notes = n;
    if (diff < 0) {
      const lines = ['A note was deleted. Investors panic 😱', 'Note shredded. Analysts fear a cover-up 🕵️', 'Deleted note triggers sell-off 🔥', 'Missing memo spooks the market 👻'];
      move(-Math.min(0.6, -diff * (0.15 + Math.random() * 0.2)), lines[Math.floor(Math.random() * lines.length)], true);
    } else save();
  });

  const css = document.createElement('style');
  css.textContent = `
    .stk-chart { width: 100%; height: 120px; display: block; margin-top: 8px; }
    .stk-moves { margin: 8px 0 0; padding: 0; list-style: none; font-size: 13px; }
    .stk-moves li { display: flex; justify-content: space-between; gap: 8px; padding: 3px 0; border-top: 1px solid #1e2029; }
    .stk-moves li span:first-child { min-width: 0; word-break: break-word; }`;
  document.head.append(css);

  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; }

  function chart(points, color) {
    const W = 300, H = 100, P = 4;
    const ps = points.map((x) => x.p);
    let min = Math.min(...ps), max = Math.max(...ps);
    if (max - min < 0.01) { min -= 1; max += 1; }
    const xy = ps.map((p, i) => [ps.length > 1 ? (i / (ps.length - 1)) * W : W / 2, P + (1 - (p - min) / (max - min)) * (H - 2 * P)]);
    const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const first = ps[0], last = ps[ps.length - 1];
    const s = svg('svg', { class: 'stk-chart', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img',
      'aria-label': `Fictional SAAS share price chart: from ${money(first)} to ${money(last)} over ${ps.length} moves` });
    s.append(
      svg('polygon', { points: `0,${H} ${line} ${W},${H}`, fill: color, 'fill-opacity': '0.15' }),
      svg('polyline', { points: line, fill: 'none', stroke: color, 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' }));
    return s;
  }

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h } = ctx;
    const card = h('section', { class: 'card', style: { marginTop: '12px' }, 'aria-label': 'Fictional startup stock price' });
    el.append(card);

    function draw() {
      if (!card.isConnected) { redraw = null; return; }
      const hist = state.history;
      const prev = hist.length > 1 ? hist[hist.length - 2].p : IPO;
      const day = prev ? (state.price - prev) / prev : 0;
      const sinceIpo = (state.price - IPO) / IPO;
      const up = sinceIpo >= 0;
      const color = up ? '#5fd38d' : '#FF7369';
      const pctTxt = (v) => `${v >= 0 ? '▲ +' : '▼ −'}${Math.abs(v * 100).toFixed(1)}%`;
      card.replaceChildren(
        h('div', { class: 'row', style: { justifyContent: 'space-between' } },
          h('h3', { style: { margin: '0' } }, '💹 SAAS · SaaS Factory Inc.'),
          h('span', { class: 'pill demo' }, 'Fictional stock')),
        h('div', { class: 'row', style: { alignItems: 'baseline', gap: '12px', marginTop: '6px' } },
          h('span', { class: 'big', style: { fontVariantNumeric: 'tabular-nums' } }, money(state.price)),
          h('span', { style: { fontWeight: '800', color: day >= 0 ? '#5fd38d' : '#FF7369' } }, `${pctTxt(day)} last move`),
          h('span', { class: 'muted', style: { fontSize: '13px' } }, `${pctTxt(sinceIpo)} since IPO`)),
        chart(hist, color),
        h('ul', { class: 'stk-moves', 'aria-label': 'Latest market news' },
          ...hist.slice(-4).reverse().map((x, i, arr) => {
            const idx = hist.length - 1 - i;
            const before = idx > 0 ? hist[idx - 1].p : null;
            const ch = before ? (x.p - before) / before : 0;
            return h('li', {},
              h('span', {}, x.why || 'Market chatter'),
              h('span', { style: { fontWeight: '700', whiteSpace: 'nowrap', color: before == null ? '#9a9cab' : ch >= 0 ? '#5fd38d' : '#FF7369' } },
                before == null ? money(x.p) : pctTxt(ch)));
          })),
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '10px' } },
          h('span', { class: 'muted', style: { fontSize: '12px' } }, 'Clients push it up, deleted notes crash it. Not real, not financial advice.'),
          h('button', { class: 'btn line sm', type: 'button', onclick: () => {
            if (!confirm('Relaunch the IPO at $100.00? The price history will be cleared.')) return;
            state = { price: IPO, history: [{ t: Date.now(), p: IPO, why: 'Re-IPO 🔔 (fresh start)' }] };
            save(); say('🔔 SAAS relisted at $100.00'); draw();
          } }, '🔔 Re-IPO')));
    }
    redraw = draw;
    draw();
  });
})();
