// Synergy: pick two departments, get a very confident (and entirely meaningless) synergy score
// plus a buzzword justification. Deterministic: the same pair always yields the same verdict.
// Saved results go to the "synergies" store (local only).
(() => {
  const DEPTS = ['Sales', 'Marketing', 'Engineering', 'Finance', 'HR', 'Legal', 'Customer Success', 'Product', 'Design', 'Operations', 'IT', 'Procurement', 'Facilities', 'Data Science', 'Compliance', 'Executive Office', 'Growth', 'Research & Development'];

  const ADJ = ['holistic', 'scalable', 'frictionless', 'mission-critical', 'best-in-class', 'agile', 'data-driven', 'customer-centric', 'disruptive', 'omnichannel', 'cloud-native', 'next-gen', 'value-added', 'end-to-end', 'future-proof', 'AI-powered', 'hyper-local', 'blockchain-ready'];
  const NOUN = ['paradigm', 'value stream', 'core competency', 'flywheel', 'ecosystem', 'north star', 'bandwidth', 'deliverable', 'touchpoint', 'mindshare', 'growth vector', 'thought leadership', 'low-hanging fruit', 'single source of truth', 'operating rhythm', 'learnings', 'stakeholder journey', 'innovation pipeline'];
  const VERB = ['leverage', 'operationalize', 'unlock', 'right-size', 'double-click on', 'socialize', 'productize', 'move the needle on', 'circle back to', 'synergize', 'cross-pollinate', 'future-proof', 'boil the ocean around', 'deep-dive into', 'align on', 'evangelize'];
  const OUTCOME = ['drives 10x outcomes', 'shifts the paradigm', 'moves the needle quarter-over-quarter', 'delights stakeholders at every touchpoint', 'unlocks a blue-ocean opportunity', 'creates a virtuous flywheel', 'empowers a culture of radical ownership', 'aligns everyone on the north star', 'delivers measurable intangible value', 'ladders up to the big picture', 'turns headwinds into tailwinds'];
  const CLOSERS = ['This is a no-brainer.', 'Let\'s take this offline and action it.', 'The data speaks for itself (we did not check the data).', 'Our consultants are 110% aligned.', 'It\'s not a cost, it\'s an investment.', 'We\'ll circle back next quarter to re-baseline.', 'Strongly recommend a kickoff offsite.'];

  const FACTORS = [
    ['PA', 'Paradigm Alignment', 0.31],
    ['BE', 'Bandwidth Elasticity', 0.27],
    ['CP', 'Cross-Pollination Index', 0.23],
    ['LQ', 'Leverage Quotient', 0.19],
  ];

  const TIERS = [
    [140, '🦄 Unicorn-grade synergy', '#c084fc'],
    [110, '🚀 Hyper-synergistic', '#5fd38d'],
    [80, '✨ Strongly aligned', '#7dd3fc'],
    [50, '🤝 Moderately synergetic', '#FFB06D'],
    [0, '🧊 Synergy deficit — schedule a workshop', '#FF7369'],
  ];

  // FNV-1a hash + mulberry32 PRNG: a "proprietary algorithm".
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 60);

  function calculate(a, b) {
    const key = [a.toLowerCase(), b.toLowerCase()].sort().join('⨯');
    const r = rng(hash(key));
    const factors = FACTORS.map(([code, label, w]) => ({ code, label, w, v: Math.round((20 + r() * 80) * 100) / 100 }));
    const base = factors.reduce((s, f) => s + f.v * f.w, 0);
    const phi = 0.8 + r() * 0.85; // the "golden momentum multiplier"
    const self = a.toLowerCase() === b.toLowerCase();
    let score = Math.round(Math.min(161.8, base * phi * (self ? 1.618 : 1)) * 10) / 10;
    if (score < 3) score = 3;
    const tier = TIERS.find(([min]) => score >= min);
    const justification = [
      `By ${pickR(r, ['leveraging', 'harnessing', 'operationalizing', 'weaponizing'])} ${a}'s ${pickR(r, ADJ)} ${pickR(r, NOUN)} and ${b}'s ${pickR(r, ADJ)} ${pickR(r, NOUN)}, we can ${pickR(r, VERB)} a ${pickR(r, ADJ)} ${pickR(r, NOUN)} that ${pickR(r, OUTCOME)}.`,
      self
        ? `Self-synergy is the purest form of synergy: ${a} is already 100% aligned with ${a}, then amplified by the golden ratio.`
        : `Our ${pickR(r, ADJ)} analysis shows ${a} and ${b} share a ${Math.round(60 + r() * 39)}% overlap in ${pickR(r, NOUN)}, so the time to ${pickR(r, VERB)} it is now.`,
      pickR(r, CLOSERS),
    ].join(' ');
    return { a, b, score, factors, phi: Math.round(phi * 1000) / 1000, tier: tier[1], color: tier[2], justification };
  }

  Factory.register({
    id: 'synergy', name: 'Synergy', icon: '🔮', order: 40,
    render(el, { h, store, toast, emit }) {
      const saved = store('synergies');
      const listId = 'syn-depts';
      const datalist = h('datalist', { id: listId }, ...DEPTS.map((d) => h('option', { value: d })));
      const depA = h('input', { id: 'syn-a', list: listId, maxlength: 60, value: 'Sales', autocomplete: 'off' });
      const depB = h('input', { id: 'syn-b', list: listId, maxlength: 60, value: 'Engineering', autocomplete: 'off' });
      const result = h('div', { 'aria-live': 'polite' });
      let current = null;

      function showResult(res) {
        const bar = h('div', { style: { height: '10px', borderRadius: '99px', background: '#1f2130', overflow: 'hidden', margin: '10px 0' } },
          h('div', { style: { height: '100%', width: `${Math.min(100, (res.score / 161.8) * 100)}%`, background: res.color } }));
        const saveBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
          saved.add({ a: res.a, b: res.b, score: res.score, tier: res.tier, justification: res.justification });
          toast('Added to the synergy report'); drawHistory();
        } }, 'Save to report');
        const copyBtn = h('button', { class: 'btn line', type: 'button', onclick: async () => {
          const text = `${res.a} × ${res.b}: ${res.score}% synergy (${res.tier}). ${res.justification}`;
          try { await navigator.clipboard.writeText(text); toast('Copied — ready for the board deck'); } catch { toast('Could not copy'); }
        } }, 'Copy');
        result.replaceChildren(h('div', { class: 'card', style: { marginTop: '16px' } },
          h('h3', {}, `${res.a} × ${res.b}`),
          h('div', { style: { fontSize: 'clamp(40px, 12vw, 64px)', fontWeight: '900', lineHeight: '1.1', color: res.color, fontVariantNumeric: 'tabular-nums' } }, `${res.score.toFixed(1)}%`),
          h('div', { style: { fontWeight: '800', color: res.color } }, res.tier),
          bar,
          h('p', { style: { margin: '12px 0', fontStyle: 'italic' } }, `“${res.justification}”`),
          h('details', {},
            h('summary', { style: { cursor: 'pointer', color: '#9a9cab', fontSize: '13px' } }, 'Show the proprietary formula'),
            h('p', { class: 'muted', style: { fontFamily: 'ui-monospace, monospace', fontSize: '13px', wordBreak: 'break-word' } },
              `S = (0.31·PA + 0.27·BE + 0.23·CP + 0.19·LQ) × φₘ   where φₘ = ${res.phi}`),
            h('div', { class: 'table-wrap' }, h('table', {},
              h('thead', {}, h('tr', {}, h('th', {}, 'Factor'), h('th', {}, 'Weight'), h('th', {}, 'Value'))),
              h('tbody', {}, ...res.factors.map((f) => h('tr', {}, h('td', {}, `${f.label} (${f.code})`), h('td', {}, f.w.toFixed(2)), h('td', {}, f.v.toFixed(2))))))),
            h('p', { class: 'muted', style: { fontSize: '12px' } }, 'Peer-reviewed by nobody. Accurate to 14 decimal places of confidence.')),
          h('div', { class: 'row', style: { marginTop: '12px' } }, saveBtn, copyBtn)));
      }

      function run() {
        const a = clean(depA.value), b = clean(depB.value);
        if (!a || !b) { toast('Pick two departments first'); return; }
        current = calculate(a, b);
        showResult(current);
        emit('synergy:calculated', { a, b, score: current.score });
      }

      const swap = h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Swap departments', onclick: () => { const t = depA.value; depA.value = depB.value; depB.value = t; } }, '⇄ Swap');
      const random = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        const i = Math.floor(Math.random() * DEPTS.length); let j = Math.floor(Math.random() * (DEPTS.length - 1)); if (j >= i) j++;
        depA.value = DEPTS[i]; depB.value = DEPTS[j]; run();
      } }, '🎲 Surprise me');

      const list = h('div', { class: 'list' });
      function drawHistory() {
        const all = saved.all().slice().sort((x, y) => (y.created || 0) - (x.created || 0));
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No synergies saved yet. Calculate one and press "Save to report".')); return; }
        list.replaceChildren(...all.map((s) => h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('b', { style: { wordBreak: 'break-word' } }, `${s.a} × ${s.b} — ${Number(s.score).toFixed(1)}%`),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete ${s.a} × ${s.b}`, onclick: () => { saved.remove(s.id); toast('Synergy deleted'); drawHistory(); } }, 'Delete')),
          h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } }, s.tier || ''),
          h('p', { style: { margin: '6px 0 0', fontSize: '14px' } }, s.justification || ''),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, new Date(s.created).toLocaleString()))));
      }

      el.append(
        h('p', { class: 'muted' }, 'Quantify cross-departmental synergy with our patent-pending* formula. (*Not patented. Not pending. Just for fun.)'),
        h('div', { class: 'card' }, datalist,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'syn-a' }, 'Department A'), depA),
            h('div', {}, h('label', { for: 'syn-b' }, 'Department B'), depB)),
          h('div', { class: 'row', style: { marginTop: '14px' } },
            h('button', { class: 'btn', type: 'button', onclick: run }, 'Calculate synergy'), swap, random)),
        result,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Synergy report'),
        list,
      );
      [depA, depB].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); }));
      drawHistory();
    },
  });
})();
