// Office Plants: track the office plants, when they were last watered, and which ones are judging you.
// Data lives in the "plants" store (local only): { name, species, location, every (days), lastWatered (ms), waterings: [ms] }.
// Judgment grows with time since watering relative to the plant's schedule. Emits "plants:watered" and "plants:added".
// Adds a Dashboard widget with the most judgmental plant.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const SPECIES = [
    { id: 'monstera', emoji: '🌿', label: 'Monstera', every: 7 },
    { id: 'cactus', emoji: '🌵', label: 'Cactus', every: 21 },
    { id: 'ficus', emoji: '🌳', label: 'Ficus', every: 7 },
    { id: 'snake', emoji: '🪴', label: 'Snake plant', every: 14 },
    { id: 'fern', emoji: '🌱', label: 'Fern (dramatic)', every: 3 },
    { id: 'orchid', emoji: '🌸', label: 'Orchid', every: 7 },
    { id: 'pothos', emoji: '🍃', label: 'Pothos', every: 7 },
    { id: 'palm', emoji: '🌴', label: 'Desk palm', every: 5 },
    { id: 'bonsai', emoji: '🌲', label: 'Bonsai', every: 4 },
    { id: 'sunflower', emoji: '🌻', label: 'Sunflower (ambitious)', every: 2 },
  ];
  const speciesOf = (id) => SPECIES.find((s) => s.id === id) || SPECIES[3];
  const LEVELS = [
    { id: 'content', min: -Infinity, face: '😊', label: 'Content', color: '#5fd38d', line: 'Thriving. Photosynthesizing smugly.' },
    { id: 'fine', min: 0.6, face: '🙂', label: 'Fine', color: '#7dd3fc', line: 'Starting to wonder about you.' },
    { id: 'sideeye', min: 1, face: '🤨', label: 'Side-eye', color: '#FFB06D', line: 'Due for water. Judging you quietly.' },
    { id: 'judging', min: 1.5, face: '😒', label: 'Openly judging', color: '#FF7369', line: 'Leaves crossed. Has noticed your water bottle.' },
    { id: 'contempt', min: 2.5, face: '💀', label: 'Pure contempt', color: '#c084fc', line: 'Has filed a complaint with HR (Gerald ate it).' },
  ];
  const JUDGING = new Set(['sideeye', 'judging', 'contempt']);
  const REMARKS = {
    content: ['"You may continue existing."', '"Nice job. Do not let it go to your head."', '"I feel seen. And hydrated."', '"I approve of this office. For now."'],
    fine: ['"Just checking: you know where the tap is?"', '"No pressure. Well, some pressure."', '"I am fine. Totally fine."', '"Lovely weather for a drink, isn\'t it?"'],
    sideeye: ['"Interesting that YOU had a coffee today."', '"I saw that you watered the cactus first."', '"Hm."', '"Not mad. Just disappointed."'],
    judging: ['"I am telling the CEO. She is a cat. She will not care, but still."', '"Your meetings get water. Your meetings are not alive."', '"Wilting at you, specifically."', '"Every leaf I drop is a review of your management."'],
    contempt: ['"I have seen deserts with better hydration policies."', '"Write this down in your performance review."', '"This is how it ends. Next to the printer."', '"I am leaving everything to the stapler."'],
  };
  const DEMO = [
    ['Big Kevin', 'monstera', 'Reception', 2],
    ['Spike', 'cactus', 'CFO\'s desk', 30],
    ['Fernanda', 'fern', 'Meeting room 2', 6],
    ['Sir Leafalot', 'ficus', 'Corner by the window', 9],
    ['Pothos Malone', 'pothos', 'Top of the fridge', 0],
  ];
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

  const everyOf = (p) => Math.min(365, Math.max(1, Math.round(Number(p.every) || speciesOf(p.species).every)));
  const lastOf = (p) => { const n = Number(p.lastWatered); return Number.isFinite(n) ? n : (p.created || Date.now()); };
  const daysSince = (p) => Math.max(0, (Date.now() - lastOf(p)) / DAY);
  const levelOf = (p) => { const r = daysSince(p) / everyOf(p); return LEVELS.slice().reverse().find((l) => r >= l.min) || LEVELS[0]; };
  const remarkOf = (p, lvl) => { const list = REMARKS[lvl.id]; return list[hash(`${p.id}|${dayKey(new Date())}|${lvl.id}`) % list.length]; };
  const ago = (d) => { const n = Math.floor(d); return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };

  const css = document.createElement('style');
  css.textContent = `
    .pl-chip[aria-pressed="true"] { background: #1f2130; color: #fff; }
    .pl-emoji { font-size: 42px; line-height: 1; display: inline-block; }
    .pl-bar { height: 8px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 8px; }
    .pl-bar > div { height: 100%; }
    @keyframes pl-sway { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
    @keyframes pl-glare { 0%,100% { transform: translateX(0) } 50% { transform: translateX(3px) } }
    .pl-content .pl-emoji { animation: pl-sway 3s ease-in-out infinite; transform-origin: bottom center; }
    .pl-judging .pl-face, .pl-contempt .pl-face { animation: pl-glare 1.6s ease-in-out infinite; display: inline-block; }
    @media (prefers-reduced-motion: reduce) { .pl-emoji, .pl-face { animation: none !important; } }`;
  document.head.append(css);

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const all = Factory.store('plants').all();
    const worst = all.slice().sort((a, b) => daysSince(b) / everyOf(b) - daysSince(a) / everyOf(a))[0];
    const lvl = worst ? levelOf(worst) : null;
    el.append(h('div', { class: 'card', style: { marginTop: '12px', borderColor: lvl && JUDGING.has(lvl.id) ? lvl.color : '#1e2029' } },
      h('h3', {}, '🪴 Office plants'),
      worst
        ? h('div', {},
          h('div', { style: { fontWeight: '900', fontSize: '18px', wordBreak: 'break-word' } }, `${lvl.face} ${worst.name || 'A plant'}: ${lvl.label}`),
          h('div', { class: 'muted', style: { fontSize: '13px' } }, `${all.filter((p) => JUDGING.has(levelOf(p).id)).length} of ${all.length} plants are judging you`))
        : h('div', { class: 'muted' }, 'No plants yet. Nobody is judging you. Suspicious.'),
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn line sm', type: 'button', onclick: () => go('plants') }, 'Open Plants'))));
  });

  Factory.register({
    id: 'plants', name: 'Office Plants', icon: '🪴', order: 55,
    render(el, { h, store, toast, emit }) {
      const plants = store('plants');
      let filter = 'all';

      const name = h('input', { id: 'pl-name', maxlength: 60, placeholder: 'e.g. Big Kevin' });
      const species = h('select', { id: 'pl-species' }, ...SPECIES.map((s) => h('option', { value: s.id }, `${s.emoji} ${s.label}`)));
      const location = h('input', { id: 'pl-loc', maxlength: 60, placeholder: 'e.g. Reception' });
      const every = h('input', { id: 'pl-every', type: 'number', min: 1, max: 365, step: 1, inputmode: 'numeric', value: speciesOf(species.value).every });
      const since = h('input', { id: 'pl-since', type: 'number', min: 0, max: 365, step: 1, inputmode: 'numeric', value: 0 });
      species.addEventListener('change', () => { every.value = speciesOf(species.value).every; });

      function addPlant() {
        const n = clip(name.value, 60);
        if (!n) { toast('Every plant deserves a name'); name.focus(); return; }
        const sp = speciesOf(species.value);
        const ev = Math.min(365, Math.max(1, Math.round(Number(every.value) || sp.every)));
        const ds = Math.min(365, Math.max(0, Math.round(Number(since.value) || 0)));
        const when = Date.now() - ds * DAY;
        const rec = plants.add({ name: n, species: sp.id, location: clip(location.value, 60), every: ev, lastWatered: when, waterings: [when] });
        emit('plants:added', rec);
        name.value = ''; location.value = ''; since.value = 0;
        toast(`${sp.emoji} ${n} joined the office. It is already watching you.`);
        draw();
      }
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') addPlant(); });

      function water(p, quiet) {
        const now = Date.now();
        const hist = (Array.isArray(p.waterings) ? p.waterings : []).filter((x) => Number.isFinite(Number(x))).concat(now).slice(-30);
        plants.update(p.id, { lastWatered: now, waterings: hist });
        emit('plants:watered', plants.get(p.id));
        if (!quiet) toast(`💧 ${p.name || 'Plant'} has been watered. Forgiveness pending.`);
      }

      function waterThirsty() {
        const due = plants.all().filter((p) => daysSince(p) >= everyOf(p));
        if (!due.length) { toast('Nobody is thirsty. Enjoy the silence.'); return; }
        due.forEach((p) => water(p, true));
        toast(`💧 Watered ${due.length} plant${due.length === 1 ? '' : 's'}. The glaring subsides.`);
        draw();
      }

      function demo() {
        DEMO.forEach(([n, sp, loc, ds]) => {
          const when = Date.now() - ds * DAY;
          plants.add({ name: n, species: sp, location: loc, every: speciesOf(sp).every, lastWatered: when, waterings: [when], demo: true });
        });
        toast('Demo plants delivered. Some are already disappointed.');
        draw();
      }

      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Filter plants', style: { marginTop: '10px' } });
      const list = h('div', { class: 'list' });

      function plantCard(p) {
        const sp = speciesOf(p.species);
        const lvl = levelOf(p);
        const d = daysSince(p);
        const ev = everyOf(p);
        const left = Math.ceil(ev - d);
        const pct = Math.min(100, Math.round((d / ev) * 100));
        const hist = (Array.isArray(p.waterings) ? p.waterings : []).map(Number).filter(Number.isFinite).sort((a, b) => b - a).slice(0, 8);
        return h('div', { class: `card pl-${lvl.id}`, style: { borderColor: lvl.color } },
          h('div', { class: 'row', style: { alignItems: 'flex-start', flexWrap: 'nowrap', gap: '12px' } },
            h('span', { class: 'pl-emoji', 'aria-hidden': 'true' }, sp.emoji),
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
                h('b', { style: { wordBreak: 'break-word', fontSize: '17px' } }, p.name || 'Unnamed plant'),
                h('span', { class: 'pill', style: { color: lvl.color, borderColor: lvl.color } }, h('span', { class: 'pl-face', 'aria-hidden': 'true' }, lvl.face), ` ${lvl.label}`)),
              h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, `${sp.label}${p.location ? ` · ${p.location}` : ''}`),
              p.demo ? h('span', { class: 'pill demo', style: { marginTop: '4px' } }, 'Demo') : null)),
          h('p', { style: { margin: '10px 0 2px', fontStyle: 'italic', color: lvl.color, wordBreak: 'break-word' } }, remarkOf(p, lvl)),
          h('div', { class: 'muted', style: { fontSize: '13px' } }, lvl.line),
          h('div', { class: 'pl-bar', role: 'meter', 'aria-label': 'Thirst', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
            h('div', { style: { width: `${pct}%`, background: lvl.color } })),
          h('div', { style: { fontSize: '13px', marginTop: '6px' } },
            `💧 Watered ${ago(d)} · every ${ev} day${ev === 1 ? '' : 's'} · `,
            left > 0 ? `next in ${left} day${left === 1 ? '' : 's'}` : h('b', { style: { color: '#FF7369' } }, 'needs water now')),
          hist.length ? h('details', { style: { marginTop: '6px' } },
            h('summary', { class: 'muted', style: { cursor: 'pointer', fontSize: '13px' } }, `Watering log (${hist.length})`),
            h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px', fontSize: '13px' } }, ...hist.map((t) => h('li', {}, new Date(t).toLocaleString())))) : null,
          h('div', { class: 'row', style: { marginTop: '10px' } },
            h('button', { class: 'btn sm', type: 'button', onclick: () => { water(p); draw(); } }, '💧 Water'),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Remove ${p.name || 'plant'}`, onclick: () => {
              if (!confirm(`Remove ${p.name || 'this plant'} from the office? It will remember this.`)) return;
              plants.remove(p.id); toast('Plant rehomed. It is judging someone else now.'); draw();
            } }, 'Remove')));
      }

      function draw() {
        const all = plants.all();
        const thirsty = all.filter((p) => daysSince(p) >= everyOf(p));
        const judging = all.filter((p) => JUDGING.has(levelOf(p).id));
        const happy = all.filter((p) => levelOf(p).id === 'content');
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '🪴 Plants'), h('div', { class: 'big' }, String(all.length))),
          h('div', { class: 'card' }, h('h3', {}, '💧 Need water'), h('div', { class: 'big', style: { color: thirsty.length ? '#FFB06D' : '#e9e9ee' } }, String(thirsty.length))),
          h('div', { class: 'card' }, h('h3', {}, '😒 Judging you'), h('div', { class: 'big', style: { color: judging.length ? '#FF7369' : '#e9e9ee' } }, String(judging.length))),
          h('div', { class: 'card' }, h('h3', {}, '😊 Content'), h('div', { class: 'big', style: { color: happy.length ? '#5fd38d' : '#e9e9ee' } }, String(happy.length))));

        const opts = [['all', 'All'], ['thirsty', '💧 Thirsty'], ['judging', '😒 Judging you'], ['content', '😊 Content']];
        chips.replaceChildren(...opts.map(([id, label]) => h('button', {
          class: 'btn line sm pl-chip', type: 'button', 'aria-pressed': String(filter === id), onclick: () => { filter = id; draw(); },
        }, label)));

        const rows = all.filter((p) => filter === 'all'
          || (filter === 'thirsty' && daysSince(p) >= everyOf(p))
          || (filter === 'judging' && JUDGING.has(levelOf(p).id))
          || (filter === 'content' && levelOf(p).id === 'content'))
          .sort((a, b) => daysSince(b) / everyOf(b) - daysSince(a) / everyOf(a));
        if (!rows.length) {
          list.replaceChildren(h('p', { class: 'muted' }, all.length ? 'No plants in this mood.' : 'No plants yet. Add one above, or add demo plants.'));
          return;
        }
        list.replaceChildren(...rows.map(plantCard));
      }

      el.append(
        h('p', { class: 'muted' }, 'Keep the office jungle alive. Water plants on schedule, or find out exactly how disappointed they are. Stored only in this browser.'),
        h('div', { class: 'card' },
          h('h3', {}, '🪴 Adopt a plant'),
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'pl-name' }, 'Name'), name),
            h('div', {}, h('label', { for: 'pl-species' }, 'Species'), species),
            h('div', {}, h('label', { for: 'pl-loc' }, 'Where it lives'), location),
            h('div', {}, h('label', { for: 'pl-every' }, 'Water every (days)'), every),
            h('div', {}, h('label', { for: 'pl-since' }, 'Last watered (days ago)'), since)),
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: addPlant }, 'Add plant'),
            h('button', { class: 'btn line sm', type: 'button', onclick: waterThirsty }, '💧 Water all thirsty'),
            h('button', { class: 'btn line sm', type: 'button', onclick: demo }, 'Add demo plants'))),
        stats,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'The plants (most judgmental first)'),
        chips,
        list,
      );
      draw();
    },
  });
})();
