// Feelings Board: a Kanban board whose columns are emotions (Denial → Anger → Bargaining → Shipped).
// Cards can be dragged between columns, or moved with ← / → buttons (phones, keyboards).
// Data lives in the "feelings" store (local only): { title, column, pos }.
(() => {
  const COLS = [
    { id: 'denial', label: 'Denial', emoji: '🙈', color: '#7dd3fc', hint: 'This is fine. It is not a real problem.' },
    { id: 'anger', label: 'Anger', emoji: '😤', color: '#FF7369', hint: 'Who wrote this?! (It was you.)' },
    { id: 'bargaining', label: 'Bargaining', emoji: '🙏', color: '#FFB06D', hint: 'What if we just cut scope a little…' },
    { id: 'shipped', label: 'Shipped', emoji: '🚀', color: '#5fd38d', hint: 'Acceptance, but make it a release.' },
  ];
  const IDS = COLS.map((c) => c.id);
  const DEMO = [
    ['The deadline is next week', 'denial'], ['Legacy code nobody understands', 'denial'],
    ['Client wants "just one small change"', 'anger'], ['Tests pass locally only', 'anger'],
    ['Maybe we skip dark mode for v1', 'bargaining'], ['Login page', 'shipped'],
  ];
  const SHIP_LINES = ['Shipped! Feelings successfully processed. 🚀', 'It is live. No take-backs. 🚀', 'Shipped. Now in someone else\'s denial column. 🚀'];

  const css = document.createElement('style');
  css.textContent = `
    .kb-board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 16px; align-items: start; }
    @media (max-width: 1000px) { .kb-board { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 560px) { .kb-board { grid-template-columns: 1fr; } }
    .kb-col { background: #111218; border: 1px solid #1e2029; border-top: 3px solid var(--kb-c); border-radius: 14px; padding: 12px; min-height: 140px; transition: background .15s, border-color .15s; }
    .kb-col.kb-over { background: #1a1c24; border-color: var(--kb-c); }
    .kb-col h2 { font-size: 15px; margin: 0; display: flex; justify-content: space-between; gap: 8px; }
    .kb-hint { font-size: 12px; margin: 2px 0 10px; }
    .kb-cards { display: grid; gap: 8px; }
    .kb-card { background: #14161d; border: 1px solid #2b2e3a; border-radius: 12px; padding: 10px; cursor: grab; }
    .kb-card:active { cursor: grabbing; }
    .kb-card.kb-drag { opacity: .4; }
    .kb-title { font-weight: 700; word-break: break-word; }
    .kb-acts { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
    .kb-acts .btn { height: 32px; min-width: 40px; padding: 0 10px; }
    .kb-acts .btn[disabled] { opacity: .35; cursor: default; }
    .kb-empty { font-size: 13px; text-align: center; padding: 14px 4px; border: 1px dashed #2b2e3a; border-radius: 10px; }
    @media (prefers-reduced-motion: reduce) { .kb-col { transition: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'feelings', name: 'Feelings Board', icon: '🗂️', order: 35,
    render(el, { h, store, toast, emit }) {
      const cards = store('feelings');
      const input = h('input', { id: 'kb-new', maxlength: 140, placeholder: 'e.g. The database migration', autocomplete: 'off' });
      const colSel = h('select', { id: 'kb-col' }, ...COLS.map((c) => h('option', { value: c.id }, `${c.emoji} ${c.label}`)));
      const board = h('div', { class: 'kb-board' });
      const live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
      let dragId = null;
      let focusAfter = null;

      const colOf = (c) => (IDS.includes(c.column) ? c.column : 'denial');

      function addCard() {
        const title = input.value.trim().replace(/\s+/g, ' ').slice(0, 140);
        if (!title) { toast('What are you feeling about?'); input.focus(); return; }
        const column = IDS.includes(colSel.value) ? colSel.value : 'denial';
        const rec = cards.add({ title, column, pos: Date.now() });
        emit('feelings:added', rec);
        input.value = '';
        toast(`Added to ${COLS.find((c) => c.id === column).label}`);
        draw();
      }

      function move(id, column, viaButton) {
        const card = cards.get(id);
        if (!card || !IDS.includes(column) || colOf(card) === column) return;
        cards.update(id, { column, pos: Date.now() });
        const col = COLS.find((c) => c.id === column);
        emit('feelings:moved', { card: cards.get(id), from: colOf(card), to: column });
        if (column === 'shipped') toast(SHIP_LINES[Math.floor(Math.random() * SHIP_LINES.length)]);
        live.textContent = `"${card.title}" moved to ${col.label}`;
        if (viaButton) focusAfter = id;
        draw();
      }

      function cardEl(c) {
        const i = IDS.indexOf(colOf(c));
        const prev = COLS[i - 1], next = COLS[i + 1];
        const node = h('div', { class: 'kb-card', draggable: 'true', 'data-id': c.id },
          h('div', { class: 'kb-title' }, c.title || 'Untitled feeling'),
          h('div', { class: 'kb-acts' },
            h('button', { class: 'btn line sm', type: 'button', disabled: !prev, 'aria-label': prev ? `Move "${c.title}" back to ${prev.label}` : 'Already in the first column', 'data-dir': 'prev', onclick: () => prev && move(c.id, prev.id, true) }, '←'),
            h('button', { class: 'btn line sm', type: 'button', disabled: !next, 'aria-label': next ? `Move "${c.title}" to ${next.label}` : 'Already shipped', 'data-dir': 'next', onclick: () => next && move(c.id, next.id, true) }, '→'),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete "${c.title}"`, style: { marginLeft: 'auto' }, onclick: () => {
              if (!confirm('Delete this card?')) return;
              cards.remove(c.id); toast('Feeling released'); draw();
            } }, 'Delete')));
        node.addEventListener('dragstart', (e) => {
          dragId = c.id;
          try { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; } catch { /* old browser */ }
          node.classList.add('kb-drag');
        });
        node.addEventListener('dragend', () => { dragId = null; node.classList.remove('kb-drag'); board.querySelectorAll('.kb-over').forEach((x) => x.classList.remove('kb-over')); });
        return node;
      }

      function draw() {
        const all = cards.all();
        board.replaceChildren(...COLS.map((col) => {
          const mine = all.filter((c) => colOf(c) === col.id).sort((a, b) => (a.pos || a.created || 0) - (b.pos || b.created || 0));
          const section = h('section', { class: 'kb-col', style: { '--kb-c': col.color }, 'aria-label': `${col.label} column, ${mine.length} card${mine.length === 1 ? '' : 's'}` },
            h('h2', {}, h('span', {}, `${col.emoji} ${col.label}`), h('span', { class: 'pill', style: { color: col.color, borderColor: col.color } }, String(mine.length))),
            h('p', { class: 'muted kb-hint' }, col.hint),
            h('div', { class: 'kb-cards' }, ...(mine.length ? mine.map(cardEl) : [h('div', { class: 'muted kb-empty' }, 'Drop a card here')])));
          section.style.setProperty('--kb-c', col.color);
          section.addEventListener('dragover', (e) => { if (dragId) { e.preventDefault(); section.classList.add('kb-over'); } });
          section.addEventListener('dragleave', (e) => { if (!section.contains(e.relatedTarget)) section.classList.remove('kb-over'); });
          section.addEventListener('drop', (e) => {
            e.preventDefault(); section.classList.remove('kb-over');
            let id = dragId;
            try { id = e.dataTransfer.getData('text/plain') || id; } catch { /* ignore */ }
            dragId = null;
            if (id) move(id, col.id, false);
          });
          return section;
        }));
        if (focusAfter) {
          const node = board.querySelector(`.kb-card[data-id="${CSS.escape(focusAfter)}"]`);
          if (node) { const b = node.querySelector('[data-dir="next"]:not([disabled])') || node.querySelector('[data-dir="prev"]:not([disabled])'); if (b) b.focus(); }
          focusAfter = null;
        }
      }

      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') addCard(); });

      const demoBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        DEMO.forEach(([title, column], i) => cards.add({ title, column, pos: Date.now() + i, demo: true }));
        toast('Demo feelings added'); draw();
      } }, 'Add demo cards');
      const clearShipped = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        const done = cards.all().filter((c) => colOf(c) === 'shipped');
        if (!done.length) { toast('Nothing shipped yet. Keep bargaining.'); return; }
        if (!confirm(`Archive ${done.length} shipped card${done.length === 1 ? '' : 's'}? They will be deleted.`)) return;
        done.forEach((c) => cards.remove(c.id)); toast('Shipped cards cleared'); draw();
      } }, 'Clear shipped');

      el.append(
        h('p', { class: 'muted' }, 'Every task goes through the five stages of grief, minus the boring one. Drag cards between columns, or use the ← → buttons.'),
        h('div', { class: 'card' },
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' } },
            h('div', { style: { gridColumn: 'span 2', minWidth: '0' } }, h('label', { for: 'kb-new' }, 'What are you feeling about?'), input),
            h('div', {}, h('label', { for: 'kb-col' }, 'Current emotion'), colSel)),
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: addCard }, 'Add card'), demoBtn, clearShipped)),
        live,
        board,
      );
      draw();
    },
  });
})();
