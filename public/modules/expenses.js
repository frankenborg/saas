// Expenses: expense claims for wizards. Submit claims in magical categories; see totals per category.
// Data lives in the "expenses" store (local only): { description, category, amount, date, claimant, status }.
// status: 'submitted' | 'approved' | 'rejected'. Emits "expenses:submitted" and "expenses:reviewed".
(() => {
  const CATS = [
    { id: 'potions', label: 'Potions', emoji: '🧪', color: '#5fd38d' },
    { id: 'dragon', label: 'Dragon insurance', emoji: '🐉', color: '#FF7369' },
    { id: 'wand', label: 'Wand repair', emoji: '🪄', color: '#FFB06D' },
    { id: 'spellbooks', label: 'Spellbooks', emoji: '📜', color: '#7dd3fc' },
    { id: 'familiar', label: 'Familiar upkeep', emoji: '🦉', color: '#c084fc' },
    { id: 'broom', label: 'Broom travel', emoji: '🧹', color: '#facc15' },
    { id: 'robes', label: 'Robes & hats', emoji: '🎩', color: '#f472b6' },
    { id: 'crystal', label: 'Crystal ball subscriptions', emoji: '🔮', color: '#a3a3ff' },
  ];
  const OTHER = { id: 'other', label: 'Other arcana', emoji: '✨', color: '#8b8d9a' };
  const catOf = (id) => CATS.find((c) => c.id === id) || OTHER;
  const STATUS = {
    submitted: { label: 'Submitted', emoji: '📨', color: '#FFB06D' },
    approved: { label: 'Approved', emoji: '✅', color: '#5fd38d' },
    rejected: { label: 'Rejected', emoji: '🚫', color: '#FF7369' },
  };
  const DEMO = [
    ['Emergency invisibility potion (client meeting)', 'potions', 42.5, 'Merlin the Moderately Wise'],
    ['Annual dragon liability cover (office basement)', 'dragon', 1250, 'Facilities'],
    ['Wand re-cored after unfortunate stapler incident', 'wand', 180, 'Morgana Spreadsheet'],
    ['Polyjuice for the Q3 all-hands', 'potions', 89.99, 'Merlin the Moderately Wise'],
    ['Owl feed (premium mice)', 'familiar', 23.4, 'Hedwig\'s manager'],
    ['Broom taxi to the offsite', 'broom', 64, 'Morgana Spreadsheet'],
    ['Dragon insurance excess (it was the dragon\'s fault)', 'dragon', 500, 'Facilities'],
  ];
  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);

  const css = document.createElement('style');
  css.textContent = `
    .ex-chip[aria-pressed="true"] { background: #1f2130; color: #fff; }
    .ex-bar { height: 10px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 4px; }
    .ex-bar > div { height: 100%; }
    .ex-tot { display: grid; gap: 10px; }`;
  document.head.append(css);

  Factory.register({
    id: 'expenses', name: 'Expenses', icon: '🧙', order: 26,
    render(el, { h, store, toast, emit }) {
      const claims = store('expenses');
      let filter = 'all';
      let includeRejected = false;

      const desc = h('input', { id: 'ex-desc', maxlength: 120, placeholder: 'e.g. Potion of Focus for the board meeting' });
      const cat = h('select', { id: 'ex-cat' }, ...CATS.map((c) => h('option', { value: c.id }, `${c.emoji} ${c.label}`)), h('option', { value: OTHER.id }, `${OTHER.emoji} ${OTHER.label}`));
      const amount = h('input', { id: 'ex-amount', type: 'number', min: 0, max: 10000000, step: '0.01', inputmode: 'decimal', placeholder: 'e.g. 42.50' });
      const date = h('input', { id: 'ex-date', type: 'date', value: iso(new Date()) });
      const who = h('input', { id: 'ex-who', maxlength: 60, placeholder: 'e.g. Merlin the Moderately Wise' });

      function submit() {
        const d = clip(desc.value, 120);
        const amt = Math.round(Number(amount.value) * 100) / 100;
        if (!d) { toast('What did you spend the gold on?'); desc.focus(); return; }
        if (!Number.isFinite(amt) || amt <= 0) { toast('Enter an amount above zero'); amount.focus(); return; }
        if (!parse(date.value)) { toast('Pick a date'); return; }
        const category = catOf(cat.value).id;
        const rec = claims.add({ description: d, category, amount: amt, date: date.value, claimant: clip(who.value, 60) || 'Anonymous wizard', status: 'submitted' });
        emit('expenses:submitted', rec);
        desc.value = ''; amount.value = '';
        toast(`${catOf(category).emoji} Claim submitted to the Ministry of Finance`);
        draw();
      }
      [desc, amount].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); }));

      function demo() {
        const now = Date.now();
        DEMO.forEach(([description, category, amt, claimant], i) => {
          const status = i % 3 === 0 ? 'approved' : i === 4 ? 'rejected' : 'submitted';
          claims.add({ description, category, amount: amt, date: iso(new Date(now - i * 3 * 86400000)), claimant, status, demo: true });
        });
        toast('Demo claims conjured'); draw();
      }

      function review(c, status) {
        claims.update(c.id, { status, reviewedAt: Date.now() });
        emit('expenses:reviewed', claims.get(c.id));
        toast(status === 'approved' ? '✅ Approved. The treasury sighs.' : status === 'rejected' ? '🚫 Rejected. Nice try.' : '📨 Back in the queue');
        draw();
      }

      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const totals = h('div', { class: 'ex-tot' });
      const rejToggle = h('input', { id: 'ex-rej', type: 'checkbox', style: { width: 'auto', margin: '0' } });
      rejToggle.addEventListener('change', () => { includeRejected = rejToggle.checked; draw(); });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Filter claims', style: { marginTop: '10px' } });
      const list = h('div', { class: 'list' });

      function draw() {
        const all = claims.all();
        const sum = (xs) => xs.reduce((s, x) => s + (Number(x.amount) || 0), 0);
        const byStatus = (s) => all.filter((x) => (STATUS[x.status] ? x.status : 'submitted') === s);
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '💰 Total claimed'), h('div', { class: 'big' }, money(sum(all.filter((x) => x.status !== 'rejected'))))),
          ...Object.entries(STATUS).map(([id, s]) => h('div', { class: 'card' },
            h('h3', {}, `${s.emoji} ${s.label}`), h('div', { class: 'big', style: { color: byStatus(id).length ? s.color : '#e9e9ee' } }, String(byStatus(id).length)),
            h('div', { class: 'muted', style: { fontSize: '12px' } }, money(sum(byStatus(id)))))));

        // Totals per category
        const counted = all.filter((x) => includeRejected || x.status !== 'rejected');
        const map = new Map();
        for (const x of counted) { const c = catOf(x.category); const t = map.get(c.id) || { cat: c, total: 0, n: 0 }; t.total += Number(x.amount) || 0; t.n++; map.set(c.id, t); }
        const rows = [...CATS, OTHER].map((c) => map.get(c.id) || { cat: c, total: 0, n: 0 }).filter((r) => r.n || CATS.includes(r.cat)).sort((a, b) => b.total - a.total);
        const max = Math.max(1, ...rows.map((r) => r.total));
        const grand = rows.reduce((s, r) => s + r.total, 0);
        totals.replaceChildren(...rows.map((r) => h('div', {},
          h('div', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } },
            h('span', { style: { minWidth: '0', wordBreak: 'break-word' } }, `${r.cat.emoji} ${r.cat.label}`, h('span', { class: 'muted', style: { fontSize: '12px' } }, ` · ${r.n} claim${r.n === 1 ? '' : 's'}`)),
            h('b', { style: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } }, money(r.total))),
          h('div', { class: 'ex-bar', 'aria-hidden': 'true' }, h('div', { style: { width: `${(r.total / max) * 100}%`, background: r.cat.color } })))),
          h('div', { class: 'row', style: { justifyContent: 'space-between', borderTop: '1px solid #2b2e3a', paddingTop: '8px' } },
            h('b', {}, 'Grand total'), h('b', { style: { fontVariantNumeric: 'tabular-nums' } }, money(grand))));

        const opts = [['all', 'All'], ...Object.entries(STATUS).map(([id, s]) => [id, `${s.emoji} ${s.label}`])];
        chips.replaceChildren(...opts.map(([id, label]) => h('button', {
          class: 'btn line sm ex-chip', type: 'button', 'aria-pressed': String(filter === id), onclick: () => { filter = id; draw(); },
        }, label)));

        const shown = all.filter((x) => filter === 'all' || (STATUS[x.status] ? x.status : 'submitted') === filter)
          .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.created || 0) - (a.created || 0));
        if (!shown.length) {
          list.replaceChildren(h('p', { class: 'muted' }, all.length ? 'No claims with this status.' : 'No claims yet. Submit one above, or add demo claims.'));
          return;
        }
        list.replaceChildren(...shown.map((x) => {
          const c = catOf(x.category);
          const st = STATUS[x.status] || STATUS.submitted;
          const d = parse(x.date);
          return h('div', { class: 'card', style: { borderLeft: `3px solid ${c.color}` } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, x.description || 'Mysterious expense'),
                h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, `${x.claimant || 'Anonymous wizard'} · ${d ? d.toLocaleDateString() : '—'}`)),
              h('span', { style: { fontWeight: '800', fontSize: '18px', fontVariantNumeric: 'tabular-nums' } }, money(x.amount))),
            h('div', { class: 'row', style: { marginTop: '8px' } },
              h('span', { class: 'pill', style: { color: c.color, borderColor: c.color } }, `${c.emoji} ${c.label}`),
              h('span', { class: 'pill', style: { color: st.color, borderColor: st.color } }, `${st.emoji} ${st.label}`),
              x.demo ? h('span', { class: 'pill demo' }, 'Demo') : null),
            h('div', { class: 'row', style: { marginTop: '10px' } },
              x.status !== 'approved' ? h('button', { class: 'btn sm', type: 'button', onclick: () => review(x, 'approved') }, 'Approve') : null,
              x.status !== 'rejected' ? h('button', { class: 'btn line sm', type: 'button', onclick: () => review(x, 'rejected') }, 'Reject') : null,
              x.status !== 'submitted' && STATUS[x.status] ? h('button', { class: 'btn line sm', type: 'button', onclick: () => review(x, 'submitted') }, 'Reopen') : null,
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete claim ${x.description || ''}`, onclick: () => {
                if (!confirm('Delete this claim?')) return;
                claims.remove(x.id); toast('Claim vanished'); draw();
              } }, 'Delete')));
        }));
      }

      el.append(
        h('p', { class: 'muted' }, 'Submit expense claims for all your wizarding needs. Stored only in this browser. (Ministry approval not guaranteed.)'),
        h('div', { class: 'card' },
          h('h3', {}, '🧾 New claim'),
          h('label', { for: 'ex-desc' }, 'Description'), desc,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'ex-cat' }, 'Category'), cat),
            h('div', {}, h('label', { for: 'ex-amount' }, 'Amount ($)'), amount),
            h('div', {}, h('label', { for: 'ex-date' }, 'Date'), date),
            h('div', {}, h('label', { for: 'ex-who' }, 'Claimant'), who)),
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: submit }, 'Submit claim'),
            h('button', { class: 'btn line sm', type: 'button', onclick: demo }, 'Add demo claims'))),
        stats,
        h('section', { class: 'card', 'aria-label': 'Totals per category', style: { marginTop: '16px' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '10px' } },
            h('h3', { style: { margin: '0' } }, '📊 Totals per category'),
            h('label', { for: 'ex-rej', class: 'row', style: { margin: '0', gap: '6px', cursor: 'pointer' } }, rejToggle, 'Include rejected')),
          totals),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Claims'),
        chips,
        list,
      );
      draw();
    },
  });
})();
