// Compliance: checklists for unusual regulations (dragon fire safety, unicorn data protection, time-travel audits…).
// Data lives in the "compliance" store (local only):
//   { kind: 'check', reg, item }   one record per ticked requirement (item = built-in id or custom record id)
//   { kind: 'custom', reg, text }  a requirement added by the visitor
// Emits "compliance:checked" and "compliance:certified". Adds a Dashboard widget. Entirely fictional regulations.
(() => {
  const REGS = [
    {
      id: 'dragon', name: 'Dragon Fire Safety', emoji: '🐉', color: '#FF7369',
      authority: 'Directive 451/F of the Bureau of Scorch Prevention',
      penalty: 'Non-compliance may result in the office becoming a very large barbecue.',
      items: [
        ['extinguisher', 'Fire extinguishers rated for dragonfire (Class D for Dragon) on every floor'],
        ['asbestos', 'Breakroom curtains replaced with flame-proof (non-asbestos) alternatives'],
        ['sneeze', 'Dragon sneeze warning signs posted near all pepper shakers'],
        ['hoard', 'Hoard inventory filed; no employee staplers have been hoarded'],
        ['ceiling', 'Ceiling height of at least 12 m in all meeting rooms used by the dragon'],
        ['drill', 'Quarterly "stop, drop and roll away from the dragon" drill held'],
        ['marshmallow', 'Marshmallow toasting restricted to designated scorch zones'],
      ],
    },
    {
      id: 'unicorn', name: 'Unicorn Data Protection', emoji: '🦄', color: '#c084fc',
      authority: 'General Unicorn Data Protection Regulation (GUDPR), Article ✨',
      penalty: 'Fines of up to 4% of annual rainbow output, or 20 million sparkles, whichever is shinier.',
      items: [
        ['consent', 'Explicit consent obtained before storing any unicorn\'s horn length'],
        ['glitter', 'Glitter encrypted at rest and in transit'],
        ['dpo', 'A Data Protection Officer appointed (must believe in unicorns)'],
        ['forget', 'Right to be forgotten honored: unicorns may vanish into the mist on request'],
        ['rainbow', 'Rainbow-tables banned from the server room'],
        ['minimise', 'Only the minimum magic needed is collected'],
        ['breach', 'Breaches reported within 72 hours (or one full moon)'],
      ],
    },
    {
      id: 'timetravel', name: 'Time-Travel Audit', emoji: '⏳', color: '#7dd3fc',
      authority: 'Temporal Accounting Standards Board (will be founded in 2087)',
      penalty: 'Auditors will arrive yesterday. They are already disappointed.',
      items: [
        ['paradox', 'No invoices paid before they were issued'],
        ['grandfather', 'Grandfather clause reviewed (all grandfathers alive and accounted for)'],
        ['ledger', 'Ledgers reconciled across at least three timelines'],
        ['stocks', 'No trading on stock prices from the future'],
        ['butterfly', 'Butterfly-effect impact assessment filed for every time trip'],
        ['meeting', 'Nobody attended the same meeting twice (once was bad enough)'],
        ['receipts', 'Receipts kept for 7 years, in every year'],
      ],
    },
    {
      id: 'haunted', name: 'Haunted Office Occupancy', emoji: '👻', color: '#FFB06D',
      authority: 'Spectral Workplace Safety Act, Section Boo',
      penalty: 'Ghosts may unionise.',
      items: [
        ['register', 'All resident ghosts registered with HR (Gerald does not count)'],
        ['chains', 'Chain-rattling limited to after 6 p.m.'],
        ['cold', 'Cold spots marked on the office floor plan'],
        ['printer', 'Possessed printer exorcised or given its own desk'],
        ['exit', 'Emergency exits usable by both the living and the dead'],
      ],
    },
  ];
  const regOf = (id) => REGS.find((r) => r.id === id) || null;
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);

  function snapshot(store) {
    const all = store.all();
    const checks = new Set(all.filter((x) => x.kind === 'check').map((x) => `${x.reg}|${x.item}`));
    const lastCheck = {};
    for (const x of all) if (x.kind === 'check') lastCheck[x.reg] = Math.max(lastCheck[x.reg] || 0, x.created || 0);
    const customs = all.filter((x) => x.kind === 'custom' && regOf(x.reg));
    const items = (r) => [
      ...r.items.map(([id, text]) => ({ id, text, custom: null })),
      ...customs.filter((c) => c.reg === r.id).map((c) => ({ id: c.id, text: c.text || 'Unnamed requirement', custom: c })),
    ];
    const progress = (r) => { const it = items(r); const done = it.filter((i) => checks.has(`${r.id}|${i.id}`)).length; return { done, total: it.length, pct: it.length ? Math.round((done / it.length) * 100) : 0 }; };
    return { all, checks, items, progress, lastCheck };
  }

  const css = document.createElement('style');
  css.textContent = `
    .cm-chip[aria-pressed="true"] { background: #1f2130; color: #fff; }
    .cm-bar { height: 10px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 6px; }
    .cm-bar > div { height: 100%; transition: width .3s; }
    .cm-item { display: flex; gap: 10px; align-items: flex-start; padding: 10px 4px; border-bottom: 1px solid #1e2029; margin: 0; color: #e9e9ee; font-size: 15px; cursor: pointer; }
    .cm-item input { width: 20px; height: 20px; margin: 2px 0 0; flex: none; accent-color: #5fd38d; }
    .cm-item.cm-done span { color: #8b8d9a; text-decoration: line-through; }
    .cm-cert { margin-top: 14px; background: #f6f1e3; color: #222; font-family: Georgia, "Times New Roman", serif; border: 4px double #b48a3c; border-radius: 6px; padding: 16px; text-align: center; overflow-wrap: anywhere; }
    .cm-cert h4 { margin: 0 0 4px; font-size: clamp(17px, 4.5vw, 22px); }
    @media (prefers-reduced-motion: reduce) { .cm-bar > div { transition: none; } }`;
  document.head.append(css);

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go, store } = ctx;
    const s = snapshot(store('compliance'));
    let done = 0, total = 0;
    REGS.forEach((r) => { const p = s.progress(r); done += p.done; total += p.total; });
    const pct = total ? Math.round((done / total) * 100) : 0;
    el.append(h('div', { class: 'card', style: { marginTop: '12px' } },
      h('h3', {}, '🛡️ Compliance'),
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('span', { style: { fontWeight: '800', fontSize: '18px' } }, `${pct}% compliant`),
        h('button', { class: 'btn line sm', type: 'button', onclick: () => go('compliance') }, 'Open checklists')),
      h('div', { class: 'cm-bar', 'aria-hidden': 'true' }, h('div', { style: { width: `${pct}%`, background: '#5fd38d' } }))));
  });

  let active = REGS[0].id;

  Factory.register({
    id: 'compliance', name: 'Compliance', icon: '🛡️', order: 31,
    render(el, { h, store, toast, emit }) {
      const db = store('compliance');
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Choose a regulation', style: { marginTop: '16px' } });
      const panel = h('div', { 'aria-live': 'polite' });

      function toggle(r, item) {
        const before = snapshot(db).progress(r);
        const rec = db.all().find((x) => x.kind === 'check' && x.reg === r.id && x.item === item.id);
        if (rec) db.remove(rec.id);
        else { const added = db.add({ kind: 'check', reg: r.id, item: item.id }); emit('compliance:checked', added); }
        const after = snapshot(db).progress(r);
        if (after.total && after.done === after.total && before.done < before.total) {
          emit('compliance:certified', { reg: r.id, name: r.name });
          toast(`${r.emoji} Fully compliant! Certificate issued.`);
        }
        draw();
      }

      function draw() {
        const s = snapshot(db);
        let done = 0, total = 0;
        REGS.forEach((r) => { const p = s.progress(r); done += p.done; total += p.total; });
        const certified = REGS.filter((r) => { const p = s.progress(r); return p.total && p.done === p.total; }).length;
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '🛡️ Overall compliance'), h('div', { class: 'big' }, `${total ? Math.round((done / total) * 100) : 0}%`)),
          h('div', { class: 'card' }, h('h3', {}, '✅ Requirements met'), h('div', { class: 'big' }, `${done}/${total}`)),
          h('div', { class: 'card' }, h('h3', {}, '📜 Certificates'), h('div', { class: 'big' }, `${certified}/${REGS.length}`)));

        chips.replaceChildren(...REGS.map((r) => {
          const p = s.progress(r);
          return h('button', { class: 'btn line sm cm-chip', type: 'button', 'aria-pressed': String(active === r.id), onclick: () => { active = r.id; draw(); } },
            `${r.emoji} ${r.name} · ${p.pct}%`);
        }));

        const r = regOf(active) || REGS[0];
        const p = s.progress(r);
        const items = s.items(r);
        const complete = p.total && p.done === p.total;

        const newText = h('input', { id: 'cm-new', maxlength: 160, placeholder: 'e.g. Dragon must sign the visitor log' });
        const addCustom = () => {
          const text = clip(newText.value, 160);
          if (!text) { toast('Describe the requirement first'); newText.focus(); return; }
          db.add({ kind: 'custom', reg: r.id, text });
          toast('📋 Requirement added');
          draw();
          const again = document.getElementById('cm-new'); if (again) again.focus();
        };
        newText.addEventListener('keydown', (e) => { if (e.key === 'Enter') addCustom(); });

        panel.replaceChildren(h('section', { class: 'card', 'aria-label': `${r.name} checklist`, style: { marginTop: '12px', borderColor: r.color } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('div', { style: { fontSize: '19px', fontWeight: '900', wordBreak: 'break-word' } }, `${r.emoji} ${r.name}`),
              h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, r.authority)),
            h('span', { class: 'pill', style: { color: complete ? '#5fd38d' : r.color, borderColor: complete ? '#5fd38d' : r.color } }, complete ? '✅ Compliant' : `${p.done}/${p.total} done`)),
          h('div', { class: 'cm-bar', role: 'progressbar', 'aria-label': `${r.name} progress`, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(p.pct) },
            h('div', { style: { width: `${p.pct}%`, background: complete ? '#5fd38d' : r.color } })),
          h('p', { style: { margin: '8px 0 4px', fontStyle: 'italic', color: r.color, fontSize: '13px' } }, `⚠️ ${r.penalty}`),
          h('div', { style: { marginTop: '6px' } }, ...items.map((it) => {
            const on = s.checks.has(`${r.id}|${it.id}`);
            const id = `cm-${r.id}-${it.id}`;
            const box = h('input', { type: 'checkbox', id, onchange: () => toggle(r, it) });
            box.checked = on;
            return h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start', gap: '6px' } },
              h('label', { for: id, class: `cm-item${on ? ' cm-done' : ''}`, style: { flex: '1', minWidth: '0' } }, box, h('span', { style: { wordBreak: 'break-word' } }, it.text)),
              it.custom ? h('button', { class: 'btn line sm', type: 'button', style: { marginTop: '6px' }, 'aria-label': `Remove requirement: ${it.text}`, onclick: () => {
                if (!confirm('Remove this requirement?')) return;
                db.all().filter((x) => x.kind === 'check' && x.reg === r.id && x.item === it.id).forEach((x) => db.remove(x.id));
                db.remove(it.custom.id);
                toast('Requirement repealed');
                draw();
              } }, 'Remove') : null);
          })),
          h('label', { for: 'cm-new' }, 'Add your own requirement'),
          newText,
          h('div', { class: 'row', style: { marginTop: '10px' } },
            h('button', { class: 'btn', type: 'button', onclick: addCustom }, 'Add requirement'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => {
              if (!p.done) { toast('Nothing to reset'); return; }
              if (!confirm(`Untick every item on the ${r.name} checklist?`)) return;
              db.all().filter((x) => x.kind === 'check' && x.reg === r.id).forEach((x) => db.remove(x.id));
              toast('Checklist reset. The auditors smile ominously.');
              draw();
            } }, 'Reset checklist')),
          complete ? h('div', { class: 'cm-cert', role: 'note' },
            h('div', { 'aria-hidden': 'true', style: { fontSize: '34px', lineHeight: '1' } }, `📜${r.emoji}`),
            h('h4', {}, 'Certificate of Compliance'),
            h('p', { style: { margin: '4px 0' } }, `This office is hereby declared fully compliant with ${r.name}.`),
            h('p', { style: { margin: '4px 0', fontSize: '13px', color: '#555' } }, `Issued ${new Date(s.lastCheck[r.id] || Date.now()).toLocaleDateString()} by ${r.authority}.`),
            h('p', { style: { margin: '6px 0 0', fontSize: '11px', color: '#777' } }, 'Fictional regulation. Not valid with real dragons.')) : null));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '4px' } },
          h('span', { class: 'muted' }, 'Stay on the right side of the most unusual regulations. Tick requirements as you meet them.'),
          h('span', { class: 'pill demo' }, 'Fictional regulations')),
        stats,
        chips,
        panel,
      );
      draw();
    },
  });
})();
