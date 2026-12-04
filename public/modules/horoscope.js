// Client horoscopes: a daily (entirely made-up) business horoscope on each client's detail panel.
// Listens to "clients:detail" from the Clients module. Deterministic: the same client name and the same
// day always give the same reading. Nothing is stored. Just for fun.
(() => {
  const SIGNS = ['Aries-k Management', 'Bull-Market Taurus', 'Gemini-mum Viable Product', 'Crab-ital Expenditure', 'Leo-verage', 'Virgo-to-Market',
    'Libra-lance Sheet', 'Scorpipeline', 'Sagittari-ROI', 'Capricorporate', 'Aquarius-ition', 'Pisces of the Pie'];
  const PLANETS = ['Mars', 'Venus', 'Mercury (retrograde, obviously)', 'Jupiter', 'Saturn', 'Neptune', 'Pluto (still a planet in our hearts)', 'The Moon', 'The Sun', 'A passing comet'];
  const HOUSES = ['sales funnel', 'pipeline', 'quarterly forecast', 'CRM', 'inbox', 'cap table', 'churn rate', 'onboarding flow', 'pricing page',
    'Q4 roadmap', 'procurement process', 'renewal date', 'expense report', 'calendar', 'org chart', 'Slack channel'];
  const ADVICE = ['avoid discounts today', 'sign nothing before lunch', 'upsell boldly', 'do not reply-all', 'a cold email may warm up unexpectedly',
    'expect a question about an old invoice', 'reschedule the 4 p.m. sync', 'trust the spreadsheet, not the vibes', 'an upgrade is written in the stars',
    'beware of "quick calls"', 'a stakeholder will ask for "just one small change"', 'let the PDF breathe before sending', 'circle back, but only once',
    'a demo will go surprisingly well', 'keep your hands off the pricing page', 'a referral is orbiting nearby', 'do not schedule anything on Friday afternoon',
    'your invoice will feel seen', 'loyalty points are aligning', 'avoid the word "synergy" until sundown'];
  const MOODS = ['Bullish', 'Cautiously optimistic', 'Mildly churny', 'Ready to renew', 'Shopping around', 'Deeply aligned', 'Needs a check-in', 'Glowing'];
  const KPIS = ['NPS', 'MRR', 'CAC', 'LTV', 'ARR', 'Time-to-value', 'Open rate', 'Ticket backlog', 'Seats used', 'Coffee consumed'];
  const DEPTS = ['Sales', 'Marketing', 'Engineering', 'Finance', 'Legal', 'Customer Success', 'Product', 'Design', 'Gerald the goat'];
  const COLORS = ['Invoice beige', 'Dashboard green', 'Overdue red', 'Enterprise purple', 'Slide-deck blue', 'Sticky-note yellow'];
  const STATUS_LINE = {
    lead: 'The stars favor a first meeting. Bring snacks.',
    active: 'A stable orbit. Keep the check-ins gentle.',
    churned: 'A comeback is not impossible: the cosmos loves a win-back campaign.',
  };

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function reading(name, date) {
    const n = String(name || 'Mystery client').trim().toLowerCase();
    const sign = SIGNS[hash(n) % SIGNS.length];
    const r = rng(hash(`${n}|${dayKey(date)}`));
    const planet = pickR(r, PLANETS);
    const house = pickR(r, HOUSES);
    const headline = `${planet} in your ${house}: ${pickR(r, ADVICE)}.`;
    const extra = `${cap(pickR(r, ADVICE))}.`;
    const stars = 1 + Math.floor(r() * 5);
    return {
      sign, headline, extra, stars,
      mood: pickR(r, MOODS), kpi: pickR(r, KPIS), dept: pickR(r, DEPTS), color: pickR(r, COLORS),
      number: 1 + Math.floor(r() * 99),
    };
  }

  Factory.on('clients:detail', ({ el, client }) => {
    if (!el || !client) return;
    const h = Factory.h;
    const today = new Date();
    const x = reading(client.name, today);
    const fact = (label, value) => h('div', { style: { minWidth: '0' } },
      h('div', { class: 'muted', style: { fontSize: '12px' } }, label),
      h('div', { style: { fontWeight: '700', wordBreak: 'break-word' } }, value));
    el.append(h('section', { class: 'card', 'aria-label': `Business horoscope for ${client.name || 'this client'}`, style: { marginTop: '10px', borderColor: '#c084fc', background: '#16131f' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
        h('h3', { style: { margin: '0', color: '#c084fc' } }, `🔮 Today's business horoscope`),
        h('span', { class: 'pill demo' }, 'Just for fun')),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '2px' } }, `${today.toLocaleDateString()} · Sign: ${x.sign}`),
      h('p', { style: { margin: '10px 0 4px', fontSize: '17px', fontWeight: '800', wordBreak: 'break-word' } }, x.headline),
      h('p', { style: { margin: '0 0 6px', fontStyle: 'italic', color: '#FFB06D' } }, x.extra),
      STATUS_LINE[client.status] ? h('p', { class: 'muted', style: { margin: '0 0 10px', fontSize: '13px' } }, STATUS_LINE[client.status]) : null,
      h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' } },
        fact('Deal energy', h('span', { 'aria-label': `${x.stars} out of 5` }, '★'.repeat(x.stars) + '☆'.repeat(5 - x.stars))),
        fact('Mood', x.mood),
        fact('Lucky KPI', x.kpi),
        fact('Lucky number', String(x.number)),
        fact('Most compatible with', x.dept),
        fact('Power color', x.color)),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '10px' } }, 'A new reading every day. Not financial, astrological or any other kind of advice.')));
  });
})();
