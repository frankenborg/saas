// Sales Weather: a 7-day "weather forecast" for the sales pipeline.
// Built from real local data (clients, invoices, meetings). Deterministic per day and data, so the same
// data on the same day gives the same forecast. Nothing is stored. Shows on the Dashboard (via
// "dashboard:widgets") and as its own module with the full forecast. Just for fun.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const CONDS = {
    sunny: { emoji: '☀️', label: 'Sunny', phrase: 'Sunny with a chance of upsells', color: '#FFB06D',
      notes: ['Clear skies over the pipeline. Pitch the Enterprise plan.', 'UV index: high. Apply discounts sparingly.', 'Perfect weather for closing. Wear sunglasses to the demo.'] },
    partly: { emoji: '⛅', label: 'Partly cloudy', phrase: 'Partly cloudy with scattered renewals', color: '#7dd3fc',
      notes: ['Some renewals breaking through the clouds.', 'Mild conditions. A good day for a gentle check-in.', 'Cloud cover from "let me loop in procurement".'] },
    rainbow: { emoji: '🌈', label: 'Rainbow', phrase: 'A rainbow of paid invoices', color: '#5fd38d', short: 'payment showers',
      notes: ['Invoices are due: forecasters see a pot of gold.', 'Payment showers expected, followed by a rainbow.', 'High chance of "Paid" appearing in the sky.'] },
    fog: { emoji: '🌫️', label: 'Meeting fog', phrase: 'Dense meeting fog', color: '#9a9cab', short: 'thick meeting fog',
      notes: ['Visibility near zero due to back-to-back syncs.', 'Fog rolling in from the 3 p.m. alignment call.', 'Drive slowly through calendar invites.'] },
    rain: { emoji: '🌧️', label: 'Churn drizzle', phrase: 'Light churn drizzle', color: '#7dd3fc', short: 'churn showers',
      notes: ['Scattered cancellations. Bring a retention umbrella.', 'Some clients may drift away with the clouds.', 'Damp conditions. Offer a win-back coupon.'] },
    storm: { emoji: '⛈️', label: 'Storm', phrase: 'Storm of refund requests', color: '#FF7369', short: 'storm of refund requests',
      notes: ['Thunder from overdue invoices. Secure loose receivables.', 'Lightning risk near the support inbox.', 'Gale-force emails from finance expected.'] },
    snow: { emoji: '❄️', label: 'Budget freeze', phrase: 'Budget freeze', color: '#e9e9ee', short: 'a budget freeze',
      notes: ['Procurement has frozen over. Nothing gets signed.', 'Icy conditions on all purchase orders.', 'Stay indoors and update the CRM.'] },
  };
  const BAD = ['storm', 'rain', 'snow', 'fog'];

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; };
  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function gather(store) {
    const clients = store('clients').all();
    const invoices = store('invoices').all();
    const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const total = clients.length || 1;
    const open = invoices.filter((i) => !i.paid);
    const overdue = open.filter((i) => { const d = parseDay(i.due); return d != null && d < today; });
    const meetings = store('meetings').all().filter((m) => Number(m.created) > Date.now() - 14 * DAY).length;
    return {
      today, clients: clients.length,
      leads: clients.filter((c) => c.status === 'lead').length,
      active: clients.filter((c) => c.status === 'active').length,
      churned: clients.filter((c) => c.status === 'churned').length,
      leadShare: clients.filter((c) => c.status === 'lead').length / total,
      activeShare: clients.filter((c) => c.status === 'active').length / total,
      churnShare: clients.filter((c) => c.status === 'churned').length / total,
      open, overdue: overdue.length, overdueAmount: overdue.reduce((s, i) => s + (Number(i.amount) || 0), 0),
      overdueShare: open.length ? overdue.length / open.length : 0,
      meetings,
    };
  }

  function forecast(d) {
    const sig = `${d.clients}|${d.leads}|${d.churned}|${d.overdue}|${d.open.length}|${d.meetings}`;
    const good = clamp(0.35 + d.leadShare * 0.4 + d.activeShare * 0.25 - d.overdueShare * 0.35 - d.churnShare * 0.3, 0.12, 0.85);
    const badPool = ['snow'];
    if (d.overdue) badPool.push('storm', 'storm');
    if (d.churned) badPool.push('rain', 'rain');
    if (d.meetings) badPool.push('fog');
    if (!d.overdue && !d.churned) badPool.push('fog', 'rain');
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(d.today + i * DAY + DAY / 2);
      const r = rng(hash(`${iso(date)}|${sig}`));
      const due = d.open.filter((inv) => inv.due === iso(date));
      const dueAmount = due.reduce((s, x) => s + (Number(x.amount) || 0), 0);
      let id;
      const x = r();
      if (due.length) id = r() < 0.6 ? 'rainbow' : 'storm';
      else if (x < good * 0.6) id = 'sunny';
      else if (x < good) id = 'partly';
      else id = badPool[Math.floor(r() * badPool.length)];
      const c = CONDS[id];
      const temp = Math.round(8 + good * 20 + (BAD.includes(id) ? -6 : 4) + r() * 8);
      days.push({
        date, id, ...c, chance: Math.round(40 + r() * 55), temp,
        note: c.notes[Math.floor(r() * c.notes.length)],
        due: due.length, dueAmount,
        name: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : date.toLocaleDateString(undefined, { weekday: 'long' }),
        short: date.toLocaleDateString(undefined, { weekday: 'short' }),
      });
    }
    const t = days[0];
    const bad = days.slice(1).find((x) => BAD.includes(x.id) && x.id !== t.id);
    const later = bad ? `, ${bad.short === undefined ? '' : ''}${CONDS[bad.id].short} on ${bad.date.toLocaleDateString(undefined, { weekday: 'long' })}` : ', clear skies for the rest of the week';
    return { days, headline: `${t.phrase}${later}.` };
  }

  function panel(ctx, { full } = {}) {
    const { h, store, go } = ctx;
    const d = gather(store);
    const f = forecast(d);
    const tiles = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(78px, 1fr))', gap: '8px', marginTop: '12px' } },
      ...f.days.map((x) => h('div', {
        role: 'listitem',
        'aria-label': `${x.name}: ${x.label}, ${x.chance}% chance, deal temperature ${x.temp} degrees`,
        style: { background: '#0f1016', border: `1px solid ${x.color}55`, borderRadius: '12px', padding: '8px 4px', textAlign: 'center', minWidth: '0' },
      },
        h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: '700' } }, x.short),
        h('div', { 'aria-hidden': 'true', style: { fontSize: '28px', lineHeight: '1.3' } }, x.emoji),
        h('div', { style: { fontSize: '12px', fontWeight: '700', color: x.color, wordBreak: 'break-word' } }, x.label),
        h('div', { class: 'muted', style: { fontSize: '12px' } }, `${x.temp}° · ${x.chance}%`))));
    tiles.setAttribute('role', 'list');
    const card = h('section', { class: 'card', 'aria-label': 'Sales weather forecast', style: { marginTop: '12px' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
        h('h3', { style: { margin: '0' } }, '🌦️ Sales weather forecast'),
        h('span', { class: 'pill demo' }, 'Just for fun')),
      h('div', { style: { fontSize: 'clamp(18px, 4.5vw, 24px)', fontWeight: '900', lineHeight: '1.25', marginTop: '6px', wordBreak: 'break-word' } }, f.headline),
      tiles);
    if (!full) card.append(h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn line sm', type: 'button', onclick: () => go('weather') }, 'Full forecast')));
    return { card, d, f };
  }

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    try { el.append(panel(ctx).card); } catch (e) { console.error(e); }
  });

  Factory.register({
    id: 'weather', name: 'Sales Weather', icon: '🌦️', order: 28,
    render(el, ctx) {
      const { h } = ctx;
      const { card, d, f } = panel(ctx, { full: true });
      const reading = (label, value, note) => h('div', { class: 'card' }, h('h3', {}, label), h('div', { class: 'big' }, value),
        h('div', { class: 'muted', style: { fontSize: '12px' } }, note));
      el.append(
        h('p', { class: 'muted' }, 'Your pipeline, explained as weather. Leads bring sunshine, overdue invoices bring storms, churn brings drizzle and meetings bring fog. Built from the data in this browser.'),
        card,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, '7-day outlook'),
        h('div', { class: 'list' }, ...f.days.map((x) => h('div', { class: 'card', style: { borderLeft: `3px solid ${x.color}` } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('b', {}, `${x.name} · ${x.date.toLocaleDateString()}`),
              h('div', { style: { fontWeight: '700', color: x.color, marginTop: '2px' } }, `${x.emoji} ${x.phrase}`)),
            h('span', { class: 'pill' }, `${x.temp}° · ${x.chance}%`)),
          h('p', { style: { margin: '6px 0 0', fontStyle: 'italic' } }, x.note),
          x.due ? h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } }, `🧾 ${x.due} invoice${x.due === 1 ? '' : 's'} due (${money(x.dueAmount)})`) : null))),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 10px' } }, '🧭 Barometer'),
        h('div', { class: 'grid' },
          reading('☀️ Leads', String(d.leads), 'More leads, more sunshine'),
          reading('🌤️ Active clients', String(d.active), 'Keeps the skies stable'),
          reading('🌧️ Churned', String(d.churned), 'Causes churn drizzle'),
          reading('⛈️ Overdue invoices', String(d.overdue), money(d.overdueAmount)),
          reading('🌫️ Meetings (14 days)', String(d.meetings), 'Thickens the fog')),
        h('p', { class: 'muted', style: { fontSize: '12px', marginTop: '12px' } }, 'Forecast updates daily and whenever your data changes. Not meteorological, financial or any other kind of advice.'),
      );
    },
  });
})();
