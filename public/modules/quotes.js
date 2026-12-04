// CEO quote of the day: a Dashboard widget with an inspirational (entirely invented) CEO quote.
// The quote and its fictional author are picked from the date, so everyone sees the same one on a
// given day and it changes at midnight. Nothing is stored. All quotes and people are made up.
(() => {
  const QUOTES = [
    'Revenue is just applause in the form of money.',
    'A meeting without an agenda is a nap with witnesses.',
    'If the roadmap is clear, you are not dreaming big enough.',
    'Our biggest competitor is the snooze button.',
    'Every “no” is just a “yes” that has not been invoiced yet.',
    'Failure is simply success that forgot to pivot.',
    'Culture eats strategy for breakfast, then asks what is for lunch.',
    'The best time to disrupt was yesterday. The second best time is right after this sync.',
    'I do not have goals. I have quarterly destinies.',
    'Synergy is when one plus one equals a slide deck.',
    'A spreadsheet is just a poem that learned to add.',
    'Do not chase customers. Let your invoices find them.',
    'Burnout is just passion with a low battery. Charge it with a coffee.',
    'We do not have problems. We have unmonetized opportunities.',
    'Think outside the box, then sell the box as a subscription.',
    'Leadership is knowing which email to leave unread.',
    'Every pivot is a dance move the market has not learned yet.',
    'Profit margins are the smile lines of a happy company.',
    'Hire people smarter than you, then take credit in the press release.',
    'The cloud is just someone else\'s optimism.',
    'If at first you do not succeed, rename the KPI.',
    'Our mission statement is long because our ambition is longer.',
    'Growth is not a number. It is a feeling the CFO also has.',
    'An idea is worthless until someone schedules a follow-up.',
    'Customers do not buy products. They buy the vibe of the pricing page.',
    'Move fast and fix things in the next sprint.',
    'Silence in a meeting is just consensus warming up.',
    'Dream in decades, plan in quarters, panic in standups.',
    'You miss 100% of the upsells you do not attempt.',
    'The org chart is a family tree that pays rent.',
    'A deadline is a promise the future made without asking.',
    'Bold strategy: do the thing, then announce you planned it.',
    'Every great company started with a whiteboard and a mild lie about traction.',
    'Coffee is the only stakeholder that never says no.',
    'Do not ask what the market can do for you. Ask what the market will pay.',
    'Excellence is a habit. So is checking the dashboard every four minutes.',
    'There is no “I” in team, but there is one in “KPI”.',
    'Humility is my greatest strength. I wrote a book about it.',
    'The goat ate the strategy. The strategy was improved.',
    'Inbox zero is a state of mind, not a state of inbox.',
  ];
  const CEOS = [
    ['Mittens Purrington III', 'CEO, SaaS Factory (a cat)'],
    ['Brock Thundervision', 'Founder & Chief Visionary, Hyperloopr'],
    ['Delphine Quarterly', 'CEO, Synergex Global'],
    ['Chad Momentum', 'Serial founder, 0 exits, 11 podcasts'],
    ['Priya Blueocean', 'CEO, Disruptiva Labs'],
    ['Gunnar Pivotsen', 'Co-founder, Pivotr (formerly Socktr)'],
    ['Margot Runway', 'CEO, Burnrate Holdings'],
    ['Sir Reginald Leverage', 'Chairman, Leverage & Leverage'],
    ['Tamsin Northstar', 'Chief Everything Officer, Alignly'],
    ['Dirk Disrupto', 'CEO & Self-Appointed Thought Leader, Kludgify'],
    ['Esperanza Upsell', 'CEO, Funnelopolis'],
    ['Biff Bandwidth', 'Founder, Bandwidth Brothers'],
  ];

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function quoteFor(date) {
    const key = dayKey(date);
    const q = QUOTES[hash(`quote|${key}`) % QUOTES.length];
    const [name, role] = CEOS[hash(`ceo|${key}`) % CEOS.length];
    return { text: q, name, role };
  }

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, toast } = ctx;
    const today = new Date();
    const q = quoteFor(today);
    const copy = h('button', { class: 'btn line sm', type: 'button', onclick: async () => {
      const text = `“${q.text}” — ${q.name}, ${q.role}`;
      try { await navigator.clipboard.writeText(text); toast('Copied. Inspiration ready for LinkedIn.'); } catch { toast('Could not copy'); }
    } }, 'Copy');
    el.append(h('figure', { class: 'card', 'aria-label': 'CEO quote of the day', style: { margin: '12px 0 0', borderColor: '#FFB06D' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
        h('h3', { style: { margin: '0' } }, '💬 CEO quote of the day'),
        h('span', { class: 'pill demo' }, 'Invented')),
      h('blockquote', { style: { margin: '10px 0 6px', fontSize: 'clamp(17px, 4.5vw, 22px)', fontWeight: '800', lineHeight: '1.3', wordBreak: 'break-word' } }, `“${q.text}”`),
      h('figcaption', { style: { fontSize: '14px' } },
        h('span', { style: { color: '#FFB06D', fontWeight: '700' } }, `— ${q.name}`),
        h('span', { class: 'muted' }, `, ${q.role}`)),
      h('div', { class: 'row', style: { marginTop: '10px', justifyContent: 'space-between' } },
        h('span', { class: 'muted', style: { fontSize: '12px' } }, `${today.toLocaleDateString()} · A new quote every day. All quotes and people are fictional.`),
        copy)));
  });
})();
