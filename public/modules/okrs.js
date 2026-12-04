// OKRs: objectives with measurable key results. By design every progress bar stops at 99%:
// goals are meant to be unreachable. Hitting or beating a target still shows 99% (with a gentle quip).
// Data lives in the "okrs" store (local only):
//   { title, quarter, krs: [{ id, title, current, target, unit }] }
// Emits "okrs:changed" after edits and "okrs:almost" when a key result reaches its target (and shows 99%).
(() => {
  const CAP = 99;
  const QUIPS = [
    'So close! Leadership has already raised the bar.',
    '99%. The last 1% is a journey, not a destination.',
    'Target met? Interesting. The target has been moved.',
    'Almost there. Forever.',
    'Great work! Now let\'s stretch that stretch goal.',
    'The final percent is reserved for next quarter.',
    'Achievement unlocked: "Nearly".',
    'Our OKR framework does not recognise the concept of "done".',
  ];
  const DEMO = [
    { title: 'Become the most synergistic team in the galaxy', krs: [['Say "synergy" in meetings', 40, 50, 'times'], ['Align all stakeholders', 12, 12, 'stakeholders'], ['Circle back on every thread', 7, 30, 'threads']] },
    { title: 'Delight our customers (and Gerald)', krs: [['Raise NPS', 61, 70, 'points'], ['Answer support tickets within a day', 95, 100, '%'], ['Snacks fed to Gerald', 230, 200, 'carrots']] },
    { title: 'Ship the thing', krs: [['Features shipped', 3, 3, 'features'], ['Bugs fixed', 18, 25, 'bugs']] },
  ];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmt = (n) => (Math.round(num(n) * 100) / 100).toLocaleString();
  // Real progress in percent (0–100), before the cap.
  const realPct = (kr) => { const t = num(kr.target); if (t <= 0) return 0; return Math.max(0, Math.min(100, (num(kr.current) / t) * 100)); };
  const shown = (p) => Math.min(CAP, Math.floor(p));
  const objReal = (o) => { const krs = Array.isArray(o.krs) ? o.krs : []; return krs.length ? krs.reduce((s, k) => s + realPct(k), 0) / krs.length : 0; };
  const quarters = () => {
    const d = new Date(); const q = Math.floor(d.getMonth() / 3) + 1; const y = d.getFullYear();
    const out = [];
    for (let i = 0; i < 4; i++) { const qq = ((q - 1 + i) % 4) + 1; const yy = y + Math.floor((q - 1 + i) / 4); out.push(`Q${qq} ${yy}`); }
    return out;
  };

  const css = document.createElement('style');
  css.textContent = `
    .okr-bar { position: relative; height: 12px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 6px; }
    .okr-bar > div { height: 100%; background: linear-gradient(90deg, #FF7369, #FFB06D); transition: width .4s; }
    .okr-bar.okr-max > div { background: linear-gradient(90deg, #FFB06D, #5fd38d); }
    .okr-bar.okr-max::after { content: ""; position: absolute; right: 0; top: 0; bottom: 0; width: 1%; background: repeating-linear-gradient(45deg, #FF7369 0 3px, #1f2130 3px 6px); }
    .okr-kr { padding: 10px 0; border-top: 1px solid #1e2029; }
    .okr-num { width: 110px; }
    @media (prefers-reduced-motion: reduce) { .okr-bar > div { transition: none; } }`;
  document.head.append(css);

  function bar(h, p, label) {
    const s = shown(p);
    return h('div', { class: `okr-bar${p >= 100 ? ' okr-max' : ''}`, role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(s), title: p >= 100 ? 'Capped at 99%. Goals are unreachable by design.' : `${s}%` },
      h('div', { style: { width: `${s}%` } }));
  }

  Factory.register({
    id: 'okrs', name: 'OKRs', icon: '🏔️', order: 27,
    render(el, { h, store, toast, emit }) {
      const okrs = store('okrs');

      const title = h('input', { id: 'okr-title', maxlength: 140, placeholder: 'e.g. Become the market leader in vibes' });
      const quarter = h('select', { id: 'okr-q' }, ...quarters().map((q) => h('option', { value: q }, q)));
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const list = h('div', { class: 'list' });

      const changed = () => { emit('okrs:changed', okrs.all()); draw(); };

      function addObjective() {
        const t = clip(title.value, 140);
        if (!t) { toast('Name your objective first'); title.focus(); return; }
        okrs.add({ title: t, quarter: quarter.value, krs: [] });
        title.value = '';
        toast('🏔️ Objective set. Aim high (you will not quite get there).');
        changed();
      }
      title.addEventListener('keydown', (e) => { if (e.key === 'Enter') addObjective(); });

      function demo() {
        const q = quarters()[0];
        DEMO.forEach((o) => okrs.add({ title: o.title, quarter: q, demo: true, krs: o.krs.map(([t, c, tg, u]) => ({ id: uid(), title: t, current: c, target: tg, unit: u })) }));
        toast('Demo OKRs added. Note how none of them are done.');
        changed();
      }

      function setKr(o, krId, patch) {
        const cur = okrs.get(o.id);
        if (!cur) return;
        const krs = (cur.krs || []).map((k) => (k.id === krId ? { ...k, ...patch } : k));
        const before = (cur.krs || []).find((k) => k.id === krId);
        const after = krs.find((k) => k.id === krId);
        okrs.update(o.id, { krs });
        if (before && after && realPct(before) < 100 && realPct(after) >= 100) {
          emit('okrs:almost', { objective: okrs.get(o.id), kr: after });
          toast(`99%! ${pick(QUIPS)}`);
        }
        changed();
      }

      function krRow(o, k) {
        const p = realPct(k);
        const input = h('input', { class: 'okr-num', type: 'number', step: 'any', inputmode: 'decimal', value: String(num(k.current)), 'aria-label': `Current value for ${k.title}` });
        input.addEventListener('change', () => setKr(o, k.id, { current: num(input.value) }));
        const step = Math.max(1, Math.round(num(k.target) / 10));
        return h('div', { class: 'okr-kr' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1', wordBreak: 'break-word' } }, `🔑 ${k.title || 'Key result'}`),
            h('b', { style: { fontVariantNumeric: 'tabular-nums' } }, `${shown(p)}%`)),
          bar(h, p, `Progress of ${k.title || 'key result'}`),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } },
            `${fmt(k.current)} / ${fmt(k.target)}${k.unit ? ` ${k.unit}` : ''}${p >= 100 ? ' · target reached, progress capped at 99% (by design)' : ''}`),
          h('div', { class: 'row', style: { marginTop: '8px' } },
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Decrease ${k.title} by ${step}`, onclick: () => setKr(o, k.id, { current: num(k.current) - step }) }, `−${step}`),
            input,
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Increase ${k.title} by ${step}`, onclick: () => setKr(o, k.id, { current: num(k.current) + step }) }, `+${step}`),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete key result ${k.title}`, onclick: () => {
              if (!confirm('Delete this key result?')) return;
              const cur = okrs.get(o.id); if (!cur) return;
              okrs.update(o.id, { krs: (cur.krs || []).filter((x) => x.id !== k.id) });
              toast('Key result removed'); changed();
            } }, 'Delete')));
      }

      function card(o) {
        const krs = Array.isArray(o.krs) ? o.krs : [];
        const p = objReal(o);
        const krTitle = h('input', { maxlength: 120, placeholder: 'e.g. Reach 1,000 happy users', 'aria-label': 'New key result' });
        const krTarget = h('input', { class: 'okr-num', type: 'number', min: 0, step: 'any', inputmode: 'decimal', placeholder: 'Target', 'aria-label': 'Target value' });
        const krUnit = h('input', { class: 'okr-num', maxlength: 20, placeholder: 'Unit', 'aria-label': 'Unit (optional)' });
        const addKr = () => {
          const t = clip(krTitle.value, 120); const tg = num(krTarget.value);
          if (!t) { toast('Describe the key result'); krTitle.focus(); return; }
          if (tg <= 0) { toast('Set a target above zero'); krTarget.focus(); return; }
          const cur = okrs.get(o.id); if (!cur) return;
          okrs.update(o.id, { krs: [...(cur.krs || []), { id: uid(), title: t, current: 0, target: tg, unit: clip(krUnit.value, 20) }] });
          toast('🔑 Key result added');
          changed();
        };
        krTitle.addEventListener('keydown', (e) => { if (e.key === 'Enter') addKr(); });
        return h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('b', { style: { fontSize: '17px', wordBreak: 'break-word' } }, `🏔️ ${o.title || 'Objective'}`),
              h('div', { class: 'row', style: { marginTop: '4px' } },
                h('span', { class: 'pill' }, o.quarter || '—'),
                o.demo ? h('span', { class: 'pill demo' }, 'Demo') : null)),
            h('div', { style: { fontWeight: '800', fontSize: '22px', fontVariantNumeric: 'tabular-nums' } }, `${shown(p)}%`)),
          bar(h, p, `Overall progress of ${o.title || 'objective'}`),
          p >= 100 ? h('p', { style: { margin: '6px 0 0', fontStyle: 'italic', color: '#FFB06D' } }, QUIPS[(o.title || '').length % QUIPS.length]) : null,
          krs.length ? h('div', { style: { marginTop: '8px' } }, ...krs.map((k) => krRow(o, k)))
            : h('p', { class: 'muted', style: { fontSize: '13px' } }, 'No key results yet. Add one below.'),
          h('div', { class: 'row', style: { marginTop: '10px', borderTop: '1px solid #1e2029', paddingTop: '10px' } },
            h('div', { style: { flex: '1 1 200px', minWidth: '0' } }, krTitle), krTarget, krUnit,
            h('button', { class: 'btn sm', type: 'button', onclick: addKr }, 'Add key result')),
          h('div', { class: 'row', style: { marginTop: '10px', justifyContent: 'flex-end' } },
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete objective ${o.title || ''}`, onclick: () => {
              if (!confirm('Delete this objective and its key results?')) return;
              okrs.remove(o.id); toast('Objective abandoned. Very agile.'); changed();
            } }, 'Delete objective')));
      }

      function draw() {
        const all = okrs.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        const krs = all.flatMap((o) => (Array.isArray(o.krs) ? o.krs : []));
        const avg = all.length ? all.reduce((s, o) => s + objReal(o), 0) / all.length : 0;
        const hit = krs.filter((k) => realPct(k) >= 100).length;
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '🏔️ Objectives'), h('div', { class: 'big' }, String(all.length))),
          h('div', { class: 'card' }, h('h3', {}, '🔑 Key results'), h('div', { class: 'big' }, String(krs.length))),
          h('div', { class: 'card' }, h('h3', {}, '📈 Average progress'), h('div', { class: 'big' }, `${shown(avg)}%`)),
          h('div', { class: 'card' }, h('h3', {}, '🏁 Goals reached'), h('div', { class: 'big' }, '0'),
            h('div', { class: 'muted', style: { fontSize: '12px' } }, hit ? `${hit} stuck at 99% (by design)` : 'By design')));
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No objectives yet. Set one above, or add demo OKRs.')); return; }
        list.replaceChildren(...all.map(card));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Set objectives and measurable key results. Progress bars stop at 99%: true greatness is always one percent away.'),
          h('span', { class: 'pill demo' }, 'Unreachable by design')),
        h('div', { class: 'card' },
          h('h3', {}, '🏔️ New objective'),
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' } },
            h('div', { style: { gridColumn: '1 / -1' } }, h('label', { for: 'okr-title' }, 'Objective'), title),
            h('div', {}, h('label', { for: 'okr-q' }, 'Quarter'), quarter)),
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: addObjective }, 'Add objective'),
            h('button', { class: 'btn line sm', type: 'button', onclick: demo }, 'Add demo OKRs'))),
        stats,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Objectives'),
        list,
      );
      draw();
    },
  });
})();
