// Pivot: a big PIVOT button that randomly changes the company's industry and tagline ("We are now Uber for socks").
// Shows on the Dashboard (via the "dashboard:widgets" event) and as its own module with the full pivot history.
// Every pivot is saved in the "pivots" store (local only); the newest one is the current company identity.
(() => {
  const ORIGINAL = { industry: 'B2B SaaS', tagline: 'We build software that builds software.' };
  const BRANDS = ['Uber', 'Airbnb', 'Netflix', 'Tinder', 'Spotify', 'Slack', 'Tesla', 'LinkedIn', 'TikTok', 'Amazon', 'Duolingo', 'Peloton', 'Instagram', 'Shopify', 'Zoom', 'Wikipedia', 'Fitbit', 'Roomba'];
  const THINGS = [
    ['socks', 'Hosiery'], ['houseplants', 'Botanical logistics'], ['goats', 'Livestock tech'], ['spreadsheets', 'Enterprise data'],
    ['sandwiches', 'Food & beverage'], ['grandmas', 'Elder care'], ['tax returns', 'FinTech'], ['lost umbrellas', 'Weather tech'],
    ['pigeons', 'Avian telecom'], ['parking spaces', 'Mobility'], ['dad jokes', 'Comedy-as-a-Service'], ['cheese', 'Dairy tech'],
    ['haircuts', 'Beauty tech'], ['bananas', 'AgriTech'], ['mattresses', 'SleepTech'], ['karaoke', 'Entertainment'],
    ['tupperware lids', 'Kitchen SaaS'], ['left shoes', 'Footwear'], ['sticky notes', 'Office supplies'], ['ice cubes', 'Cold chain'],
    ['sourdough starters', 'Artisanal biotech'], ['traffic cones', 'Infrastructure'], ['rubber ducks', 'DevOps'], ['naps', 'Wellness'],
    ['puddles', 'Climate tech'], ['office chairs', 'Workplace experience'], ['birthday candles', 'Event tech'], ['staplers', 'Hardware'],
  ];
  const SUFFIX = ['but with AI', 'on the blockchain', 'for enterprises', 'with a monthly subscription', 'in the metaverse', 'for Gen Z', 'with gamification', 'but serverless', 'for pets', '', '', ''];
  const PREFIX = ['AI-powered', 'Decentralized', 'Sustainable', 'On-demand', 'Hyper-local', 'Cloud-native', '', '', ''];
  const REASONS = ['The board had a vision during a yoga retreat.', 'Our biggest client asked for it once, in passing.', 'A competitor did something similar.', 'The CEO read a tweet.',
    'Market research (a poll in the office kitchen).', 'The old product was "too focused".', 'Gerald ate the previous strategy document.', 'The intern suggested it and nobody said no.',
    'Investors wanted more "momentum".', 'Synergy score came back at 161.8%.', 'It came up in a meeting that should have been an email.'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  function sorted(store) { return store.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0)); }
  function current(store) { return sorted(store)[0] || ORIGINAL; }

  function generate() {
    const brand = pick(BRANDS); const [thing, base] = pick(THINGS); const suf = pick(SUFFIX); const pre = pick(PREFIX);
    return {
      industry: `${pre ? `${pre} ` : ''}${base}`,
      tagline: `We are now ${brand} for ${thing}${suf ? ` ${suf}` : ''}.`,
      reason: pick(REASONS),
    };
  }

  function doPivot(store, emit) {
    const cur = current(store);
    let rec = generate(); let tries = 0;
    while (rec.tagline === cur.tagline && tries++ < 10) rec = generate();
    const saved = store.add({ ...rec, fromIndustry: cur.industry, fromTagline: cur.tagline });
    emit('pivot:happened', saved);
    return saved;
  }

  const css = document.createElement('style');
  css.textContent = `
    .pv-card { text-align: center; }
    .pv-ind { display: inline-block; margin-top: 4px; }
    .pv-tag { font-size: clamp(20px, 5vw, 28px); font-weight: 900; line-height: 1.2; margin: 10px 0 4px; word-break: break-word; }
    .pv-btn { height: 64px; padding: 0 44px; font-size: 26px; letter-spacing: .12em; margin-top: 14px; box-shadow: 0 6px 24px rgba(255,115,105,.25); }
    .pv-btn:active { transform: scale(.96); }
    .pv-spin { animation: pv-spin .6s ease-out; }
    @keyframes pv-spin { 0% { transform: rotateY(0) } 50% { transform: rotateY(90deg); opacity: .4 } 100% { transform: rotateY(0) } }
    @media (prefers-reduced-motion: reduce) { .pv-spin { animation: none; } }`;
  document.head.append(css);

  /** The company identity card with the big PIVOT button. */
  function panel(ctx, { onPivot, showLink } = {}) {
    const { h, store, toast, emit, go } = ctx;
    const pivots = store('pivots');
    const ind = h('span', { class: 'pill demo pv-ind' });
    const tag = h('div', { class: 'pv-tag' });
    const meta = h('div', { class: 'muted', style: { fontSize: '13px' } });
    const live = h('div', { 'aria-live': 'polite' }, ind, tag, meta);
    const card = h('div', { class: 'card pv-card' },
      h('h3', {}, 'Our company, right now'), live);

    function draw() {
      const cur = current(pivots); const n = pivots.all().length;
      ind.textContent = `Industry: ${cur.industry || '—'}`;
      tag.textContent = cur.tagline || '';
      meta.textContent = n ? `Pivot #${n} · Why: ${cur.reason || 'Vibes.'}` : 'No pivots yet. The original vision is still intact (for now).';
    }

    const btn = h('button', { class: 'btn pv-btn', type: 'button', onclick: () => {
      const rec = doPivot(pivots, emit);
      card.classList.remove('pv-spin'); void card.offsetWidth; card.classList.add('pv-spin');
      draw(); toast('🔄 PIVOT! New strategy deck incoming');
      if (onPivot) onPivot(rec);
    } }, 'PIVOT');
    card.append(h('div', {}, btn));
    if (showLink) card.append(h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn line sm', type: 'button', onclick: () => go('pivots') }, 'See pivot history')));
    draw();
    return card;
  }

  // Dashboard widget.
  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (el && ctx) el.append(panel(ctx, { showLink: true }));
  });

  Factory.register({
    id: 'pivots', name: 'Pivots', icon: '🔄', order: 5,
    render(el, ctx) {
      const { h, store, toast } = ctx;
      const pivots = store('pivots');
      const list = h('div', { class: 'list' });
      const countEl = h('div', { class: 'big' });

      function drawHistory() {
        const all = sorted(pivots);
        countEl.textContent = String(all.length);
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No pivots yet. Press PIVOT above to reinvent the company.')); return; }
        list.replaceChildren(...all.map((p, i) => h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('span', { class: 'pill' }, `Pivot #${all.length - i} · ${p.industry || '—'}`),
              h('div', { style: { fontWeight: '800', marginTop: '6px', wordBreak: 'break-word' } }, p.tagline || '')),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete pivot ${p.tagline || ''}`, onclick: () => {
              pivots.remove(p.id); toast('Pivot erased from history'); redraw();
            } }, 'Delete')),
          p.fromTagline ? h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '6px', wordBreak: 'break-word' } }, `Previously: ${p.fromTagline} (${p.fromIndustry || '—'})`) : null,
          p.reason ? h('div', { style: { fontSize: '13px', marginTop: '4px', fontStyle: 'italic', color: '#FFB06D' } }, `Why: ${p.reason}`) : null,
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, new Date(p.created).toLocaleString()))));
      }

      const holder = h('div');
      function redraw() { holder.replaceChildren(panel(ctx, { onPivot: drawHistory })); drawHistory(); }

      const clearBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!pivots.all().length) return;
        if (!confirm('Erase all pivots and go back to the original vision?')) return;
        pivots.all().forEach((p) => pivots.remove(p.id)); toast('Back to the original vision'); redraw();
      } }, 'Back to the original vision');

      el.append(
        h('p', { class: 'muted' }, 'Not finding product-market fit? Pivot! Each press gives the company a random new industry and tagline. (Just for fun.)'),
        holder,
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Total pivots'), countEl)),
        h('div', { class: 'row', style: { justifyContent: 'space-between', margin: '24px 0 0' } },
          h('h2', { style: { fontSize: '17px', margin: '0' } }, 'Pivot history'), clearBtn),
        list,
      );
      redraw();
    },
  });
})();
