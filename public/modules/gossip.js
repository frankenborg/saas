// Water Cooler: a feed of randomly generated, entirely fictional office gossip.
// Subjects are generic roles or the office's fictional residents (Gerald the goat, the CEO cat): never real people.
// The live feed lives in memory only; pinned gossip goes to the "gossip" store (local only): { text, source, heat }.
// Emits "gossip:pinned".
(() => {
  const WHO = ['Someone', 'Someone from Accounting', 'A person in Marketing', 'The new intern', 'Somebody on the 3rd floor', 'A mysterious figure in a hoodie',
    'Someone from Legal', 'A senior engineer', 'The person who always says "per my last email"', 'Gerald the goat', 'The CEO (a cat)',
    'Someone in Sales', 'An anonymous manager', 'The facilities team', 'Somebody from the night shift', 'A person who shall remain nameless'];
  const DID = [
    'microwaved fish again', 'labelled their yoghurt "DO NOT TOUCH" in three languages', 'replied-all to the entire company with "thanks!"',
    'took the last coffee and did not refill the machine', 'has been on mute for the whole meeting, talking passionately',
    'brought a standing desk and now refuses to sit, ever', 'renamed the Wi-Fi to "Synergy_5G"', 'was seen crying softly at the printer (paper jam)',
    'scheduled a meeting to discuss fewer meetings', 'has 4,812 unread emails and seems at peace', 'brought homemade cookies. Suspiciously good ones',
    'used the "good stapler" without signing it out', 'started a sourdough starter in the office fridge. It has a name now',
    'put a sticky note on the office plant that says "Gary"', 'set their status to "In a meeting" since March', 'has been "circling back" for six weeks',
    'whistles the hold music from memory', 'left a single grape on the conference table. Nobody knows why', 'turned the thermostat up by 0.5 °C. War has begun',
    'is apparently learning the accordion during lunch breaks', 'drew a mustache on the quarterly targets chart', 'ate lunch at 10:42 a.m. Bold move',
    'forgot to unshare their screen during a playlist called "Focus Vibes 🦄"', 'claims the coffee tastes "different on Tuesdays"',
    'brought a label maker and labelled the label maker', 'keeps saying "let\'s take this offline" in the kitchen'];
  const LINES = [
    'Rumor has it the 4th floor has a secret snack drawer.', 'Somebody microwaved fish again. Investigation ongoing.',
    'The printer has been printing only page 2 of everything. Nobody has seen page 1 since spring.',
    'Word is the office plant has more LinkedIn connections than the sales team.', 'Apparently the coffee machine is "considering other offers".',
    'Someone heard the fax machine laughing at night.', 'There is a mug in the sink that has been "soaking" since the last re-org.',
    'The meeting room booked "until further notice" is still booked. Nobody is inside.', 'Gerald was seen near the shredder looking thoughtful.',
    'The fridge cleanout is on Friday. Several items are expected to walk out on their own.', 'The CEO (a cat) knocked a pen off a desk with clear intent.',
    'Someone keeps leaving one (1) cookie in the box so they don\'t have to throw it away.', 'The "Fun Committee" has scheduled a mandatory fun meeting.'];
  const SOURCES = ['heard by the water cooler', 'overheard in the elevator', 'via the printer queue', 'leaked by Gerald (unreliable)', 'from a sticky note found on the floor',
    'whispered in the kitchen', 'spotted on a whiteboard before it was erased', 'from a friend of a friend of the intern', 'confirmed by nobody', 'carrier pigeon'];
  const HEAT = [
    { label: 'Lukewarm', emoji: '🫖', color: '#7dd3fc' },
    { label: 'Spicy', emoji: '🌶️', color: '#FFB06D' },
    { label: 'Scalding', emoji: '🔥', color: '#FF7369' },
    { label: 'Unverified', emoji: '🤫', color: '#c084fc' },
  ];
  const REACTS = [['😱', 'Shocked'], ['🍿', 'Want more'], ['🙄', 'Eye roll'], ['🫡', 'Respect']];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  let seq = 0;
  function make() {
    const text = Math.random() < 0.3 ? pick(LINES) : `${pick(WHO)} ${pick(DID)}.`;
    return { key: `g${Date.now().toString(36)}${seq++}`, text, source: pick(SOURCES), heat: Math.floor(Math.random() * HEAT.length), at: Date.now(), reacts: {} };
  }

  const feed = []; // in memory: survives navigation, not reloads
  let auto = true;

  const css = document.createElement('style');
  css.textContent = `
    .gs-item { animation: gs-in .35s ease-out; }
    @keyframes gs-in { from { opacity: 0; transform: translateY(-6px) } to { opacity: 1; transform: none } }
    .gs-text { font-size: 16px; font-weight: 700; margin: 6px 0 0; word-break: break-word; }
    .gs-react { height: 32px; padding: 0 10px; border-radius: 99px; border: 1px solid #2b2e3a; background: transparent; color: #ddd; cursor: pointer; font: 600 13px/1 system-ui, sans-serif; }
    .gs-react[aria-pressed="true"] { background: #1f2130; border-color: #FFB06D; color: #fff; }
    .gs-auto[aria-pressed="true"] { background: #1f2130; color: #fff; border-color: #5fd38d; }
    @media (prefers-reduced-motion: reduce) { .gs-item { animation: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'gossip', name: 'Water Cooler', icon: '🚰', order: 66,
    render(el, { h, store, toast, emit }) {
      const pinned = store('gossip');
      if (!feed.length) for (let i = 0; i < 5; i++) { const g = make(); g.at -= (5 - i) * 60000; feed.unshift(g); }

      const list = h('div', { class: 'list', 'aria-live': 'polite' });
      const board = h('div', { class: 'list' });
      const countEl = h('div', { class: 'big' });

      const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };

      function spill(n = 1) {
        for (let i = 0; i < n; i++) feed.unshift(make());
        feed.length = Math.min(feed.length, 40);
        draw();
      }

      function item(g) {
        const heat = HEAT[g.heat] || HEAT[0];
        const isPinned = pinned.all().some((p) => p.text === g.text);
        return h('div', { class: 'card gs-item', style: { borderLeft: `3px solid ${heat.color}` } },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('span', { class: 'pill', style: { color: heat.color, borderColor: heat.color } }, `${heat.emoji} ${heat.label}`),
            h('span', { class: 'muted', style: { fontSize: '12px' } }, ago(g.at))),
          h('p', { class: 'gs-text' }, `“${g.text}”`),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, `Source: ${g.source}`),
          h('div', { class: 'row', style: { marginTop: '10px', gap: '6px' } },
            ...REACTS.map(([e, label]) => h('button', {
              class: 'gs-react', type: 'button', 'aria-pressed': String(!!g.reacts[e]), 'aria-label': `${label}${g.reacts[e] ? ' (selected)' : ''}`,
              onclick: () => { g.reacts[e] = !g.reacts[e]; draw(); },
            }, `${e} ${g.reacts[e] ? 1 : ''}`.trim())),
            h('button', { class: 'btn line sm', type: 'button', style: { marginLeft: 'auto' }, disabled: isPinned, onclick: () => {
              const rec = pinned.add({ text: g.text, source: g.source, heat: g.heat });
              emit('gossip:pinned', rec);
              toast('📌 Pinned to the corkboard');
              draw(); drawBoard();
            } }, isPinned ? '📌 Pinned' : '📌 Pin')));
      }

      function draw() { list.replaceChildren(...feed.map(item)); }

      function drawBoard() {
        const all = pinned.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        countEl.textContent = String(all.length);
        if (!all.length) { board.replaceChildren(h('p', { class: 'muted' }, 'Nothing pinned yet. Pin the juiciest gossip from the feed.')); return; }
        board.replaceChildren(...all.map((p) => {
          const heat = HEAT[p.heat] || HEAT[0];
          return h('div', { class: 'card', style: { background: '#1a1710', borderColor: '#3a3220' } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('b', { style: { minWidth: '0', flex: '1', wordBreak: 'break-word' } }, `${heat.emoji} ${p.text || ''}`),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Unpin gossip: ${p.text || ''}`, onclick: () => { pinned.remove(p.id); toast('Unpinned. The rumor fades.'); drawBoard(); draw(); } }, 'Unpin')),
            h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, `${p.source || ''} · ${new Date(p.created).toLocaleString()}`));
        }));
      }

      const autoBtn = h('button', { class: 'btn line sm gs-auto', type: 'button', 'aria-pressed': String(auto), onclick: () => {
        auto = !auto;
        autoBtn.setAttribute('aria-pressed', String(auto));
        autoBtn.textContent = auto ? '💧 Auto-drip on' : '💧 Auto-drip off';
        toast(auto ? 'New gossip will trickle in' : 'The cooler goes quiet');
      } }, auto ? '💧 Auto-drip on' : '💧 Auto-drip off');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Fresh office gossip, generated at random. Entirely fictional: never about real people.'),
          h('span', { class: 'pill demo' }, 'Fiction · just for fun')),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { alignItems: 'center' } },
            h('span', { 'aria-hidden': 'true', style: { fontSize: '40px', lineHeight: '1' } }, '🚰'),
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('div', { style: { fontWeight: '800', fontSize: '18px' } }, 'The water cooler'),
              h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Where facts go to become rumors.'))),
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: () => { spill(1); toast('☕ Tea spilled'); } }, '☕ Spill more tea'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { spill(5); toast('🌊 A flood of gossip'); } }, '+5 rumors'),
            autoBtn)),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, '📌 Pinned rumors'), countEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Latest gossip'),
        list,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, '📌 Corkboard'),
        board,
      );
      draw(); drawBoard();

      const timer = setInterval(() => {
        if (!el.isConnected || !el.contains(list)) { clearInterval(timer); return; }
        if (auto && !document.hidden) spill(1);
      }, 20000);
    },
  });
})();
