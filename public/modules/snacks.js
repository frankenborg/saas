// Snacks: an inventory of the office kitchen's snacks, a log of who ate what (fictional colleagues only)
// and a "snack runway": how many days the stock lasts at the pace of the last 7 days.
// Data (local only): "snacks" store { name, emoji, qty, demo } and "snackeats" store
// { snackId, snackName, emoji, eater, qty, at, demo }. Emits "snacks:eaten" and "snacks:restocked".
// Adds a Dashboard widget with the overall runway.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const WINDOW = 7;
  const EATERS = ['Barnaby Crumbsworth', 'Penelope Nibbles', 'Dexter Munchkin', 'Gladys Snackwell', 'Ozzy Chompers', 'Fiona Crunchley',
    'Mortimer Biscotti', 'Wendy Wafflestack', 'Gerald the goat', 'The CEO (a cat)', 'The new intern', 'A mysterious midnight snacker'];
  const PRESETS = [['Chocolate bars', '🍫'], ['Crisps', '🥔'], ['Apples', '🍎'], ['Biscuits', '🍪'], ['Granola bars', '🥣'], ['Bananas', '🍌'],
    ['Gummy bears', '🐻'], ['Pretzels', '🥨'], ['Mixed nuts', '🥜'], ['Donuts', '🍩'], ['Rice cakes', '🍘'], ['Popcorn', '🍿']];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const emojiFor = (name) => {
    const n = String(name || '').toLowerCase();
    const p = PRESETS.find(([label]) => n.includes(label.toLowerCase().replace(/s$/, '')) || label.toLowerCase().includes(n));
    return n && p ? p[1] : '🍬';
  };
  const whenOf = (e) => Number(e.at) || Number(e.created) || 0;
  const intQ = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

  // Units eaten per day, over the last WINDOW days (or since the first logged snack, if more recent).
  function rate(eats, snackId) {
    const now = Date.now();
    if (!eats.length) return 0;
    const first = Math.min(...eats.map(whenOf));
    const span = Math.min(WINDOW, Math.max(1, (now - first) / DAY));
    const recent = eats.filter((e) => now - whenOf(e) <= WINDOW * DAY && (!snackId || e.snackId === snackId));
    return recent.reduce((s, e) => s + (Number(e.qty) || 1), 0) / span;
  }
  function runway(stock, r) {
    if (stock <= 0) return { days: 0, text: '0 days', label: 'Famine. The kitchen is empty.', color: '#FF7369' };
    if (r <= 0) return { days: Infinity, text: '∞ days', label: 'Nobody has eaten anything lately. Suspicious.', color: '#5fd38d' };
    const d = stock / r;
    const text = d < 10 ? `${d.toFixed(1)} days` : `${Math.round(d)} days`;
    if (d < 2) return { days: d, text, label: 'Critical! Restock before the hunger riots.', color: '#FF7369' };
    if (d < 5) return { days: d, text, label: 'Getting thin. Someone add it to the shopping list.', color: '#FFB06D' };
    return { days: d, text, label: 'Comfortably snacked. Morale is stable.', color: '#5fd38d' };
  }
  const totals = () => {
    const snacks = Factory.store('snacks').all();
    const eats = Factory.store('snackeats').all();
    const stock = snacks.reduce((s, x) => s + Math.max(0, Number(x.qty) || 0), 0);
    return { snacks, eats, stock, r: rate(eats) };
  };

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const { snacks, stock, r } = totals();
    if (!snacks.length) return;
    const rw = runway(stock, r);
    el.append(h('div', { class: 'card', style: { marginTop: '12px', borderColor: rw.color } },
      h('h3', {}, '🍫 Snack runway'),
      h('div', { class: 'big', style: { color: rw.color } }, rw.text),
      h('div', { class: 'muted', style: { fontSize: '13px' } }, `${stock} snack${stock === 1 ? '' : 's'} in stock · ${rw.label}`),
      h('div', { class: 'row', style: { marginTop: '8px' } },
        h('button', { class: 'btn line sm', type: 'button', onclick: () => go('snacks') }, 'Open kitchen'))));
  });

  Factory.register({
    id: 'snacks', name: 'Snacks', icon: '🍫', order: 64,
    render(el, { h, store, toast, emit }) {
      const snacks = store('snacks');
      const eats = store('snackeats');

      // --- Stock form
      const name = h('input', { id: 'sn-name', maxlength: 60, placeholder: 'e.g. Chocolate bars' });
      const qty = h('input', { id: 'sn-qty', type: 'number', min: 1, max: 9999, step: 1, inputmode: 'numeric', value: 12 });
      function stock(n, amount) {
        const label = clip(n, 60);
        if (!label) { toast('Which snack?'); name.focus(); return; }
        const q = intQ(amount, 1, 9999, 1);
        const existing = snacks.all().find((s) => String(s.name || '').toLowerCase() === label.toLowerCase());
        if (existing) snacks.update(existing.id, { qty: Math.min(99999, (Number(existing.qty) || 0) + q) });
        else snacks.add({ name: label, emoji: emojiFor(label), qty: q });
        emit('snacks:restocked', { name: label, qty: q });
        toast(`${emojiFor(label)} Stocked ${q} × ${label}`);
        name.value = '';
        draw();
      }
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') stock(name.value, qty.value); });

      // --- Eat form
      const eater = h('select', { id: 'sn-eater' }, ...EATERS.map((n) => h('option', { value: n }, n)));
      const snackSel = h('select', { id: 'sn-snack' });
      const eatQty = h('input', { id: 'sn-eat-qty', type: 'number', min: 1, max: 99, step: 1, inputmode: 'numeric', value: 1 });
      const eatBox = h('div');

      function eat(snackId, who, amount) {
        const s = snacks.get(snackId);
        if (!s) { toast('That snack is gone. Pick another.'); draw(); return; }
        const left = Number(s.qty) || 0;
        if (left <= 0) { toast(`No ${s.name} left. Only crumbs remain.`); return; }
        const q = Math.min(left, intQ(amount, 1, 99, 1));
        snacks.update(s.id, { qty: left - q });
        const rec = eats.add({ snackId: s.id, snackName: s.name, emoji: s.emoji || '🍬', eater: EATERS.includes(who) ? who : pick(EATERS), qty: q, at: Date.now() });
        emit('snacks:eaten', rec);
        toast(`${rec.emoji} ${rec.eater} ate ${q} × ${s.name}${q < intQ(amount, 1, 99, 1) ? ' (that was the last of it)' : ''}`);
        draw();
      }

      function demo() {
        const now = Date.now();
        const made = PRESETS.slice(0, 8).map(([n, e]) => snacks.add({ name: n, emoji: e, qty: 15 + Math.floor(Math.random() * 30), demo: true }));
        for (let i = 0; i < 30; i++) {
          const s = pick(made);
          eats.add({ snackId: s.id, snackName: s.name, emoji: s.emoji, eater: pick(EATERS), qty: 1 + Math.floor(Math.random() * 3), at: now - Math.floor(Math.random() * 6.5 * DAY), demo: true });
        }
        toast('🛒 Demo snacks delivered (and partly eaten)');
        draw();
      }

      const runwayCard = h('div', { class: 'card', 'aria-live': 'polite' });
      const statGrid = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const inv = h('div', { class: 'list' });
      const board = h('div', { class: 'list' });
      const log = h('div', { class: 'list' });

      function draw() {
        const all = snacks.all().slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
        const allEats = eats.all();
        const total = all.reduce((s, x) => s + Math.max(0, Number(x.qty) || 0), 0);
        const r = rate(allEats);
        const rw = runway(total, r);

        runwayCard.style.borderColor = rw.color;
        runwayCard.replaceChildren(
          h('h3', {}, '🛫 Snack runway'),
          h('div', { class: 'big', style: { color: rw.color } }, all.length ? rw.text : '—'),
          h('p', { style: { margin: '4px 0 0', fontStyle: 'italic', color: rw.color } }, all.length ? rw.label : 'No snacks stocked yet. The kitchen echoes.'),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, `Based on ${r.toFixed(1)} snacks eaten per day over the last ${WINDOW} days.`));

        const week = allEats.filter((e) => Date.now() - whenOf(e) <= WINDOW * DAY);
        statGrid.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '📦 In stock'), h('div', { class: 'big' }, String(total))),
          h('div', { class: 'card' }, h('h3', {}, '🍽️ Eaten this week'), h('div', { class: 'big' }, String(week.reduce((s, e) => s + (Number(e.qty) || 1), 0)))),
          h('div', { class: 'card' }, h('h3', {}, '🗂️ Kinds of snack'), h('div', { class: 'big' }, String(all.length))));

        // Eat form
        const avail = all.filter((s) => (Number(s.qty) || 0) > 0);
        if (!avail.length) {
          eatBox.replaceChildren(h('p', { class: 'muted', style: { margin: '0' } }, 'Nothing to eat. Stock some snacks first.'));
        } else {
          const keep = snackSel.value;
          snackSel.replaceChildren(...avail.map((s) => h('option', { value: s.id }, `${s.emoji || '🍬'} ${s.name} (${s.qty} left)`)));
          if (avail.some((s) => s.id === keep)) snackSel.value = keep;
          eatBox.replaceChildren(
            h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' } },
              h('div', {}, h('label', { for: 'sn-eater' }, 'Who (made-up colleague)'), eater),
              h('div', {}, h('label', { for: 'sn-snack' }, 'Ate what'), snackSel),
              h('div', {}, h('label', { for: 'sn-eat-qty' }, 'How many'), eatQty)),
            h('div', { class: 'row', style: { marginTop: '12px' } },
              h('button', { class: 'btn', type: 'button', onclick: () => eat(snackSel.value, eater.value, eatQty.value) }, '😋 Log snack'),
              h('button', { class: 'btn line sm', type: 'button', onclick: () => eat(pick(avail).id, pick(EATERS), 1 + Math.floor(Math.random() * 2)) }, '🎲 Random snack attack')));
        }

        // Inventory
        if (!all.length) {
          inv.replaceChildren(h('div', { class: 'card' },
            h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'The shelves are bare.'),
            h('button', { class: 'btn sm', type: 'button', onclick: demo }, '🛒 Add demo snacks')));
        } else {
          inv.replaceChildren(...all.map((s) => {
            const left = Math.max(0, Number(s.qty) || 0);
            const sr = runway(left, rate(allEats, s.id));
            return h('div', { class: 'card', style: { borderLeft: `3px solid ${sr.color}` } },
              h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
                h('div', { style: { minWidth: '0', flex: '1' } },
                  h('b', { style: { wordBreak: 'break-word' } }, `${s.emoji || '🍬'} ${s.name || 'Mystery snack'}`),
                  h('div', { class: 'muted', style: { fontSize: '13px' } }, `${left} left · runway ${sr.text}`)),
                h('span', { class: 'pill', style: { color: sr.color, borderColor: sr.color } }, left === 0 ? 'Empty' : sr.days < 2 ? 'Low' : 'OK')),
              h('div', { class: 'row', style: { marginTop: '10px' } },
                h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Restock 1 ${s.name}`, onclick: () => { snacks.update(s.id, { qty: left + 1 }); draw(); } }, '+1'),
                h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Restock 10 ${s.name}`, onclick: () => { snacks.update(s.id, { qty: left + 10 }); emit('snacks:restocked', { name: s.name, qty: 10 }); toast(`${s.emoji || '🍬'} +10 ${s.name}`); draw(); } }, '+10'),
                h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Remove ${s.name} from the inventory`, onclick: () => {
                  if (!confirm(`Remove ${s.name || 'this snack'} from the inventory?`)) return;
                  snacks.remove(s.id); toast('Snack removed'); draw();
                } }, 'Remove')));
          }));
        }

        // Leaderboard (this week)
        const by = new Map();
        for (const e of week) by.set(e.eater, (by.get(e.eater) || 0) + (Number(e.qty) || 1));
        const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
        board.replaceChildren(...(top.length ? top.map(([who, n], i) => h('div', { class: 'card', style: { padding: '12px' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${who || 'Someone'}`),
            h('span', { style: { fontWeight: '800', fontVariantNumeric: 'tabular-nums' } }, `${n} snack${n === 1 ? '' : 's'}`))))
          : [h('p', { class: 'muted' }, 'Nobody has eaten anything this week. Allegedly.')]));

        // Recent log
        const recent = allEats.slice().sort((a, b) => whenOf(b) - whenOf(a)).slice(0, 30);
        log.replaceChildren(...(recent.length ? recent.map((e) => h('div', { class: 'card', style: { padding: '12px' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1', wordBreak: 'break-word' } },
              h('b', {}, e.eater || 'Someone'), ` ate ${Number(e.qty) || 1} × ${e.emoji || '🍬'} ${e.snackName || 'a snack'}`),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Undo: ${e.eater || 'someone'} ate ${e.snackName || 'a snack'}`, onclick: () => {
              const s = snacks.get(e.snackId);
              if (s) snacks.update(s.id, { qty: (Number(s.qty) || 0) + (Number(e.qty) || 1) });
              eats.remove(e.id);
              toast(s ? 'Undone. The snack is back on the shelf.' : 'Entry removed');
              draw();
            } }, 'Undo')),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, new Date(whenOf(e)).toLocaleString())))
          : [h('p', { class: 'muted' }, 'No snacks eaten yet.')]));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Track the office kitchen\'s snacks, who eats what, and how long the stash will last.'),
          h('span', { class: 'pill demo' }, 'Fictional colleagues')),
        runwayCard,
        statGrid,
        h('div', { class: 'grid', style: { marginTop: '16px', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' } },
          h('div', { class: 'card' },
            h('h3', {}, '🛒 Stock the kitchen'),
            h('label', { for: 'sn-name' }, 'Snack'), name,
            h('label', { for: 'sn-qty' }, 'How many'), qty,
            h('div', { class: 'row', style: { marginTop: '10px' } },
              h('button', { class: 'btn', type: 'button', onclick: () => stock(name.value, qty.value) }, 'Add to stock')),
            h('div', { class: 'row', style: { marginTop: '8px' } },
              ...PRESETS.map(([n, e]) => h('button', { class: 'btn line sm', type: 'button', onclick: () => stock(n, qty.value) }, `${e} ${n}`)))),
          h('div', { class: 'card' },
            h('h3', {}, '😋 Who ate what'),
            eatBox)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Inventory'),
        inv,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, `Top snackers (last ${WINDOW} days)`),
        board,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Snack log'),
        log,
      );
      draw();
    },
  });
})();
