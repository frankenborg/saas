// Loyalty: clients earn points for each paid invoice and climb tiers
// (Bronze → Silver → Gold → Platinum → Legendary Llama).
// Points are derived from the "invoices" store (nothing extra is saved):
//   100 per paid invoice + 1 per $10 billed + 50 bonus if paid on or before the due date.
// Adds a card to each client's detail panel ("clients:detail"), a Dashboard widget,
// and a toast when a client reaches a new tier ("invoices:paid"). Emits "loyalty:tierup".
(() => {
  const TIERS = [
    { id: 'bronze', label: 'Bronze', emoji: '🥉', color: '#d08b5b', min: 0 },
    { id: 'silver', label: 'Silver', emoji: '🥈', color: '#c9ccd6', min: 500 },
    { id: 'gold', label: 'Gold', emoji: '🥇', color: '#facc15', min: 1500 },
    { id: 'platinum', label: 'Platinum', emoji: '💎', color: '#7dd3fc', min: 4000 },
    { id: 'llama', label: 'Legendary Llama', emoji: '🦙', color: '#c084fc', min: 10000 },
  ];
  const PERKS = {
    bronze: 'A firm handshake (virtual).',
    silver: 'Their invoices now arrive on slightly shinier paper.',
    gold: 'A personal thank-you note from the CEO (a cat; expect paw prints).',
    platinum: 'Priority seating at the office coffee machine.',
    llama: 'An honorary llama. It spits only at competitors.',
  };
  const DAY = 24 * 60 * 60 * 1000;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const fmt = (n) => Math.max(0, Math.round(n)).toLocaleString();

  function onTime(inv) {
    const d = parse(inv.due);
    const paidAt = Number(inv.paidAt);
    return !!d && Number.isFinite(paidAt) && paidAt < d.getTime() + DAY;
  }
  function pointsFor(inv) {
    if (!inv || !inv.paid) return 0;
    const amt = Math.max(0, Number(inv.amount) || 0);
    return 100 + Math.floor(amt / 10) + (onTime(inv) ? 50 : 0);
  }
  const tierOf = (pts) => TIERS.slice().reverse().find((t) => pts >= t.min) || TIERS[0];
  const nextOf = (t) => TIERS[TIERS.indexOf(t) + 1] || null;

  function summary(clientId, skipId) {
    const paid = Factory.store('invoices').all().filter((i) => i.clientId === clientId && i.paid && i.id !== skipId);
    const points = paid.reduce((s, i) => s + pointsFor(i), 0);
    return { points, paid: paid.length, onTime: paid.filter(onTime).length, tier: tierOf(points) };
  }
  function allSummaries() {
    return Factory.store('clients').all().map((c) => ({ client: c, ...summary(c.id) }))
      .sort((a, b) => b.points - a.points || (a.client.name || '').localeCompare(b.client.name || ''));
  }

  const css = document.createElement('style');
  css.textContent = `
    .ly-bar { height: 10px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 6px; }
    .ly-bar > div { height: 100%; transition: width .3s; }
    .ly-chip[aria-pressed="true"] { background: #1f2130; color: #fff; }
    @media (prefers-reduced-motion: reduce) { .ly-bar > div { transition: none; } }`;
  document.head.append(css);

  function progress(h, s) {
    const next = nextOf(s.tier);
    const pct = next ? Math.min(100, Math.round(((s.points - s.tier.min) / (next.min - s.tier.min)) * 100)) : 100;
    return h('div', {},
      h('div', { class: 'ly-bar', role: 'progressbar', 'aria-label': next ? `Progress to ${next.label}` : 'Top tier reached', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
        h('div', { style: { width: `${pct}%`, background: s.tier.color } })),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } },
        next ? `${fmt(next.min - s.points)} points to ${next.emoji} ${next.label}` : 'Top tier reached. The llama bows to them.'));
  }

  // Tier badge on each client's detail panel.
  Factory.on('clients:detail', ({ el, client }) => {
    if (!el || !client) return;
    const h = Factory.h;
    const s = summary(client.id);
    el.append(h('section', { class: 'card', 'aria-label': `Loyalty for ${client.name || 'this client'}`, style: { marginTop: '10px', borderColor: s.tier.color } },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('h3', { style: { margin: '0' } }, '🏅 Loyalty'),
        h('span', { class: 'pill', style: { color: s.tier.color, borderColor: s.tier.color } }, `${s.tier.emoji} ${s.tier.label}`)),
      h('div', { style: { fontSize: '20px', fontWeight: '800', marginTop: '6px' } }, `${fmt(s.points)} points`),
      h('div', { class: 'muted', style: { fontSize: '13px' } }, `${s.paid} paid invoice${s.paid === 1 ? '' : 's'} · ${s.onTime} on time`),
      progress(h, s),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, `Perk: ${PERKS[s.tier.id]}`)));
  });

  // Tier-up celebration (shown after the Invoices module's own "Paid!" toast).
  Factory.on('invoices:paid', (inv) => {
    if (!inv || !inv.clientId) return;
    const before = tierOf(summary(inv.clientId, inv.id).points);
    const after = summary(inv.clientId).tier;
    if (TIERS.indexOf(after) <= TIERS.indexOf(before)) return;
    const c = Factory.store('clients').get(inv.clientId);
    Factory.emit('loyalty:tierup', { clientId: inv.clientId, tier: after.id });
    setTimeout(() => {
      const t = document.getElementById('toast');
      if (!t) return;
      t.textContent = `${after.emoji} ${(c && c.name) || 'A client'} reached ${after.label}!`;
      t.classList.add('on');
      setTimeout(() => t.classList.remove('on'), 3000);
    }, 2700);
  });

  // Dashboard widget: most loyal client.
  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const top = allSummaries()[0];
    el.append(h('div', { class: 'card', style: { marginTop: '12px' } },
      h('h3', {}, '🏅 Most loyal client'),
      top && top.points > 0
        ? h('div', {}, h('div', { style: { fontWeight: '900', fontSize: '18px', wordBreak: 'break-word' } }, `${top.tier.emoji} ${top.client.name || 'Unnamed client'}`),
          h('div', { class: 'muted', style: { fontSize: '13px' } }, `${fmt(top.points)} points · ${top.tier.label}`))
        : h('div', { class: 'muted' }, 'Nobody yet. Mark an invoice as paid to start earning points.'),
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn line sm', type: 'button', onclick: () => go('loyalty') }, 'Open Loyalty'))));
  });

  Factory.register({
    id: 'loyalty', name: 'Loyalty', icon: '🏅', order: 27,
    render(el, { h, go }) {
      let filter = 'all';
      const search = h('input', { type: 'search', placeholder: 'Search clients…', 'aria-label': 'Search clients' });
      const ladder = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Filter by tier', style: { marginTop: '10px' } });
      const list = h('div', { class: 'list' });

      function draw() {
        const all = allSummaries();
        ladder.replaceChildren(...TIERS.map((t) => {
          const n = all.filter((s) => s.tier.id === t.id).length;
          return h('div', { class: 'card', style: { borderColor: t.color } },
            h('h3', {}, `${t.emoji} ${t.label}`),
            h('div', { class: 'big', style: { color: n ? t.color : '#e9e9ee' } }, String(n)),
            h('div', { class: 'muted', style: { fontSize: '12px' } }, `From ${fmt(t.min)} points`));
        }));
        const opts = [['all', 'All'], ...TIERS.map((t) => [t.id, `${t.emoji} ${t.label}`])];
        chips.replaceChildren(...opts.map(([id, label]) => h('button', {
          class: 'btn line sm ly-chip', type: 'button', 'aria-pressed': String(filter === id), onclick: () => { filter = id; draw(); },
        }, label)));

        if (!all.length) {
          list.replaceChildren(h('p', { class: 'muted' }, 'No clients yet.'), h('button', { class: 'btn sm', type: 'button', onclick: () => go('clients') }, 'Open Clients'));
          return;
        }
        const q = search.value.trim().toLowerCase();
        const rows = all.filter((s) => (filter === 'all' || s.tier.id === filter) && (!q || (s.client.name || '').toLowerCase().includes(q)));
        if (!rows.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No clients match.')); return; }
        list.replaceChildren(...rows.slice(0, 100).map((s, i) => h('div', { class: 'card', style: { borderLeft: `3px solid ${s.tier.color}` } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('b', { style: { wordBreak: 'break-word' } }, `${filter === 'all' && !q && s.points > 0 ? `#${i + 1} ` : ''}${s.client.name || 'Unnamed client'}`),
              h('div', { class: 'muted', style: { fontSize: '13px' } }, `${s.paid} paid invoice${s.paid === 1 ? '' : 's'} · ${s.onTime} on time`)),
            h('div', { style: { textAlign: 'right' } },
              h('span', { class: 'pill', style: { color: s.tier.color, borderColor: s.tier.color } }, `${s.tier.emoji} ${s.tier.label}`),
              h('div', { style: { fontWeight: '800', marginTop: '4px', fontVariantNumeric: 'tabular-nums' } }, `${fmt(s.points)} pts`))),
          progress(h, s))));
        if (rows.length > 100) list.append(h('p', { class: 'muted' }, `Showing the top 100 of ${rows.length}. Use search to find others.`));
      }
      search.addEventListener('input', draw);

      el.append(
        h('p', { class: 'muted' }, 'Clients earn loyalty points for every paid invoice: 100 per invoice, plus 1 point per $10, plus a 50-point bonus when paid on time. Points come straight from your invoices.'),
        h('div', { class: 'row' }, h('button', { class: 'btn sm', type: 'button', onclick: () => go('invoices') }, '🧾 Go to Invoices')),
        ladder,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 8px' } }, 'Loyalty leaderboard'),
        search,
        chips,
        list,
      );
      draw();
    },
  });
})();
