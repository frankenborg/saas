// Blame Matrix: a grid of problems (rows) × departments (columns). Tap a cell to blame (or un-blame)
// a department for a problem. Departments and problems can be added and removed. The default blames IT
// for everything. State lives under one meta key (local only, not counted as a collection):
//   { depts: [{id, name}], problems: [{id, name}], blame: { "<problemId>|<deptId>": true } }
// Emits "blame:changed". Adds a Dashboard widget. Fictional, light-hearted office satire.
(() => {
  const KEY = 'saasfactory-meta.blameMatrix';
  const MAX_DEPTS = 12, MAX_PROBLEMS = 40, MAX_NAME = 40;
  const DEPTS = ['IT', 'Marketing', 'Sales', 'Finance', 'HR', 'Legal', 'Management'];
  const PROBLEMS = ['The Wi-Fi is slow', 'The printer jammed', 'Missed deadline', 'Coffee machine is empty', 'Budget overrun',
    'A client churned', 'Reply-all to the whole company', 'The meeting ran over', 'The website is down', 'Someone microwaved fish'];
  const EXCUSES = ['Have you tried turning it off and on again?', 'It works on my machine.', 'That is a feature, not a bug.',
    'Must be a DNS thing.', 'Sounds like a user problem.', 'Did you clear your cache?'];
  const clip = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const validId = (x) => typeof x === 'string' && /^[a-z0-9]{1,24}$/.test(x);

  function defaults() {
    const depts = DEPTS.map((name, i) => ({ id: `d${i}`, name }));
    const problems = PROBLEMS.map((name, i) => ({ id: `p${i}`, name }));
    const blame = {};
    problems.forEach((p) => { blame[`${p.id}|d0`] = true; });
    return { depts, problems, blame };
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.depts) && Array.isArray(s.problems)) {
        const list = (a, max) => {
          const seen = new Set();
          return a.filter((x) => x && validId(x.id) && !seen.has(x.id) && seen.add(x.id))
            .map((x) => ({ id: x.id, name: clip(x.name) || 'Unnamed' })).slice(0, max);
        };
        const depts = list(s.depts, MAX_DEPTS);
        const problems = list(s.problems, MAX_PROBLEMS);
        const blame = {};
        if (s.blame && typeof s.blame === 'object') {
          for (const k of Object.keys(s.blame)) {
            const [p, d] = k.split('|');
            if (s.blame[k] && problems.some((x) => x.id === p) && depts.some((x) => x.id === d)) blame[k] = true;
          }
        }
        return { depts, problems, blame };
      }
    } catch { /* corrupt */ }
    return defaults();
  }
  let state = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* full or blocked */ } Factory.emit('blame:changed', state); };
  const key = (p, d) => `${p}|${d}`;
  const countFor = (d) => state.problems.filter((p) => state.blame[key(p.id, d.id)]).length;
  const ranking = () => state.depts.map((d) => ({ d, n: countFor(d) })).sort((a, b) => b.n - a.n || a.d.name.localeCompare(b.d.name));

  const css = document.createElement('style');
  css.textContent = `
    .bm-table { border-collapse: separate; border-spacing: 0; min-width: 100%; }
    .bm-table th, .bm-table td { padding: 6px; text-align: center; vertical-align: middle; }
    .bm-table th.bm-prob { text-align: left; position: sticky; left: 0; background: #14161d; z-index: 1; min-width: 140px; max-width: 220px; color: #e9e9ee; font-weight: 600; font-size: 14px; }
    html.cfo-dark .bm-table th.bm-prob { background: #07080b; }
    .bm-dept { font-size: 12px; min-width: 76px; word-break: break-word; }
    .bm-cell { width: 100%; min-width: 44px; height: 40px; border-radius: 10px; border: 1px solid #2b2e3a; background: #0f1016; color: #555; font-size: 18px; cursor: pointer; }
    .bm-cell:hover { border-color: #FFB06D; }
    .bm-cell[aria-pressed="true"] { background: linear-gradient(135deg, #FF7369, #FFB06D); border-color: transparent; color: #111; }
    .bm-x { background: none; border: 0; color: #8b8d9a; cursor: pointer; font-size: 14px; padding: 2px 4px; }
    .bm-x:hover { color: #FF7369; }
    .bm-bar { height: 8px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 4px; }
    .bm-bar > div { height: 100%; background: linear-gradient(90deg, #FF7369, #FFB06D); }`;
  document.head.append(css);

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const top = ranking()[0];
    el.append(h('div', { class: 'card', style: { marginTop: '12px' } },
      h('h3', {}, '🫵 Most blamed department'),
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('span', { style: { fontWeight: '800', fontSize: '18px', wordBreak: 'break-word', minWidth: '0' } },
          top && top.n ? `${top.d.name} · ${top.n} problem${top.n === 1 ? '' : 's'}` : 'Nobody (suspicious)'),
        h('button', { class: 'btn line sm', type: 'button', onclick: () => go('blame') }, 'Open blame matrix'))));
  });

  Factory.register({
    id: 'blame', name: 'Blame Matrix', icon: '🫵', order: 47,
    render(el, { h, toast }) {
      const tableBox = h('div', { class: 'table-wrap' });
      const board = h('div', { style: { display: 'grid', gap: '10px' } });
      const deptIn = h('input', { id: 'bm-dept', maxlength: MAX_NAME, placeholder: 'e.g. Facilities' });
      const probIn = h('input', { id: 'bm-prob', maxlength: MAX_NAME, placeholder: 'e.g. The elevator smells weird' });

      function toggle(p, d) {
        const k = key(p.id, d.id);
        if (state.blame[k]) { delete state.blame[k]; toast(`${d.name} is off the hook`); }
        else { state.blame[k] = true; toast(d.name === 'IT' ? `🫵 IT: "${EXCUSES[Math.floor(Math.random() * EXCUSES.length)]}"` : `🫵 Blamed ${d.name}`); }
        save(); draw();
      }

      function addDept() {
        const name = clip(deptIn.value);
        if (!name) { toast('Name the department first'); deptIn.focus(); return; }
        if (state.depts.length >= MAX_DEPTS) { toast(`Max ${MAX_DEPTS} departments. Merge some!`); return; }
        if (state.depts.some((d) => d.name.toLowerCase() === name.toLowerCase())) { toast('That department already exists'); return; }
        state.depts.push({ id: uid(), name }); deptIn.value = '';
        save(); draw(); toast(`🏢 ${name} joined the blame game`);
      }
      function addProb() {
        const name = clip(probIn.value);
        if (!name) { toast('Describe the problem first'); probIn.focus(); return; }
        if (state.problems.length >= MAX_PROBLEMS) { toast(`Max ${MAX_PROBLEMS} problems. Solve some!`); return; }
        const p = { id: uid(), name };
        state.problems.push(p);
        const it = state.depts.find((d) => d.name.toLowerCase() === 'it');
        if (it) state.blame[key(p.id, it.id)] = true;
        probIn.value = '';
        save(); draw(); toast(it ? '🔥 New problem. IT already blamed, as is tradition.' : '🔥 New problem logged');
      }
      deptIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') addDept(); });
      probIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') addProb(); });

      function removeDept(d) {
        if (!confirm(`Dissolve ${d.name}? Its blame disappears with it.`)) return;
        state.depts = state.depts.filter((x) => x.id !== d.id);
        for (const k of Object.keys(state.blame)) if (k.endsWith(`|${d.id}`)) delete state.blame[k];
        save(); draw(); toast(`${d.name} dissolved`);
      }
      function removeProb(p) {
        state.problems = state.problems.filter((x) => x.id !== p.id);
        for (const k of Object.keys(state.blame)) if (k.startsWith(`${p.id}|`)) delete state.blame[k];
        save(); draw(); toast('✅ Problem solved (deleted, same thing)');
      }

      function draw() {
        if (!state.depts.length || !state.problems.length) {
          tableBox.replaceChildren(h('p', { class: 'muted' }, !state.depts.length ? 'No departments left. Who will we blame now? Add one below.' : 'No problems! Suspicious. Add one below.'));
        } else {
          tableBox.replaceChildren(h('table', { class: 'bm-table' },
            h('thead', {}, h('tr', {},
              h('th', { class: 'bm-prob', scope: 'col' }, 'Problem'),
              ...state.depts.map((d) => h('th', { scope: 'col', class: 'bm-dept' },
                h('div', {}, d.name),
                h('button', { class: 'bm-x', type: 'button', 'aria-label': `Remove department ${d.name}`, onclick: () => removeDept(d) }, '✕'))))),
            h('tbody', {}, ...state.problems.map((p) => h('tr', {},
              h('th', { scope: 'row', class: 'bm-prob' },
                h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '4px', justifyContent: 'space-between' } },
                  h('span', { style: { wordBreak: 'break-word', minWidth: '0' } }, p.name),
                  h('button', { class: 'bm-x', type: 'button', 'aria-label': `Remove problem ${p.name}`, onclick: () => removeProb(p) }, '✕'))),
              ...state.depts.map((d) => {
                const on = !!state.blame[key(p.id, d.id)];
                return h('td', {}, h('button', {
                  class: 'bm-cell', type: 'button', 'aria-pressed': String(on),
                  'aria-label': `Blame ${d.name} for ${p.name}`, title: on ? `${d.name} is to blame` : `Blame ${d.name}`,
                  onclick: () => toggle(p, d),
                }, on ? '🫵' : '·'));
              })))),
            h('tfoot', {}, h('tr', {},
              h('th', { class: 'bm-prob', scope: 'row' }, 'Total blame'),
              ...state.depts.map((d) => h('td', { style: { fontWeight: '800' } }, String(countFor(d))))))));
        }
        const r = ranking();
        const max = Math.max(1, ...r.map((x) => x.n));
        const unblamed = state.problems.filter((p) => !state.depts.some((d) => state.blame[key(p.id, d.id)])).length;
        board.replaceChildren(
          ...r.map(({ d, n }, i) => h('div', {},
            h('div', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } },
              h('span', { style: { minWidth: '0', wordBreak: 'break-word', fontWeight: i === 0 && n ? '800' : '600' } }, `${i === 0 && n ? '🏆 ' : ''}${d.name}`),
              h('b', { style: { fontVariantNumeric: 'tabular-nums' } }, String(n))),
            h('div', { class: 'bm-bar', 'aria-hidden': 'true' }, h('div', { style: { width: `${(n / max) * 100}%` } })))),
          unblamed ? h('p', { class: 'muted', style: { margin: '4px 0 0', fontSize: '13px' } }, `${unblamed} problem${unblamed === 1 ? ' has' : 's have'} nobody to blame. Unacceptable.`) : null);
      }

      const blameIT = h('button', { class: 'btn sm', type: 'button', onclick: () => {
        let it = state.depts.find((d) => d.name.toLowerCase() === 'it');
        if (!it) {
          if (state.depts.length >= MAX_DEPTS) { toast('No room to bring IT back. Remove a department first.'); return; }
          it = { id: uid(), name: 'IT' }; state.depts.unshift(it);
        }
        state.blame = {};
        state.problems.forEach((p) => { state.blame[key(p.id, it.id)] = true; });
        save(); draw(); toast('🫵 Order restored: IT is to blame for everything');
      } }, '🫵 Blame IT for everything');
      const reset = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!confirm('Restore the default departments and problems? Your custom ones will be removed.')) return;
        state = defaults(); save(); draw(); toast('Matrix restored to factory blame');
      } }, 'Restore defaults');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Who is to blame for what? Tap a cell to point the finger. Saved only in this browser.'),
          h('span', { class: 'pill demo' }, 'Just for fun')),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { marginBottom: '10px' } }, blameIT, reset),
          tableBox),
        h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', marginTop: '16px' } },
          h('div', { class: 'card' },
            h('h3', {}, '🏢 Add a department'),
            h('label', { for: 'bm-dept', class: 'sr-only' }, 'Department name'), deptIn,
            h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn sm', type: 'button', onclick: addDept }, 'Add department'))),
          h('div', { class: 'card' },
            h('h3', {}, '🔥 Add a problem'),
            h('label', { for: 'bm-prob', class: 'sr-only' }, 'Problem'), probIn,
            h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn sm', type: 'button', onclick: addProb }, 'Add problem')))),
        h('section', { class: 'card', 'aria-label': 'Blame leaderboard', style: { marginTop: '16px' } },
          h('h3', {}, '📊 Blame leaderboard'),
          board),
      );
      draw();
    },
  });
})();
