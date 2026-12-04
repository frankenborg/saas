// Lunch Roulette: spin a wheel to pick a random lunch place from your own list, plus random made-up colleagues to join.
// Data (local only): "lunchplaces" store { name } and "lunchspins" store { place, colleagues: [names] }.
// Emits "lunch:picked" with the saved spin record.
(() => {
  const SEED_KEY = 'saasfactory-meta.lunchSeeded'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const DEMO = ['Taco Truck of Destiny', 'The Sad Desk Salad', 'Pho Real', 'Burger Synergy', 'Sushi Pivot', 'Leftovers from the fridge (risky)'];
  const FIRST = ['Brenda', 'Kevin', 'Priya', 'Dmitri', 'Gwendolyn', 'Chad', 'Oluwaseun', 'Marguerite', 'Tobias', 'Yuki', 'Barnaby', 'Fatima', 'Rufus', 'Ingrid', 'Desmond', 'Lola', 'Horace', 'Esperanza', 'Clive', 'Svetlana'];
  const LAST = ['from Accounting', 'from Legal', 'the Intern', 'from IT (says "have you tried rebooting")', 'from Marketing', 'who microwaves fish', 'from Compliance', 'the New Hire', 'from the 3rd floor', 'who always says "quick question"', 'from Sales (talks numbers)', 'the Spreadsheet Whisperer', 'from Facilities', 'who brings their own hot sauce', 'from DevOps', 'the Meeting Enthusiast'];
  const COLORS = ['#FF7369', '#FFB06D', '#facc15', '#5fd38d', '#7dd3fc', '#c084fc', '#f472b6', '#a3a3ff'];
  const LINES = ['The wheel has spoken. No appeals.', 'A fine choice, according to the algorithm (a random number).', 'Destiny is hungry.', 'Bon appétit. Expense it as "team building".'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function crew(n) {
    const out = new Set(); let tries = 0;
    while (out.size < n && tries < 200) { out.add(`${pick(FIRST)} ${pick(LAST)}`); tries++; }
    return [...out];
  }

  const css = document.createElement('style');
  css.textContent = `
    .lr-wrap { position: relative; width: min(320px, 100%); margin: 0 auto; aspect-ratio: 1; }
    .lr-wheel { width: 100%; height: 100%; display: block; border-radius: 50%; transition: transform 4s cubic-bezier(.17,.67,.12,1); }
    .lr-pointer { position: absolute; top: -6px; left: 50%; transform: translateX(-50%); width: 0; height: 0; border-left: 14px solid transparent; border-right: 14px solid transparent; border-top: 26px solid #fff; filter: drop-shadow(0 2px 3px rgba(0,0,0,.6)); z-index: 2; }
    .lr-hub { position: absolute; top: 50%; left: 50%; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; background: #14161d; border: 3px solid #fff; display: flex; align-items: center; justify-content: center; font-size: 20px; }
    .lr-place { display: flex; justify-content: space-between; gap: 8px; align-items: center; padding: 6px 0; border-bottom: 1px solid #1e2029; }
    .lr-place span { min-width: 0; word-break: break-word; }
    @media (prefers-reduced-motion: reduce) { .lr-wheel { transition: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'lunch', name: 'Lunch Roulette', icon: '🍽️', order: 64,
    render(el, { h, store, toast, emit }) {
      const places = store('lunchplaces');
      const spins = store('lunchspins');
      let seeded = null;
      try { seeded = localStorage.getItem(SEED_KEY); } catch { /* blocked */ }
      if (!seeded && !places.all().length) DEMO.forEach((name) => places.add({ name, demo: true }));
      try { localStorage.setItem(SEED_KEY, '1'); } catch { /* full */ }

      let rotation = 0;
      let spinning = false;
      let wheelList = [];

      const canvas = h('canvas', { class: 'lr-wheel', width: 640, height: 640, role: 'img', 'aria-label': 'Lunch wheel' });
      const wrap = h('div', { class: 'lr-wrap' }, h('div', { class: 'lr-pointer', 'aria-hidden': 'true' }), canvas, h('div', { class: 'lr-hub', 'aria-hidden': 'true' }, '🍴'));
      const countSel = h('select', { id: 'lr-count' }, ...[0, 1, 2, 3, 4, 5].map((n) => h('option', { value: String(n) }, n === 0 ? 'Nobody (solo lunch)' : `${n} colleague${n === 1 ? '' : 's'}`)));
      countSel.value = '3';
      const spinBtn = h('button', { class: 'btn', type: 'button', onclick: spin }, '🎡 Spin');
      const result = h('div', { 'aria-live': 'polite' });
      const newPlace = h('input', { id: 'lr-new', maxlength: 60, placeholder: 'e.g. The noodle place downstairs' });
      const placeList = h('div');
      const history = h('div', { class: 'list' });

      const sortedPlaces = () => places.all().slice().sort((a, b) => (a.created || 0) - (b.created || 0));

      function drawWheel() {
        wheelList = sortedPlaces();
        const ctx = canvas.getContext('2d');
        const S = canvas.width, r = S / 2;
        ctx.clearRect(0, 0, S, S);
        const n = wheelList.length;
        canvas.setAttribute('aria-label', n ? `Lunch wheel with ${n} places: ${wheelList.map((p) => p.name).join(', ')}` : 'Empty lunch wheel');
        if (!n) {
          ctx.fillStyle = '#1f2130'; ctx.beginPath(); ctx.arc(r, r, r - 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#9a9cab'; ctx.font = '600 28px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Add some places', r, r + 70);
          return;
        }
        const seg = (Math.PI * 2) / n;
        for (let i = 0; i < n; i++) {
          const start = -Math.PI / 2 + i * seg;
          ctx.beginPath(); ctx.moveTo(r, r); ctx.arc(r, r, r - 4, start, start + seg); ctx.closePath();
          ctx.fillStyle = n > 1 && i === n - 1 && COLORS[i % COLORS.length] === COLORS[0] ? COLORS[2] : COLORS[i % COLORS.length];
          ctx.fill(); ctx.strokeStyle = '#0b0c10'; ctx.lineWidth = 3; ctx.stroke();
          ctx.save(); ctx.translate(r, r); ctx.rotate(start + seg / 2);
          ctx.fillStyle = '#111'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
          ctx.font = `700 ${n > 10 ? 20 : 26}px system-ui, sans-serif`;
          let label = wheelList[i].name || '?';
          while (label.length > 3 && ctx.measureText(label).width > r - 70) label = `${label.slice(0, -2)}…`.replace(/……$/, '…');
          ctx.fillText(label, r - 22, 0);
          ctx.restore();
        }
      }

      function spin() {
        if (spinning) return;
        const list = sortedPlaces();
        if (list.length < 2) { toast('Add at least two places to spin'); newPlace.focus(); return; }
        drawWheel();
        const i = Math.floor(Math.random() * list.length);
        const segDeg = 360 / list.length;
        const jitter = (Math.random() - 0.5) * segDeg * 0.7;
        const target = ((360 - (i + 0.5) * segDeg + jitter) % 360 + 360) % 360;
        const cur = ((rotation % 360) + 360) % 360;
        rotation += 360 * 5 + ((target - cur + 360) % 360);
        spinning = true;
        spinBtn.disabled = true; spinBtn.style.opacity = '.5';
        result.replaceChildren(h('p', { class: 'muted', style: { textAlign: 'center' } }, '🎡 Spinning…'));
        canvas.style.transform = `rotate(${rotation}deg)`;
        const done = () => {
          if (!spinning) return;
          spinning = false; spinBtn.disabled = false; spinBtn.style.opacity = '1';
          const colleagues = crew(Number(countSel.value) || 0);
          const rec = spins.add({ place: list[i].name, colleagues });
          emit('lunch:picked', rec);
          showResult(rec);
          drawHistory();
        };
        if (reduced()) done(); else setTimeout(done, 4100);
      }

      function showResult(rec) {
        result.replaceChildren(h('div', { class: 'card', style: { marginTop: '14px', borderColor: '#FFB06D', textAlign: 'center' } },
          h('h3', {}, "Today's lunch"),
          h('div', { style: { fontSize: '24px', fontWeight: '900', wordBreak: 'break-word' } }, `🍽️ ${rec.place}`),
          h('p', { style: { margin: '6px 0', fontStyle: 'italic', color: '#FFB06D' } }, pick(LINES)),
          rec.colleagues.length
            ? h('div', {}, h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '8px' } }, 'Joining you (made-up colleagues):'),
              h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '6px' } }, ...rec.colleagues.map((c) => h('span', { class: 'pill' }, `🧑‍💼 ${c}`))))
            : h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Table for one. Peace and quiet.')));
      }

      function addPlace() {
        const name = clip(newPlace.value, 60);
        if (!name) { toast('Name the lunch place'); newPlace.focus(); return; }
        if (places.all().some((p) => (p.name || '').toLowerCase() === name.toLowerCase())) { toast('That place is already on the wheel'); return; }
        if (places.all().length >= 24) { toast('The wheel is full (24 places max)'); return; }
        places.add({ name });
        newPlace.value = '';
        toast(`🍽️ ${name} added to the wheel`);
        drawPlaces(); drawWheel();
      }
      newPlace.addEventListener('keydown', (e) => { if (e.key === 'Enter') addPlace(); });

      function drawPlaces() {
        const list = sortedPlaces();
        if (!list.length) { placeList.replaceChildren(h('p', { class: 'muted' }, 'No places yet. Add a few above.')); return; }
        placeList.replaceChildren(...list.map((p) => h('div', { class: 'lr-place' },
          h('span', {}, p.name || 'Unnamed place'),
          h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Remove ${p.name || 'place'}`, onclick: () => {
            if (spinning) { toast('Wait for the wheel to stop'); return; }
            places.remove(p.id); toast('Removed from the wheel'); drawPlaces(); drawWheel();
          } }, 'Remove'))));
      }

      function drawHistory() {
        const all = spins.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        if (!all.length) { history.replaceChildren(h('p', { class: 'muted' }, 'No spins yet. Give the wheel a whirl.')); return; }
        history.replaceChildren(...all.slice(0, 50).map((s) => h('div', { class: 'card', style: { padding: '12px' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `🍽️ ${s.place || 'Somewhere'}`),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete lunch at ${s.place || ''}`, onclick: () => { spins.remove(s.id); toast('Lunch forgotten'); drawHistory(); } }, 'Delete')),
          Array.isArray(s.colleagues) && s.colleagues.length
            ? h('div', { style: { fontSize: '13px', marginTop: '4px', wordBreak: 'break-word' } }, `With: ${s.colleagues.join(' · ')}`)
            : h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } }, 'Solo lunch'),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, new Date(s.created).toLocaleString()))));
      }

      const clearBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!spins.all().length) return;
        if (!confirm('Delete all past lunches?')) return;
        spins.all().forEach((s) => spins.remove(s.id)); toast('Lunch history cleared'); drawHistory();
      } }, 'Clear history');

      el.append(
        h('p', { class: 'muted' }, 'Cannot decide where to eat? Spin the wheel. It also picks some (entirely made-up) colleagues to come along.'),
        h('div', { class: 'card' },
          wrap,
          h('div', { style: { maxWidth: '320px', margin: '0 auto' } },
            h('label', { for: 'lr-count' }, 'Colleagues to invite'), countSel,
            h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '12px' } }, spinBtn)),
          result),
        h('div', { class: 'card', style: { marginTop: '16px' } },
          h('h3', {}, '📍 Your lunch places'),
          h('label', { for: 'lr-new' }, 'Add a place'),
          h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, newPlace, h('button', { class: 'btn', type: 'button', onclick: addPlace }, 'Add')),
          h('div', { style: { marginTop: '10px' } }, placeList)),
        h('div', { class: 'row', style: { justifyContent: 'space-between', margin: '24px 0 0' } },
          h('h2', { style: { fontSize: '17px', margin: '0' } }, 'Past lunches'), clearBtn),
        history,
      );
      drawWheel(); drawPlaces(); drawHistory();
    },
  });
})();
