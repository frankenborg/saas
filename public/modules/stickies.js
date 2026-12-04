// Sticky Notes: a wall of coloured notes you can add, edit, drag, move with arrows and delete.
// Data lives in the "stickies" store (local only): { text, color, x, y, z }.
// x and y are fractions (0–1) of the free space on the wall, so the layout scales from phones to desktops.
// Emits "stickies:added" and "stickies:removed".
(() => {
  const COLORS = [
    { id: 'yellow', label: 'Yellow', bg: '#fde68a' },
    { id: 'pink', label: 'Pink', bg: '#fbcfe8' },
    { id: 'blue', label: 'Blue', bg: '#bae6fd' },
    { id: 'green', label: 'Green', bg: '#bbf7d0' },
    { id: 'orange', label: 'Orange', bg: '#fed7aa' },
    { id: 'purple', label: 'Purple', bg: '#ddd6fe' },
  ];
  const colorOf = (id) => COLORS.find((c) => c.id === id) || COLORS[0];
  const STEP = 0.04;
  const clamp01 = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0; };
  const tilt = (id) => { let x = 0; for (const ch of String(id)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return ((x % 7) - 3) * 0.6; };

  const css = document.createElement('style');
  css.textContent = `
    .sn-wall { --sn-w: 170px; --sn-h: 170px; position: relative; isolation: isolate; height: 560px; margin-top: 16px; border-radius: 14px; border: 1px solid #1e2029;
      background: #111218 radial-gradient(#262938 1px, transparent 1px) 0 0 / 22px 22px; overflow: hidden; }
    @media (max-width: 600px) { .sn-wall { --sn-w: 140px; --sn-h: 160px; height: 520px; } }
    .sn-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; padding: 20px; }
    .sn-note { position: absolute; width: var(--sn-w); height: var(--sn-h); display: flex; flex-direction: column; border-radius: 4px; color: #1a1a1a;
      box-shadow: 0 6px 14px rgba(0,0,0,.45); transform: rotate(var(--sn-r, 0deg)); transition: transform .12s, box-shadow .12s; }
    .sn-note.sn-drag { transform: rotate(0deg) scale(1.04); box-shadow: 0 14px 28px rgba(0,0,0,.6); transition: none; }
    .sn-top { display: flex; align-items: center; gap: 2px; padding: 3px 3px 0; }
    .sn-grip { flex: 1; min-width: 0; height: 28px; cursor: grab; touch-action: none; background: rgba(0,0,0,.07); border: 0; border-radius: 4px; color: #333; font-size: 16px; }
    .sn-drag .sn-grip { cursor: grabbing; }
    .sn-ic { flex: 0 0 auto; width: 28px; height: 28px; padding: 0; border: 0; background: transparent; border-radius: 4px; cursor: pointer; color: #222; font-size: 14px; }
    .sn-ic:hover, .sn-grip:hover { background: rgba(0,0,0,.12); }
    .sn-ic:focus-visible, .sn-grip:focus-visible { outline: 2px solid #111; outline-offset: 1px; }
    .sn-note .sn-text { flex: 1; width: 100%; min-height: 0; background: transparent; border: 0; border-radius: 0; color: #1a1a1a; resize: none; padding: 4px 8px; font: 600 14px/1.35 system-ui, sans-serif; overflow-wrap: anywhere; }
    .sn-note .sn-text:focus { outline: none; background: rgba(255,255,255,.25); }
    .sn-note .sn-text::placeholder { color: #555; }
    .sn-moves { display: none; justify-content: center; gap: 2px; padding: 0 3px 3px; }
    .sn-note:focus-within .sn-moves { display: flex; }
    @media (hover: none) { .sn-moves { display: flex; } }
    .sn-swatch { width: 34px; height: 34px; border-radius: 8px; border: 2px solid transparent; cursor: pointer; padding: 0; }
    .sn-swatch[aria-pressed="true"] { border-color: #fff; box-shadow: 0 0 0 2px #FFB06D; }
    @media (prefers-reduced-motion: reduce) { .sn-note { transition: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'stickies', name: 'Sticky Notes', icon: '🟨', order: 12,
    render(el, { h, store, toast, emit }) {
      const notes = store('stickies');
      let color = COLORS[0].id;

      const input = h('input', { id: 'sn-new', maxlength: 500, placeholder: 'e.g. Call the coffee machine back', autocomplete: 'off' });
      const swatches = h('div', { class: 'row', role: 'group', 'aria-label': 'Note colour' });
      const live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
      const wall = h('div', { class: 'sn-wall', role: 'region', 'aria-label': 'Sticky note wall' });

      function drawSwatches() {
        swatches.replaceChildren(...COLORS.map((c) => h('button', {
          class: 'sn-swatch', type: 'button', 'aria-label': c.label, title: c.label, 'aria-pressed': String(color === c.id),
          style: { background: c.bg }, onclick: () => { color = c.id; drawSwatches(); },
        })));
      }

      const maxZ = () => notes.all().reduce((m, n) => Math.max(m, Number(n.z) || 0), 0);
      function place(node, x, y) {
        node.style.left = `calc((100% - var(--sn-w)) * ${clamp01(x)})`;
        node.style.top = `calc((100% - var(--sn-h)) * ${clamp01(y)})`;
      }
      function front(id, node) {
        const cur = notes.get(id);
        const top = maxZ();
        if (cur && (Number(cur.z) || 0) >= top && top > 0) return;
        const z = top + 1;
        notes.update(id, { z });
        node.style.zIndex = String(z);
      }
      const label = (n) => { const t = String(n.text || '').trim(); return t ? `"${t.slice(0, 30)}${t.length > 30 ? '…' : ''}"` : 'empty note'; };

      function move(id, dx, dy, node) {
        const cur = notes.get(id);
        if (!cur) return;
        const x = clamp01((Number(cur.x) || 0) + dx), y = clamp01((Number(cur.y) || 0) + dy);
        notes.update(id, { x, y });
        place(node, x, y);
        live.textContent = `Note moved to ${Math.round(x * 100)}% across, ${Math.round(y * 100)}% down`;
      }

      function noteEl(n) {
        const c = colorOf(n.color);
        const node = h('div', { class: 'sn-note', 'data-id': n.id, style: { background: c.bg, zIndex: String(Number(n.z) || 0) } });
        node.style.setProperty('--sn-r', `${tilt(n.id)}deg`);
        place(node, n.x, n.y);

        const text = h('textarea', { class: 'sn-text', maxlength: 500, 'aria-label': 'Note text', placeholder: 'Write here…' });
        text.value = n.text || '';
        let t = null;
        const saveText = () => { clearTimeout(t); const cur = notes.get(n.id); if (cur && cur.text !== text.value) notes.update(n.id, { text: text.value.slice(0, 500) }); };
        text.addEventListener('input', () => { clearTimeout(t); t = setTimeout(saveText, 400); });
        text.addEventListener('blur', saveText);
        text.addEventListener('focus', () => front(n.id, node));

        const grip = h('button', { class: 'sn-grip', type: 'button', title: 'Drag to move (or use arrow keys)', 'aria-label': `Move ${label(n)}. Use arrow keys.` }, '⠿');
        grip.addEventListener('keydown', (e) => {
          const s = e.shiftKey ? STEP * 2.5 : STEP;
          const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
          if (!d) return;
          e.preventDefault(); front(n.id, node); move(n.id, d[0], d[1], node);
        });

        let drag = null;
        grip.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const wr = wall.getBoundingClientRect(), nr = node.getBoundingClientRect();
          drag = { id: e.pointerId, wr, ox: e.clientX - nr.left, oy: e.clientY - nr.top, moved: false, x: 0, y: 0 };
          try { grip.setPointerCapture(e.pointerId); } catch { /* old browser */ }
          front(n.id, node);
          node.classList.add('sn-drag');
          grip.focus();
        });
        grip.addEventListener('pointermove', (e) => {
          if (!drag || e.pointerId !== drag.id) return;
          const aw = Math.max(1, drag.wr.width - node.offsetWidth), ah = Math.max(1, drag.wr.height - node.offsetHeight);
          drag.x = clamp01((e.clientX - drag.ox - drag.wr.left) / aw);
          drag.y = clamp01((e.clientY - drag.oy - drag.wr.top) / ah);
          drag.moved = true;
          place(node, drag.x, drag.y);
        });
        const end = (e) => {
          if (!drag || e.pointerId !== drag.id) return;
          if (drag.moved) notes.update(n.id, { x: drag.x, y: drag.y });
          drag = null;
          node.classList.remove('sn-drag');
        };
        grip.addEventListener('pointerup', end);
        grip.addEventListener('pointercancel', end);

        const colorBtn = h('button', { class: 'sn-ic', type: 'button', title: 'Change colour', 'aria-label': `Change colour (now ${c.label})`, onclick: () => {
          const cur = notes.get(n.id); if (!cur) return;
          const next = COLORS[(COLORS.indexOf(colorOf(cur.color)) + 1) % COLORS.length];
          notes.update(n.id, { color: next.id });
          node.style.background = next.bg;
          colorBtn.setAttribute('aria-label', `Change colour (now ${next.label})`);
        } }, '🎨');
        const delBtn = h('button', { class: 'sn-ic', type: 'button', title: 'Delete note', 'aria-label': `Delete ${label(n)}`, onclick: () => {
          clearTimeout(t);
          notes.remove(n.id); emit('stickies:removed', { id: n.id });
          toast('Note peeled off the wall'); draw();
        } }, '✕');

        const arrow = (sym, name, dx, dy) => h('button', { class: 'sn-ic', type: 'button', 'aria-label': `Move note ${name}`, onclick: () => { front(n.id, node); move(n.id, dx, dy, node); } }, sym);

        node.append(
          h('div', { class: 'sn-top' }, grip, colorBtn, delBtn),
          text,
          h('div', { class: 'sn-moves' }, arrow('←', 'left', -STEP, 0), arrow('↑', 'up', 0, -STEP), arrow('↓', 'down', 0, STEP), arrow('→', 'right', STEP, 0)));
        return node;
      }

      function draw() {
        const all = notes.all().slice().sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0));
        if (!all.length) { wall.replaceChildren(h('div', { class: 'sn-empty muted' }, 'The wall is empty. Add your first sticky note above.')); return; }
        wall.replaceChildren(...all.map(noteEl));
      }

      function add() {
        const text = input.value.trim().slice(0, 500);
        const rec = notes.add({ text, color, x: Math.round(Math.random() * 80) / 100, y: Math.round(Math.random() * 80) / 100, z: maxZ() + 1 });
        emit('stickies:added', rec);
        input.value = '';
        toast('📌 Note stuck to the wall');
        draw();
      }
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });

      function tidy() {
        const all = notes.all().slice().sort((a, b) => (a.created || 0) - (b.created || 0));
        if (!all.length) { toast('Nothing to tidy. Very minimalist.'); return; }
        const probe = wall.querySelector('.sn-note');
        const nw = probe ? probe.offsetWidth : 170, nh = probe ? probe.offsetHeight : 170;
        const W = wall.clientWidth, H = wall.clientHeight, gap = 12;
        const cols = Math.max(1, Math.floor((W - gap) / (nw + gap)));
        const rows = Math.max(1, Math.floor((H - gap) / (nh + gap)));
        all.forEach((n, i) => {
          const layer = Math.floor(i / (cols * rows)), k = i % (cols * rows);
          const px = gap + (k % cols) * (nw + gap) + layer * 14, py = gap + Math.floor(k / cols) * (nh + gap) + layer * 14;
          notes.update(n.id, { x: clamp01(px / Math.max(1, W - nw)), y: clamp01(py / Math.max(1, H - nh)), z: i + 1 });
        });
        toast('🧹 Wall tidied'); draw();
      }

      const clearBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        const all = notes.all();
        if (!all.length) return;
        if (!confirm(`Remove all ${all.length} sticky note${all.length === 1 ? '' : 's'}?`)) return;
        all.forEach((n) => notes.remove(n.id)); toast('Wall wiped clean'); draw();
      } }, 'Clear wall');

      el.append(
        h('p', { class: 'muted' }, 'A wall of sticky notes. Drag a note by its ⠿ grip, or focus the grip and use the arrow keys (phones get ← ↑ ↓ → buttons). Tap the text to edit it. Stored only in this browser.'),
        h('div', { class: 'card' },
          h('label', { for: 'sn-new', style: { marginTop: '0' } }, 'New note'), input,
          h('label', {}, 'Colour'), swatches,
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: add }, 'Add note'),
            h('button', { class: 'btn line sm', type: 'button', onclick: tidy }, 'Tidy up'),
            clearBtn)),
        live,
        wall,
      );
      drawSwatches(); draw();
    },
  });
})();
