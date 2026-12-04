// Quarterly Report: a shareholder report built from the real data in other modules' stores
// (clients, invoices, meetings, brews, pivots, feelings, gerald, promotions). Numbers are real;
// the commentary is absurdly optimistic. Nothing is stored. "Spin again" reshuffles the commentary.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = (n) => (Number(n) || 0).toLocaleString();
  const plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
  const parseDay = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; };
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function quarters() {
    const now = new Date(); let y = now.getFullYear(); let q = Math.floor(now.getMonth() / 3); const out = [];
    for (let i = 0; i < 6; i++) {
      out.push({ key: `${y}-Q${q + 1}`, label: `Q${q + 1} ${y}`, start: new Date(y, q * 3, 1).getTime(), end: new Date(y, q * 3 + 3, 1).getTime(), current: i === 0 });
      q--; if (q < 0) { q = 3; y--; }
    }
    return out;
  }

  function gather(store, Q) {
    const inQ = (t) => { const n = Number(t); return Number.isFinite(n) && n >= Q.start && n < Q.end; };
    const clients = store('clients').all();
    const invoices = store('invoices').all();
    const meetings = store('meetings').all().filter((m) => inQ(m.created));
    const gerald = store('gerald').all().filter((x) => inQ(x.created));
    const reviews = gerald.filter((x) => x.kind === 'review');
    const feelings = store('feelings').all();
    const now = Date.now();
    const paid = invoices.filter((i) => i.paid && inQ(i.paidAt));
    const issued = invoices.filter((i) => inQ(i.created));
    const overdue = invoices.filter((i) => { const d = parseDay(i.due); return !i.paid && d != null && d + DAY <= now; });
    const ceo = store('pets').all().find((p) => p.ceo);
    return {
      totalClients: clients.length,
      newClients: clients.filter((c) => inQ(c.signup || c.created)).length,
      active: clients.filter((c) => c.status === 'active').length,
      leads: clients.filter((c) => c.status === 'lead').length,
      churned: clients.filter((c) => c.status === 'churned').length,
      collected: paid.reduce((s, i) => s + (Number(i.amount) || 0), 0), paidCount: paid.length,
      issued: issued.length, issuedAmount: issued.reduce((s, i) => s + (Number(i.amount) || 0), 0),
      overdue: overdue.length, overdueAmount: overdue.reduce((s, i) => s + (Number(i.amount) || 0), 0),
      meetings: meetings.length, meetingCost: meetings.reduce((s, m) => s + (Number(m.cost) || 0), 0),
      meetingHours: meetings.reduce((s, m) => s + (Number(m.duration) || 0), 0) / 3600000,
      brews: store('brews').all().filter((b) => inQ(b.created)).length,
      pivots: store('pivots').all().filter((p) => inQ(p.created)).length,
      shipped: feelings.filter((f) => f.column === 'shipped' && inQ(f.pos || f.updated || f.created)).length,
      denial: feelings.filter((f) => f.column === 'denial' || !['anger', 'bargaining', 'shipped'].includes(f.column)).length,
      snacks: gerald.filter((x) => x.kind === 'snack').reduce((s, x) => s + (Number(x.qty) || 1), 0),
      chews: gerald.filter((x) => x.kind === 'chew').length,
      reviewAvg: reviews.length ? reviews.reduce((s, x) => s + (Number(x.rating) || 0), 0) / reviews.length : null,
      promotions: store('promotions').all().filter((p) => inQ(p.created)).length,
      ceoName: (ceo && ceo.name) || 'Mittens Purrington III',
    };
  }

  function build(d, Q, r) {
    const say = (...opts) => opts[Math.floor(r() * opts.length)];
    const optimism = 120 + Math.floor(r() * 380);
    const headline = say('Our best quarter ever. Again.', 'A record-breaking quarter by every metric we chose to measure.',
      'Unprecedented momentum. Some of it in the right direction.', 'Up and to the right (we rotated the chart until it was).',
      'A transformational quarter that transformed several things.');
    const activeRate = d.totalClients ? Math.round((d.active / d.totalClients) * 100) : 0;

    const sections = [
      { emoji: '👥', title: 'Clients', metrics: [
        { label: 'New clients this quarter', value: num(d.newClients),
          note: d.newClients === 0
            ? say('Zero new clients: we are being extremely selective. Exclusivity is a growth strategy.', 'No new clients, which means zero onboarding friction. Flawless execution.')
            : say(`${plural(d.newClients, 'new client')} chose us. That is infinitely more than zero.`, `${num(d.newClients)} brave new souls joined the family. The family is thriving.`, `Acquisition velocity: ${num(d.newClients)}. Velocity is a vector, and ours points at greatness.`) },
        { label: 'Churned (as of today)', value: num(d.churned),
          note: d.churned === 0
            ? say('Nobody has ever left. Nobody can leave.', 'Zero churn. Our clients are emotionally invested.')
            : say(`Churn is just ${plural(d.churned, 'client')} exploring their freedom. We support their journey.`, `${num(d.churned)} clients are on a self-guided sabbatical from value. They will be back.`, `${num(d.churned)} clients graduated. We are, in a sense, a university now.`) },
        { label: 'Leads in the pipeline', value: num(d.leads),
          note: say(`${plural(d.leads, 'lead')}: clients who simply haven't realized it yet.`, `${num(d.leads)} future success stories, currently in the "thinking about it" phase.`, 'Every lead is a client in a cocoon. We are a butterfly farm.') },
        { label: 'Active clients', value: `${num(d.active)} of ${num(d.totalClients)}`,
          note: say(`${activeRate}% active, which rounds up to "basically everyone".`, `An activity rate of ${activeRate}%. The remaining ${100 - activeRate}% are resting their eyes.`, `${activeRate}% engagement. Industry benchmarks are jealous (we assume).`) },
      ] },
      { emoji: '💰', title: 'Revenue', metrics: [
        { label: 'Cash collected', value: money(d.collected), sub: plural(d.paidCount, 'invoice') + ' paid',
          note: d.collected === 0
            ? say('Revenue was intentionally deferred to build anticipation.', 'Zero dollars collected, so we owe zero taxes on it. Financial genius.')
            : say(`${money(d.collected)} collected. Money is real and some of it is ours.`, `${money(d.collected)} in the bank. The bank sent a fruit basket (pending confirmation).`) },
        { label: 'Invoices issued', value: num(d.issued), sub: money(d.issuedAmount),
          note: say(`${plural(d.issued, 'invoice')} sent into the world, each carrying our hopes and dreams.`, `We asked for ${money(d.issuedAmount)}. Asking is the first step of receiving.`) },
        { label: 'Overdue right now', value: num(d.overdue), sub: money(d.overdueAmount),
          note: d.overdue === 0
            ? say('Nothing overdue. Our clients pay before they even think about it.', 'Zero overdue invoices. The ghosts have been laid to rest.')
            : say(`Overdue invoices are simply revenue with suspense. ${money(d.overdueAmount)} of suspense, to be exact.`, `${money(d.overdueAmount)} in "future cash", sitting in a high-anticipation account.`, `${plural(d.overdue, 'invoice')} are taking the scenic route home.`) },
      ] },
      { emoji: '⚙️', title: 'Operations', metrics: [
        { label: 'Meetings held', value: num(d.meetings), sub: `${money(d.meetingCost)} · ${d.meetingHours.toFixed(1)} h`,
          note: d.meetings === 0
            ? say('No meetings. Alignment was achieved telepathically.', 'Zero meetings: everyone simply already agreed.')
            : say(`We invested ${money(d.meetingCost)} in alignment. We have never been more aligned.`, `${d.meetingHours.toFixed(1)} hours of synergy, harvested by hand.`, `${plural(d.meetings, 'meeting')}, every one of which could have been an email, and none of which were. Commitment.`) },
        { label: 'Cloud coffees brewed', value: num(d.brews),
          note: say(`${plural(d.brews, 'cup')} of imaginary coffee: 100% caffeine efficiency, 0% spills.`, 'Our beverage infrastructure is fully cloud-native.', `${num(d.brews)} brews. The team is wired for success.`) },
        { label: 'Strategic pivots', value: num(d.pivots),
          note: d.pivots === 0
            ? say('Zero pivots: we are laser-focused. Or stuck. Laser-focused.', 'Our vision held firm all quarter. Visionary.')
            : say(`${plural(d.pivots, 'pivot')}: agility is our core competency (this week).`, `We reinvented ourselves ${num(d.pivots)} times. Most companies only manage once.`) },
        { label: 'Feelings shipped', value: num(d.shipped), sub: `${num(d.denial)} still in denial`,
          note: say(`${plural(d.shipped, 'task')} reached acceptance. ${num(d.denial)} more are in a strategic denial reserve.`, 'Denial is just a pre-shipping phase with excellent morale.', `Shipping velocity: ${num(d.shipped)}. Emotional throughput: off the charts.`) },
      ] },
      { emoji: '🐐', title: 'People', metrics: [
        { label: 'Snacks eaten by Gerald', value: num(d.snacks),
          note: say(`Our only employee consumed ${plural(d.snacks, 'snack')}. Talent retention through carrots.`, 'Employee satisfaction measured in snacks is at an all-time high.') },
        { label: 'Documents chewed', value: num(d.chews),
          note: d.chews === 0
            ? say('No documents chewed. Gerald is saving room for next quarter.', 'Our paperwork survived intact. Suspicious, but positive.')
            : say(`${plural(d.chews, 'document')} digested as part of our bold paperless initiative.`, `${num(d.chews)} documents fully absorbed by leadership (Gerald).`) },
        { label: 'Gerald review average', value: d.reviewAvg == null ? '—' : `${d.reviewAvg.toFixed(1)} ★`,
          note: d.reviewAvg == null
            ? 'No reviews filed. Performance is so good it could not be measured.'
            : say(`${d.reviewAvg.toFixed(1)} out of 5, which on a goat scale is 11.`, 'Reviews were mixed: mixed between good and great.') },
        { label: 'Promotions granted', value: num(d.promotions),
          note: say(`${plural(d.promotions, 'promotion')} from Buzzword Bingo. Our leadership pipeline is overflowing.`, 'Career growth is our top priority, right after bingo.') },
      ] },
    ];

    const letter = `Dear shareholders, ${Q.label} was ${say('purr-fect', 'magnificent', 'historic', 'exactly as planned (we planned it afterwards)')}. ` +
      `We welcomed ${plural(d.newClients, 'new client')}, collected ${money(d.collected)} and held ${plural(d.meetings, 'meeting')}. ` +
      `${say('I napped through most of it and everything went fine, which proves our processes work.', 'I knocked several KPIs off the table to see if they would fall. They did not. Resilience.', 'I have reviewed these numbers from the top of the filing cabinet and I approve.')} ` +
      `— ${d.ceoName}, CEO 🐈`;
    const outlook = say(`Guidance for next quarter: up. Specifically, up and to the right, with an optimism index of ${optimism}%.`,
      `Next quarter we expect growth in every metric, including the bad ones, which we will reclassify as good.`,
      `Our analysts (an owl) forecast ${optimism}% more of everything. The owl has never been wrong, mostly because nobody checks.`);
    return { headline, optimism, letter, sections, outlook };
  }

  const css = document.createElement('style');
  css.textContent = `
    .rp-head { text-align: center; }
    .rp-title { font-size: clamp(22px, 6vw, 32px); font-weight: 900; line-height: 1.15; margin: 6px 0; word-break: break-word; }
    .rp-sec { margin-top: 16px; }
    .rp-sec h2 { font-size: 17px; margin: 0 0 10px; }
    .rp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .rp-m { background: #0f1016; border: 1px solid #1e2029; border-radius: 12px; padding: 12px; min-width: 0; }
    .rp-m .big { font-size: 24px; word-break: break-word; }
    .rp-note { margin: 6px 0 0; font-style: italic; color: #FFB06D; font-size: 14px; word-break: break-word; }
    @media print {
      .side, .menu, .rp-controls, #toast, .franken-foot .mutate { display: none !important; }
      .shell { display: block; }
      html, body, .card, .rp-m { background: #fff !important; color: #000 !important; }
      .card, .rp-m { border-color: #bbb !important; break-inside: avoid; }
      .rp-note { color: #8a4b00 !important; }
    }`;
  document.head.append(css);

  Factory.register({
    id: 'report', name: 'Quarterly Report', icon: '📈', order: 27,
    render(el, { h, store, toast }) {
      const qs = quarters();
      let Q = qs[0];
      let spin = 0;
      let current = null;

      const qSel = h('select', { id: 'rp-q' }, ...qs.map((q) => h('option', { value: q.key }, `${q.label}${q.current ? ' (so far)' : ''}`)));
      const out = h('div', { 'aria-live': 'polite' });

      function draw() {
        const d = gather(store, Q);
        const rep = build(d, Q, rng(hash(`${Q.key}|${spin}`)));
        current = { d, rep };
        out.replaceChildren(
          h('div', { class: 'card rp-head', style: { marginTop: '16px' } },
            h('span', { class: 'pill demo' }, `${Q.label} · Shareholder report`),
            h('div', { class: 'rp-title' }, rep.headline),
            h('div', { class: 'muted', style: { fontSize: '13px' } }, `Optimism index: ${rep.optimism}% · Prepared ${new Date().toLocaleDateString()}`)),
          ...rep.sections.map((s) => h('section', { class: 'card rp-sec', 'aria-label': s.title },
            h('h2', {}, `${s.emoji} ${s.title}`),
            h('div', { class: 'rp-grid' }, ...s.metrics.map((m) => h('div', { class: 'rp-m' },
              h('h3', { style: { margin: '0 0 4px', fontSize: '13px', color: '#9a9cab', fontWeight: '600' } }, m.label),
              h('div', { class: 'big' }, m.value),
              m.sub ? h('div', { class: 'muted', style: { fontSize: '12px' } }, m.sub) : null,
              h('p', { class: 'rp-note' }, m.note)))))),
          h('section', { class: 'card rp-sec', 'aria-label': 'Letter from the CEO' },
            h('h2', {}, '✉️ Letter from the CEO'),
            h('p', { style: { margin: '0', wordBreak: 'break-word' } }, rep.letter)),
          h('section', { class: 'card rp-sec', 'aria-label': 'Outlook' },
            h('h2', {}, '🔭 Outlook'),
            h('p', { style: { margin: '0' } }, rep.outlook),
            h('p', { class: 'muted', style: { fontSize: '12px', margin: '10px 0 0' } }, 'Numbers come from the data saved in this browser. Commentary is satire and not financial advice.')));
      }

      function asText() {
        if (!current) return '';
        const { rep } = current;
        const lines = [`${Q.label} SHAREHOLDER REPORT`, rep.headline, `Optimism index: ${rep.optimism}%`, ''];
        rep.sections.forEach((s) => {
          lines.push(`${s.emoji} ${s.title.toUpperCase()}`);
          s.metrics.forEach((m) => lines.push(`- ${m.label}: ${m.value}${m.sub ? ` (${m.sub})` : ''}`, `  ${m.note}`));
          lines.push('');
        });
        lines.push('LETTER FROM THE CEO', rep.letter, '', 'OUTLOOK', rep.outlook);
        return lines.join('\n');
      }

      qSel.addEventListener('change', () => { Q = qs.find((q) => q.key === qSel.value) || qs[0]; spin = 0; draw(); });
      const spinBtn = h('button', { class: 'btn', type: 'button', onclick: () => { spin++; draw(); toast('🌀 Fresh spin applied. Same numbers, more optimism.'); } }, '🌀 Spin again');
      const copyBtn = h('button', { class: 'btn line', type: 'button', onclick: async () => {
        try { await navigator.clipboard.writeText(asText()); toast('Copied, ready for the board'); } catch { toast('Could not copy'); }
      } }, 'Copy');
      const printBtn = h('button', { class: 'btn line', type: 'button', onclick: () => window.print() }, 'Print');

      el.append(
        h('p', { class: 'muted' }, 'A quarterly report built from your real data. The numbers are real. The commentary is… extremely positive.'),
        h('div', { class: 'card rp-controls' },
          h('label', { for: 'rp-q', style: { marginTop: '0' } }, 'Quarter'), qSel,
          h('div', { class: 'row', style: { marginTop: '12px' } }, spinBtn, copyBtn, printBtn)),
        out,
      );
      draw();
    },
  });
})();
