// Churn crystal ball: a 🔮 button on every row of the Clients list that "predicts" churn risk with
// mystical phrases. The score is a silly mix of real fields: status, plan, client age, overdue and paid
// invoices, signed contracts, vowels in the name and a daily cosmic drift. Same client + same day = same
// reading. Listens to "clients:row" from the Clients module. Nothing is stored; open readings live in memory.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const BANDS = [
    { max: 24, label: 'Serene', emoji: '🌙', color: '#5fd38d', lines: [
      'The mists are calm. This one renews in their sleep.',
      'I see… a long and boring future of on-time payments.',
      'The orb hums contentedly. Loyalty glows within.',
      'Their aura is the color of a signed renewal.'] },
    { max: 49, label: 'Hazy', emoji: '🌫️', color: '#7dd3fc', lines: [
      'A faint fog swirls. Perhaps send a friendly check-in.',
      'The spirits whisper: "they opened a competitor\'s pricing page once".',
      'I see a quarterly review… and a slightly raised eyebrow.',
      'The orb is cloudy. Reply to their emails within the hour.'] },
    { max: 74, label: 'Ominous', emoji: '🌩️', color: '#FFB06D', lines: [
      'Dark clouds gather over their renewal date.',
      'The cards show the Tower… and a "Cancel subscription" button.',
      'A raven has been seen near their login page.',
      'Beware the ides of their next invoice.'] },
    { max: 100, label: 'Doomed', emoji: '💀', color: '#FF7369', lines: [
      'The ball has cracked. Light a candle for the MRR.',
      'I see a door. It is closing. Softly. Forever.',
      'The spirits are already drafting their exit survey.',
      'Even the llama cannot save this one.'] },
  ];
  const GONE = ['They have crossed over to the other side (a competitor).', 'The orb shows only an empty chair and a cold cup of coffee.', 'Too late, mortal. Try a win-back séance.'];

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

  function reading(c) {
    const omens = [];
    const add = (text, pts) => { if (pts) omens.push({ text, pts }); return pts; };
    const today = new Date();
    const seed = hash(`${String(c.name || '').toLowerCase()}|${dayKey(today)}`);
    if (c.status === 'churned') {
      return { score: 100, band: BANDS[3], line: GONE[seed % GONE.length], omens: [{ text: 'Status says churned: the prophecy came true', pts: 100 }], gone: true };
    }
    let score = 0;
    score += c.status === 'lead' ? add('A mere lead: their loyalty is unformed clay', 40) : add('Active client: the base vibe', 25);
    if (c.plan === 'Free') score += add('Free plan: the spirits sense thrift', 15);
    else if (c.plan === 'Enterprise') score += add('Enterprise plan: bound by a 40-page contract', -10);
    const months = c.signup ? (Date.now() - Number(c.signup)) / (30 * DAY) : 0;
    if (months < 2) score += add('Fresh arrival: still deciding if they like us', 15);
    else if (months > 9) score += add(`Here for ${Math.floor(months)} moons: a creature of habit`, -10);

    let overdue = 0, paid = 0, signed = 0;
    try {
      const now = new Date(); const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      for (const i of Factory.store('invoices').all()) {
        if (i.clientId !== c.id) continue;
        if (i.paid) paid++;
        else { const d = parse(i.due); if (d && d < t0) overdue++; }
      }
      signed = Factory.store('contracts').all().filter((x) => x.clientId === c.id && x.signed).length;
    } catch { /* stores unreadable */ }
    if (overdue) score += add(`${overdue} overdue invoice${overdue === 1 ? '' : 's'} haunting the ledger`, Math.min(36, overdue * 12));
    if (paid) score += add(`${paid} paid invoice${paid === 1 ? '' : 's'}: the coins have spoken`, -Math.min(20, paid * 5));
    if (signed) score += add(`${signed} signed contract${signed === 1 ? '' : 's'} (the llama approves)`, -Math.min(20, signed * 10));

    const vowels = (String(c.name || '').match(/[aeiou]/gi) || []).length;
    score += add(`${vowels} vowel${vowels === 1 ? '' : 's'} in their name: numerologically ${vowels % 2 ? 'restless' : 'grounded'}`, (vowels % 7) - 3);
    score += add(`Today's cosmic drift${today.getDay() === 5 ? ' (Friday, the most churny day)' : ''}`, (seed % 17) - 8 + (today.getDay() === 5 ? 5 : 0));

    score = Math.max(1, Math.min(99, Math.round(score)));
    const band = BANDS.find((b) => score <= b.max) || BANDS[3];
    return { score, band, line: band.lines[(seed >>> 3) % band.lines.length], omens, gone: false };
  }

  const css = document.createElement('style');
  css.textContent = `
    .cb-btn { margin-top: 4px; background: none; border: 1px solid #2b2e3a; border-radius: 99px; color: #ddd; font: 600 12px/1 system-ui, sans-serif; padding: 5px 10px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
    .cb-btn:hover, .cb-btn[aria-expanded="true"] { border-color: #c084fc; background: #16131f; }
    .cb-orb { display: inline-block; font-size: 15px; }
    .cb-btn:hover .cb-orb { animation: cb-glow 1.6s ease-in-out infinite; }
    @keyframes cb-glow { 0%,100% { transform: scale(1); filter: none } 50% { transform: scale(1.15); filter: drop-shadow(0 0 4px #c084fc) } }
    .cb-box { margin-top: 8px; padding: 10px 12px; border-radius: 12px; background: #16131f; border: 1px solid #3a2d52; max-width: 420px; }
    .cb-bar { height: 8px; border-radius: 99px; background: #1f2130; overflow: hidden; margin: 6px 0; }
    .cb-bar > div { height: 100%; }
    .cb-omens { margin: 6px 0 0; padding-left: 18px; font-size: 12px; color: #9a9cab; }
    @media (prefers-reduced-motion: reduce) { .cb-btn:hover .cb-orb { animation: none; } }`;
  document.head.append(css);

  const open = new Set();

  Factory.on('clients:row', ({ el, client }) => {
    if (!el || !client) return;
    const h = Factory.h;
    const boxId = `cb-${client.id}`;
    const btn = h('button', { type: 'button', class: 'cb-btn', 'aria-controls': boxId, title: 'Consult the churn crystal ball' });
    const sync = () => {
      const on = open.has(client.id);
      const r = reading(client);
      btn.setAttribute('aria-expanded', String(on));
      btn.setAttribute('aria-label', `${on ? 'Hide' : 'Show'} churn crystal ball for ${client.name || 'this client'}`);
      btn.replaceChildren(h('span', { class: 'cb-orb', 'aria-hidden': 'true' }, '🔮'), on ? `${r.score}% · ${r.band.label}` : 'Churn?');
      const kids = [btn];
      if (on) {
        kids.push(h('div', { class: 'cb-box', id: boxId, role: 'note', style: { borderColor: r.band.color } },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('b', { style: { color: r.band.color } }, `${r.band.emoji} ${r.gone ? 'Departed' : r.band.label}`),
            h('span', { style: { fontWeight: '800', fontVariantNumeric: 'tabular-nums' } }, `${r.score}% churn risk`)),
          h('div', { class: 'cb-bar', role: 'meter', 'aria-label': 'Churn risk', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(r.score) },
            h('div', { style: { width: `${r.score}%`, background: r.band.color } })),
          h('p', { style: { margin: '4px 0 0', fontStyle: 'italic', wordBreak: 'break-word' } }, `"${r.line}"`),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, 'Omens read:'),
          h('ul', { class: 'cb-omens' }, ...r.omens.map((o) => h('li', {}, `${o.text} (${o.pts > 0 ? '+' : '−'}${Math.abs(o.pts)})`))),
          h('div', { class: 'muted', style: { fontSize: '11px', marginTop: '6px' } }, 'Mystical, not statistical. A new vision every day.')));
      }
      el.replaceChildren(...kids);
    };
    btn.addEventListener('click', () => {
      if (open.has(client.id)) open.delete(client.id); else open.add(client.id);
      sync();
    });
    sync();
  });
})();
