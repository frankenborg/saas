// HR: an employee file with exactly one employee, Gerald the office goat.
// Logs performance reviews, snacks eaten and documents chewed. Stored locally in the "gerald" store,
// one entry per event with kind: 'review' | 'snack' | 'chew'.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const KINDS = {
    review: { label: 'Performance review', emoji: '📋', color: '#7dd3fc' },
    snack: { label: 'Snack eaten', emoji: '🥕', color: '#5fd38d' },
    chew: { label: 'Document chewed', emoji: '📄', color: '#FF7369' },
  };
  const RATINGS = [
    [1, 'Needs improvement (ate the improvement plan)'],
    [2, 'Below expectations'],
    [3, 'Meets expectations'],
    [4, 'Exceeds expectations'],
    [5, 'G.O.A.T.'],
  ];
  const IMPORTANCE = ['Trivial', 'Important', 'Critical', 'Legally binding'];
  const QUICK_SNACKS = ['Carrot', 'Hay bale', 'Apple', 'Someone\'s lunch', 'Potted plant', 'Lanyard'];
  const QUICK_DOCS = ['TPS report', 'Q3 budget', 'Meeting agenda', 'Signed contract', 'Sticky note', 'Expense receipt'];
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);

  Factory.register({
    id: 'hr', name: 'HR', icon: '🐐', order: 50,
    render(el, { h, store, toast, emit }) {
      const log = store('gerald');
      let filter = 'all';

      const add = (rec, msg) => { const r = log.add(rec); emit('hr:gerald', r); toast(msg); draw(); };

      // --- Snack form
      const snackWhat = h('input', { id: 'hr-snack', maxlength: 80, placeholder: 'e.g. Carrot' });
      const snackQty = h('input', { id: 'hr-snack-qty', type: 'number', min: 1, max: 999, step: 1, inputmode: 'numeric', value: 1 });
      const logSnack = (what) => {
        const name = clip(what, 80);
        if (!name) { toast('What did Gerald eat?'); return; }
        const qty = Math.min(999, Math.max(1, Math.round(Number(snackQty.value) || 1)));
        add({ kind: 'snack', what: name, qty }, `🥕 Gerald ate ${qty} × ${name}`);
        snackWhat.value = ''; snackQty.value = 1;
      };

      // --- Chewed document form
      const docWhat = h('input', { id: 'hr-doc', maxlength: 80, placeholder: 'e.g. Q3 budget' });
      const docImp = h('select', { id: 'hr-doc-imp' }, ...IMPORTANCE.map((x, i) => h('option', { value: String(i) }, x)));
      const logDoc = (what) => {
        const name = clip(what, 80);
        if (!name) { toast('Which document did Gerald chew?'); return; }
        const imp = Math.min(IMPORTANCE.length - 1, Math.max(0, Number(docImp.value) || 0));
        add({ kind: 'chew', what: name, importance: imp }, `📄 "${name}" has been chewed`);
        docWhat.value = ''; docImp.value = '0';
      };

      // --- Review form
      const revRating = h('select', { id: 'hr-rev-rating' }, ...RATINGS.map(([n, t]) => h('option', { value: String(n) }, `${stars(n)} ${t}`)));
      revRating.value = '3';
      const revBy = h('input', { id: 'hr-rev-by', maxlength: 60, placeholder: 'e.g. Facilities manager' });
      const revText = h('textarea', { id: 'hr-rev-text', maxlength: 1000, placeholder: 'Strengths, areas for growth, things he ate during the review…' });
      const logReview = () => {
        const rating = Math.min(5, Math.max(1, Math.round(Number(revRating.value) || 3)));
        const comment = String(revText.value || '').trim().slice(0, 1000);
        if (!comment) { toast('Write a few words for the review'); return; }
        add({ kind: 'review', rating, reviewer: clip(revBy.value, 60) || 'Anonymous manager', comment }, '📋 Review filed in Gerald\'s HR file');
        revText.value = ''; revBy.value = ''; revRating.value = '3';
      };
      [snackWhat].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') logSnack(snackWhat.value); }));
      docWhat.addEventListener('keydown', (e) => { if (e.key === 'Enter') logDoc(docWhat.value); });

      // --- Profile + stats
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const status = h('p', { style: { margin: '8px 0 0', fontStyle: 'italic', color: '#FFB06D' } });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Filter HR file', style: { marginTop: '12px' } });
      const list = h('div', { class: 'list' });

      function statusLine(all) {
        const now = Date.now();
        const recentSnacks = all.filter((x) => x.kind === 'snack' && now - (x.created || 0) < DAY).reduce((s, x) => s + (Number(x.qty) || 1), 0);
        const recentChews = all.filter((x) => x.kind === 'chew' && now - (x.created || 0) < DAY).length;
        if (!all.length) return 'New hire energy. Has not eaten anything important. Yet.';
        if (recentChews >= 3) return 'Currently under investigation by Compliance. Unbothered.';
        if (recentSnacks >= 10) return 'Extremely well fed. Napping under the standing desk.';
        if (recentChews > 0) return 'Mild paper breath. Denies everything.';
        if (recentSnacks > 0) return 'Content. Productive. Staring at the printer.';
        return 'Hungry. Eyeing the filing cabinet.';
      }

      function draw() {
        const all = log.all();
        const snacks = all.filter((x) => x.kind === 'snack');
        const chews = all.filter((x) => x.kind === 'chew');
        const reviews = all.filter((x) => x.kind === 'review');
        const avg = reviews.length ? reviews.reduce((s, x) => s + (Number(x.rating) || 0), 0) / reviews.length : 0;
        const critical = chews.filter((x) => (Number(x.importance) || 0) >= 2).length;
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '🥕 Snacks eaten'), h('div', { class: 'big' }, snacks.reduce((s, x) => s + (Number(x.qty) || 1), 0))),
          h('div', { class: 'card' }, h('h3', {}, '📄 Documents chewed'), h('div', { class: 'big' }, chews.length)),
          h('div', { class: 'card' }, h('h3', {}, '🚨 Critical docs lost'), h('div', { class: 'big', style: { color: critical ? '#FF7369' : '#e9e9ee' } }, critical)),
          h('div', { class: 'card' }, h('h3', {}, '📋 Review average'),
            h('div', { class: 'big' }, reviews.length ? avg.toFixed(1) : '—'),
            h('div', { class: 'muted', 'aria-hidden': 'true' }, reviews.length ? stars(Math.round(avg)) : 'No reviews yet')));
        status.textContent = `Status: ${statusLine(all)}`;

        const opts = [['all', 'All'], ['review', '📋 Reviews'], ['snack', '🥕 Snacks'], ['chew', '📄 Chewed']];
        chips.replaceChildren(...opts.map(([id, label]) => h('button', {
          class: 'btn line sm', type: 'button', 'aria-pressed': String(filter === id),
          style: filter === id ? { background: '#1f2130', color: '#fff' } : null,
          onclick: () => { filter = id; draw(); },
        }, label)));

        const rows = all.filter((x) => KINDS[x.kind] && (filter === 'all' || x.kind === filter))
          .sort((a, b) => (b.created || 0) - (a.created || 0));
        if (!rows.length) { list.replaceChildren(h('p', { class: 'muted' }, all.length ? 'Nothing in this part of the file.' : 'Gerald\'s file is empty. Log a snack, a chewed document or a review above.')); return; }
        list.replaceChildren(...rows.map((x) => {
          const k = KINDS[x.kind];
          let title, detail = null;
          if (x.kind === 'snack') title = `Ate ${Number(x.qty) || 1} × ${x.what}`;
          else if (x.kind === 'chew') { title = `Chewed "${x.what}"`; detail = `Importance: ${IMPORTANCE[Number(x.importance) || 0] || 'Trivial'}`; }
          else { title = `${stars(Math.min(5, Math.max(1, Number(x.rating) || 3)))} by ${x.reviewer || 'Anonymous manager'}`; detail = x.comment; }
          return h('div', { class: 'card', style: { borderLeft: `3px solid ${k.color}` } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('span', { class: 'pill', style: { color: k.color, borderColor: k.color } }, `${k.emoji} ${k.label}`),
                h('div', { style: { fontWeight: '700', marginTop: '6px', wordBreak: 'break-word' } }, title)),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete entry: ${title}`, onclick: () => {
                if (!confirm('Remove this entry from Gerald\'s file?')) return;
                log.remove(x.id); toast('Entry removed'); draw();
              } }, 'Delete')),
            detail ? h('p', { style: { margin: '6px 0 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '14px' } }, detail) : null,
            h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, new Date(x.created).toLocaleString()));
        }));
      }

      const quick = (items, fn) => h('div', { class: 'row', style: { marginTop: '8px' } },
        ...items.map((t) => h('button', { class: 'btn line sm', type: 'button', onclick: () => fn(t) }, t)));

      el.append(
        h('div', { class: 'card', style: { display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' } },
          h('div', { 'aria-hidden': 'true', style: { fontSize: '64px', lineHeight: '1' } }, '🐐'),
          h('div', { style: { minWidth: '0', flex: '1' } },
            h('div', { style: { fontSize: '20px', fontWeight: '800' } }, 'Gerald'),
            h('div', { class: 'muted' }, 'Employee #001 · Chief Lawn Officer · Reports to: nobody (refuses)'),
            h('div', { class: 'row', style: { marginTop: '6px' } },
              h('span', { class: 'pill' }, 'Full-time'), h('span', { class: 'pill' }, 'Hooves-on'), h('span', { class: 'pill demo' }, 'Only employee')),
            status)),
        stats,
        h('div', { class: 'grid', style: { marginTop: '16px', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' } },
          h('div', { class: 'card' },
            h('h3', {}, '🥕 Log a snack'),
            h('label', { for: 'hr-snack' }, 'What did he eat?'), snackWhat,
            h('label', { for: 'hr-snack-qty' }, 'How many?'), snackQty,
            h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: () => logSnack(snackWhat.value) }, 'Log snack')),
            quick(QUICK_SNACKS, logSnack)),
          h('div', { class: 'card' },
            h('h3', {}, '📄 Log a chewed document'),
            h('label', { for: 'hr-doc' }, 'Which document?'), docWhat,
            h('label', { for: 'hr-doc-imp' }, 'How important was it?'), docImp,
            h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: () => logDoc(docWhat.value) }, 'Log chewed document')),
            quick(QUICK_DOCS, logDoc)),
          h('div', { class: 'card' },
            h('h3', {}, '📋 Write a performance review'),
            h('label', { for: 'hr-rev-rating' }, 'Rating'), revRating,
            h('label', { for: 'hr-rev-by' }, 'Reviewer'), revBy,
            h('label', { for: 'hr-rev-text' }, 'Review'), revText,
            h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: logReview }, 'File review')))),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Gerald\'s HR file'),
        chips,
        list,
      );
      draw();
    },
  });
})();
