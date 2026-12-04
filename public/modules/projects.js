// Projects: a Gantt chart where every delay bar is labelled with an excuse.
// Data lives in the "projects" store (local only):
//   { name, start: 'YYYY-MM-DD', days, done, delays: [{ id, days, excuse }] }
// Delays are stacked right after the planned bar, in order. Emits "projects:created" and "projects:delayed".
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const EXCUSES = [
    'Gerald ate the requirements doc', 'Mercury is in retrograde', 'Waiting on Legal', 'The fax arrived upside down',
    'Coffee machine was offline', 'Stakeholder wanted "just one small change"', 'Scope crept in at night',
    'Pivoted, then pivoted back', 'The intern has the only key', 'Server was in a mood', 'Lost in a reply-all chain',
    'Meeting about the delay ran long', 'Blocked by a dependency\'s dependency', 'Works on my machine',
    'The office plant needed emotional support', 'Rival of the week copied our roadmap', 'Waiting for the CEO (a cat) to wake up',
    'Daylight saving time, somehow', 'Someone said "quick question"', 'Budget stuck in Expenses (dragon insurance)',
  ];
  const DELAY_COLORS = ['#FF7369', '#c084fc', '#FFB06D', '#f472b6', '#facc15'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const diff = (a, b) => Math.round((b - a) / DAY);
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const short = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function norm(p) {
    const start = parse(p.start) || today();
    const days = int(p.days, 1, 365, 7);
    const delays = (Array.isArray(p.delays) ? p.delays : []).filter((x) => x && typeof x === 'object')
      .map((x) => ({ id: String(x.id || rid()), days: int(x.days, 1, 90, 1), excuse: clip(x.excuse, 80) || 'No excuse given (bold)' }));
    const late = delays.reduce((s, x) => s + x.days, 0);
    return { ...p, startD: start, days, delays, late, planEnd: addDays(start, days), end: addDays(start, days + late) };
  }

  const css = document.createElement('style');
  css.textContent = `
    .pj-chart { overflow-x: auto; margin-top: 10px; }
    .pj-inner { min-width: 680px; position: relative; }
    .pj-scale { position: relative; height: 22px; border-bottom: 1px solid #2b2e3a; font-size: 11px; color: #8b8d9a; }
    .pj-tick { position: absolute; top: 0; height: 100%; padding-left: 4px; border-left: 1px solid #2b2e3a; white-space: nowrap; }
    .pj-row { padding: 8px 0; border-bottom: 1px solid #1e2029; }
    .pj-name { font-weight: 700; font-size: 13px; margin-bottom: 4px; word-break: break-word; }
    .pj-track { position: relative; height: 30px; }
    .pj-bar { position: absolute; top: 3px; height: 24px; border-radius: 6px; font: 700 11px/24px system-ui, sans-serif; padding: 0 6px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: #111; box-sizing: border-box; cursor: help; }
    .pj-plan { background: linear-gradient(90deg, #5fd38d, #7dd3fc); }
    .pj-delay { border-left: 2px solid #0b0c10; }
    .pj-done .pj-bar { opacity: .55; }
    .pj-today { position: absolute; top: 22px; bottom: 0; width: 2px; background: #FFB06D; pointer-events: none; z-index: 2; }
    .pj-today span { position: absolute; top: -2px; left: 4px; font-size: 10px; color: #FFB06D; font-weight: 800; }
    .pj-ex { display: flex; justify-content: space-between; gap: 8px; align-items: center; padding: 5px 0; border-bottom: 1px dashed #1e2029; font-size: 13px; }
    .pj-ex span { min-width: 0; word-break: break-word; }
    .pj-dot { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: middle; }`;
  document.head.append(css);

  Factory.register({
    id: 'projects', name: 'Projects', icon: '📅', order: 33,
    render(el, { h, store, toast, emit }) {
      const projects = store('projects');

      const name = h('input', { id: 'pj-name', maxlength: 80, placeholder: 'e.g. Website relaunch' });
      const start = h('input', { id: 'pj-start', type: 'date', value: iso(today()) });
      const days = h('input', { id: 'pj-days', type: 'number', min: 1, max: 365, step: 1, inputmode: 'numeric', value: 14 });
      const chart = h('div', { class: 'pj-chart' });
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const list = h('div', { class: 'list' });

      function create() {
        const n = clip(name.value, 80);
        if (!n) { toast('Name the project first'); name.focus(); return; }
        if (!parse(start.value)) { toast('Pick a start date'); return; }
        const rec = projects.add({ name: n, start: start.value, days: int(days.value, 1, 365, 14), done: false, delays: [] });
        emit('projects:created', rec);
        name.value = '';
        toast('📅 Project planned. Optimistically.');
        draw();
      }
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') create(); });

      function demo() {
        const t = today();
        const mk = (n, off, d, delays) => projects.add({ name: n, start: iso(addDays(t, off)), days: d, done: false, demo: true, delays: delays.map(([dd, ex]) => ({ id: rid(), days: dd, excuse: ex })) });
        mk('Website relaunch', -20, 14, [[5, 'Gerald ate the requirements doc'], [7, 'Mercury is in retrograde']]);
        mk('Q4 roadmap', -10, 12, [[3, 'Meeting about the delay ran long']]);
        mk('Cloud migration (to a nicer cloud)', -28, 10, [[4, 'Server was in a mood'], [3, 'Works on my machine'], [6, 'Waiting on Legal'], [2, 'The fax arrived upside down']]);
        mk('Office plant watering system', 2, 6, []);
        toast('Demo projects added (and already late)');
        draw();
      }

      function addDelay(p, d, ex) {
        const excuse = clip(ex, 80) || pick(EXCUSES);
        const delays = norm(p).delays.concat({ id: rid(), days: int(d, 1, 90, 3), excuse });
        projects.update(p.id, { delays });
        emit('projects:delayed', { project: projects.get(p.id), excuse });
        toast(`⏳ Delayed: "${excuse}"`);
        draw();
      }
      function removeDelay(p, id) {
        projects.update(p.id, { delays: norm(p).delays.filter((x) => x.id !== id) });
        toast('Excuse withdrawn. Bold move.');
        draw();
      }

      function drawChart(all) {
        if (!all.length) { chart.replaceChildren(h('p', { class: 'muted' }, 'No projects yet. Plan one above, or add demo projects.')); return; }
        const t = today();
        let min = all.reduce((m, p) => (p.startD < m ? p.startD : m), t);
        let max = all.reduce((m, p) => (p.end > m ? p.end : m), addDays(t, 1));
        min = addDays(min, -2); max = addDays(max, 2);
        const total = Math.max(1, diff(min, max));
        const pct = (d) => `${(diff(min, d) / total) * 100}%`;
        const width = (n) => `${(n / total) * 100}%`;
        const step = Math.max(1, Math.ceil(total / 8));
        const ticks = [];
        for (let i = 0; i < total; i += step) { const d = addDays(min, i); ticks.push(h('div', { class: 'pj-tick', style: { left: pct(d) } }, short(d))); }

        const rows = all.map((p) => {
          let cursor = p.days;
          const bars = [h('div', { class: 'pj-bar pj-plan', style: { left: pct(p.startD), width: width(p.days) }, title: `Plan: ${p.days} days` }, p.name)];
          p.delays.forEach((x, i) => {
            const label = `Delay ${x.days} day${x.days === 1 ? '' : 's'}: ${x.excuse}`;
            bars.push(h('div', {
              class: 'pj-bar pj-delay', title: label,
              style: { left: pct(addDays(p.startD, cursor)), width: width(x.days), background: `repeating-linear-gradient(135deg, ${DELAY_COLORS[i % DELAY_COLORS.length]} 0 8px, #ffffff33 8px 9px, ${DELAY_COLORS[i % DELAY_COLORS.length]} 9px 16px)` },
            }, `⏳ ${x.excuse}`));
            cursor += x.days;
          });
          return h('div', { class: `pj-row${p.done ? ' pj-done' : ''}`, role: 'group', 'aria-label': `${p.name}: planned ${p.days} days from ${p.startD.toLocaleDateString()}, ${p.delays.length} delay${p.delays.length === 1 ? '' : 's'}` },
            h('div', { class: 'pj-name' }, `${p.done ? '✅ ' : ''}${p.name}`, p.late ? h('span', { class: 'muted', style: { fontWeight: '400' } }, ` · ${p.late} days late`) : null),
            h('div', { class: 'pj-track' }, ...bars));
        });
        const showToday = t >= min && t <= max;
        chart.replaceChildren(h('div', { class: 'pj-inner' },
          h('div', { class: 'pj-scale', 'aria-hidden': 'true' }, ...ticks),
          ...rows,
          showToday ? h('div', { class: 'pj-today', style: { left: pct(t) }, 'aria-hidden': 'true' }, h('span', {}, 'Today')) : null));
      }

      function drawList(all) {
        if (!all.length) { list.replaceChildren(); return; }
        list.replaceChildren(...all.map((p) => {
          const dIn = h('input', { id: `pj-dd-${p.id}`, type: 'number', min: 1, max: 90, step: 1, inputmode: 'numeric', value: 3 });
          const exIn = h('input', { id: `pj-ex-${p.id}`, maxlength: 80, placeholder: 'Leave empty for a random excuse' });
          exIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') addDelay(p, dIn.value, exIn.value); });
          return h('div', { class: 'card', style: { borderLeft: `3px solid ${p.late ? '#FF7369' : '#5fd38d'}` } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, `${p.done ? '✅ ' : '📅 '}${p.name || 'Untitled project'}`),
                h('div', { class: 'muted', style: { fontSize: '13px' } },
                  `Start ${p.startD.toLocaleDateString()} · planned end ${p.planEnd.toLocaleDateString()}${p.late ? ` · now ${p.end.toLocaleDateString()} (${p.late} days late)` : ' · on schedule (for now)'}`)),
              p.demo ? h('span', { class: 'pill demo' }, 'Demo') : null),
            p.delays.length
              ? h('div', { style: { marginTop: '8px' } }, h('h3', { style: { margin: '0 0 4px' } }, `Excuses (${p.delays.length})`),
                ...p.delays.map((x, i) => h('div', { class: 'pj-ex' },
                  h('span', {}, h('span', { class: 'pj-dot', 'aria-hidden': 'true', style: { background: DELAY_COLORS[i % DELAY_COLORS.length] } }), `+${x.days}d · ${x.excuse}`),
                  h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Remove excuse: ${x.excuse}`, onclick: () => removeDelay(p, x.id) }, '✕'))))
              : null,
            p.done ? null : h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '8px', marginTop: '6px' } },
              h('div', {}, h('label', { for: `pj-dd-${p.id}` }, 'Delay (days)'), dIn),
              h('div', { style: { gridColumn: 'span 2', minWidth: '0' } }, h('label', { for: `pj-ex-${p.id}` }, 'Excuse'), exIn)),
            h('div', { class: 'row', style: { marginTop: '10px' } },
              p.done ? null : h('button', { class: 'btn sm', type: 'button', onclick: () => addDelay(p, dIn.value, exIn.value) }, '⏳ Add delay'),
              p.done ? null : h('button', { class: 'btn line sm', type: 'button', onclick: () => { exIn.value = pick(EXCUSES); exIn.focus(); } }, '🎲 Random excuse'),
              h('button', { class: 'btn line sm', type: 'button', onclick: () => { projects.update(p.id, { done: !p.done }); toast(p.done ? 'Reopened. Brace for excuses.' : '✅ Shipped! Excuses archived for posterity.'); draw(); } }, p.done ? 'Reopen' : 'Mark done'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete project ${p.name || ''}`, onclick: () => {
                if (!confirm('Delete this project and all its excuses?')) return;
                projects.remove(p.id); toast('Project deleted. No excuse needed.'); draw();
              } }, 'Delete')));
        }));
      }

      function draw() {
        const all = projects.all().map(norm).sort((a, b) => a.startD - b.startD || (a.created || 0) - (b.created || 0));
        const excuses = all.reduce((s, p) => s + p.delays.length, 0);
        const late = all.reduce((s, p) => s + p.late, 0);
        const onTime = all.filter((p) => !p.late).length;
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '📅 Projects'), h('div', { class: 'big' }, String(all.length))),
          h('div', { class: 'card' }, h('h3', {}, '⏳ Excuses used'), h('div', { class: 'big', style: { color: excuses ? '#FF7369' : '#e9e9ee' } }, String(excuses))),
          h('div', { class: 'card' }, h('h3', {}, '📆 Days of delay'), h('div', { class: 'big' }, String(late))),
          h('div', { class: 'card' }, h('h3', {}, '🦄 Still on schedule'), h('div', { class: 'big' }, String(onTime))));
        drawChart(all);
        drawList(all);
      }

      el.append(
        h('p', { class: 'muted' }, 'Plan projects on a Gantt chart. When things slip (they will), add a delay: every delay bar is labelled with its excuse. Stored only in this browser.'),
        h('div', { class: 'card' },
          h('h3', {}, '➕ New project'),
          h('label', { for: 'pj-name' }, 'Project name'), name,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'pj-start' }, 'Start date'), start),
            h('div', {}, h('label', { for: 'pj-days' }, 'Planned length (days)'), days)),
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: create }, 'Plan project'),
            h('button', { class: 'btn line sm', type: 'button', onclick: demo }, 'Add demo projects'))),
        stats,
        h('section', { class: 'card', style: { marginTop: '16px' }, 'aria-label': 'Gantt chart' },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('h3', { style: { margin: '0' } }, '📊 Gantt chart of excuses'),
            h('span', { class: 'muted', style: { fontSize: '12px' } },
              h('span', { class: 'pj-dot', 'aria-hidden': 'true', style: { background: '#5fd38d' } }), 'Plan ',
              h('span', { class: 'pj-dot', 'aria-hidden': 'true', style: { background: '#FF7369', marginLeft: '8px' } }), 'Delay (excuse)')),
          chart),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Projects & excuses'),
        list,
      );
      draw();
    },
  });
})();
