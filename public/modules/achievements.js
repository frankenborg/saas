// Trophy Case: achievement badges for using the app. Listens to clicks, navigation, stores and module events.
// Progress lives under one meta key (local only, not counted as a collection on the dashboard):
//   { unlocked: { badgeId: timestamp }, clicks, clickedIn: [moduleIds], visited: [moduleIds] }
// Emits "achievements:unlocked" with { id, name }. Adds a Dashboard widget.
(() => {
  const KEY = 'saasfactory-meta.achievements';
  const BADGES = [
    { id: 'first-client', name: 'First Client', emoji: '🤝', hint: 'Open the details of a client in Clients.' },
    { id: 'invoice-wizard', name: 'Invoice Wizard', emoji: '🧙', hint: 'Have 5 invoices in Invoices.', goal: 5, progress: () => invoiceCount() },
    { id: 'clicked-every-button', name: 'Clicked Every Button', emoji: '🖱️', hint: 'Click a button in every single module.', progress: () => clickedModules(), goal: () => moduleIds().length },
    { id: 'tourist', name: 'Corporate Tourist', emoji: '🧳', hint: 'Visit every module.', progress: () => visitedModules(), goal: () => moduleIds().length },
    { id: 'first-click', name: 'Hello, Button', emoji: '👆', hint: 'Click any button.', goal: 1, progress: () => state.clicks },
    { id: 'button-masher', name: 'Button Masher', emoji: '🔨', hint: 'Click 100 buttons.', goal: 100, progress: () => state.clicks },
    { id: 'clicker-legend', name: 'Clicker Legend', emoji: '🏅', hint: 'Click 1,000 buttons. Touch grass afterwards.', goal: 1000, progress: () => state.clicks },
    { id: 'bingo', name: 'Promoted by Buzzwords', emoji: '🎯', hint: 'Win a line in Buzzword Bingo.' },
    { id: 'coffee', name: 'Cloud Barista', emoji: '☕', hint: 'Brew a coffee in Integrations.' },
    { id: 'fax', name: 'Retro Communicator', emoji: '📠', hint: 'Send a fax.' },
    { id: 'contract', name: 'Llama-Approved', emoji: '🦙', hint: 'Sign a contract.' },
    { id: 'compliance', name: 'Dragon-Proof', emoji: '🛡️', hint: 'Complete a compliance checklist.' },
    { id: 'collector', name: 'Trophy Hunter', emoji: '🏆', hint: 'Unlock every other badge.' },
  ];

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') {
        const unlocked = {};
        if (s.unlocked && typeof s.unlocked === 'object') for (const [k, v] of Object.entries(s.unlocked)) if (BADGES.some((b) => b.id === k)) unlocked[k] = Number(v) || Date.now();
        const arr = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, 200) : []);
        return { unlocked, clicks: Math.max(0, Math.floor(Number(s.clicks) || 0)), clickedIn: arr(s.clickedIn), visited: arr(s.visited) };
      }
    } catch { /* corrupt */ }
    return { unlocked: {}, clicks: 0, clickedIn: [], visited: [] };
  }
  let state = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* full or blocked */ } };

  const moduleIds = () => [...document.querySelectorAll('#nav a')].map((a) => (a.getAttribute('href') || '').replace(/^#\/?/, '')).filter(Boolean);
  const currentModule = () => { const a = document.querySelector('#nav a.on'); return a ? (a.getAttribute('href') || '').replace(/^#\/?/, '') : ''; };
  const clickedModules = () => { const ids = moduleIds(); return ids.filter((id) => state.clickedIn.includes(id)).length; };
  const visitedModules = () => { const ids = moduleIds(); return ids.filter((id) => state.visited.includes(id)).length; };
  function invoiceCount() { try { return Factory.store('invoices').all().length; } catch { return 0; } }
  const goalOf = (b) => (typeof b.goal === 'function' ? b.goal() : b.goal);

  // Small pop-up (separate from the shared toast so it doesn't hide other modules' messages).
  const css = document.createElement('style');
  css.textContent = `
    #ach-pop { position: fixed; top: 16px; left: 50%; transform: translate(-50%, -150%); z-index: 60; background: #14161d; border: 2px solid #FFB06D; color: #fff; border-radius: 14px; padding: 10px 16px; font-weight: 800; box-shadow: 0 8px 30px rgba(0,0,0,.5); transition: transform .3s; max-width: calc(100vw - 32px); text-align: center; pointer-events: none; }
    #ach-pop.on { transform: translate(-50%, 0); }
    .ach-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; margin-top: 16px; }
    .ach-badge { text-align: center; }
    .ach-badge .ach-ico { font-size: 44px; line-height: 1.1; }
    .ach-badge.ach-locked .ach-ico { filter: grayscale(1); opacity: .35; }
    .ach-badge.ach-got { border-color: #FFB06D; background: linear-gradient(180deg, #1f1a14, #14161d); }
    .ach-bar { height: 6px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 8px; }
    .ach-bar > div { height: 100%; background: linear-gradient(90deg, #FF7369, #FFB06D); }
    @media (prefers-reduced-motion: reduce) { #ach-pop { transition: none; } }`;
  document.head.append(css);
  const pop = document.createElement('div');
  pop.id = 'ach-pop'; pop.setAttribute('role', 'status'); pop.setAttribute('aria-live', 'polite');
  document.body.append(pop);
  const queue = [];
  let showing = false;
  function nextPop() {
    if (showing || !queue.length) return;
    showing = true;
    pop.textContent = queue.shift();
    pop.classList.add('on');
    setTimeout(() => { pop.classList.remove('on'); setTimeout(() => { showing = false; nextPop(); }, 350); }, 2800);
  }

  let redraw = null;
  function unlock(id) {
    if (state.unlocked[id]) return;
    const b = BADGES.find((x) => x.id === id);
    if (!b) return;
    state.unlocked[id] = Date.now();
    save();
    queue.push(`🏆 Achievement unlocked: ${b.emoji} ${b.name}`);
    nextPop();
    Factory.emit('achievements:unlocked', { id: b.id, name: b.name });
    check();
    if (redraw) redraw();
  }

  function check() {
    for (const b of BADGES) {
      if (state.unlocked[b.id] || !b.progress) continue;
      const g = goalOf(b);
      if (g > 0 && b.progress() >= g) unlock(b.id);
    }
    const others = BADGES.filter((b) => b.id !== 'collector');
    if (!state.unlocked.collector && others.every((b) => state.unlocked[b.id])) unlock('collector');
  }

  // Clicks on any button count, credited to the module on screen.
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn || btn.disabled) return;
    state.clicks += 1;
    const m = currentModule();
    if (m && !state.clickedIn.includes(m)) state.clickedIn.push(m);
    save();
    check();
    if (redraw && m === 'achievements') redraw();
  }, true);

  function visit() {
    const m = currentModule();
    if (m && !state.visited.includes(m)) { state.visited.push(m); save(); }
    check();
  }
  addEventListener('hashchange', () => setTimeout(visit, 0));
  Factory.on('ready', () => setTimeout(visit, 0));

  Factory.on('clients:detail', () => unlock('first-client'));
  Factory.on('store:invoices', (items) => { if (Array.isArray(items) && items.length >= 5) unlock('invoice-wizard'); });
  Factory.on('bingo:won', () => unlock('bingo'));
  Factory.on('coffee:brewed', () => unlock('coffee'));
  Factory.on('fax:sent', () => unlock('fax'));
  Factory.on('contracts:signed', () => unlock('contract'));
  Factory.on('compliance:certified', () => unlock('compliance'));

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const n = Object.keys(state.unlocked).length;
    el.append(h('div', { class: 'card', style: { marginTop: '12px' } },
      h('h3', {}, '🏆 Trophy case'),
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('span', { style: { fontWeight: '800', fontSize: '18px' } }, `${n} of ${BADGES.length} badges`),
        h('button', { class: 'btn line sm', type: 'button', onclick: () => go('achievements') }, 'Open trophy case'))));
  });

  Factory.register({
    id: 'achievements', name: 'Trophy Case', icon: '🏆', order: 95,
    render(el, { h, toast }) {
      const stats = h('div', { class: 'grid', style: { marginTop: '12px' } });
      const grid = h('div', { class: 'ach-grid' });

      function draw() {
        if (!el.isConnected) { redraw = null; return; }
        const n = Object.keys(state.unlocked).length;
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '🏆 Badges'), h('div', { class: 'big' }, `${n}/${BADGES.length}`)),
          h('div', { class: 'card' }, h('h3', {}, '🖱️ Buttons clicked'), h('div', { class: 'big' }, state.clicks.toLocaleString())),
          h('div', { class: 'card' }, h('h3', {}, '🧳 Modules visited'), h('div', { class: 'big' }, `${visitedModules()}/${moduleIds().length}`)));
        grid.replaceChildren(...BADGES.map((b) => {
          const got = state.unlocked[b.id];
          const g = b.progress ? goalOf(b) : 0;
          const p = b.progress ? Math.min(g, b.progress()) : 0;
          return h('div', { class: `card ach-badge ${got ? 'ach-got' : 'ach-locked'}`, role: 'group', 'aria-label': `${b.name}: ${got ? 'unlocked' : 'locked'}` },
            h('div', { class: 'ach-ico', 'aria-hidden': 'true' }, got ? b.emoji : '🔒'),
            h('div', { style: { fontWeight: '800', marginTop: '6px', wordBreak: 'break-word' } }, `${got ? '' : '🔒 '}${b.name}`.replace('🔒 ', got ? '' : '')),
            h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, b.hint),
            !got && g > 1 ? h('div', {},
              h('div', { class: 'ach-bar', role: 'progressbar', 'aria-label': `${b.name} progress`, 'aria-valuemin': '0', 'aria-valuemax': String(g), 'aria-valuenow': String(p) },
                h('div', { style: { width: `${g ? (p / g) * 100 : 0}%` } })),
              h('div', { class: 'muted', style: { fontSize: '11px', marginTop: '4px' } }, `${p.toLocaleString()} / ${g.toLocaleString()}`)) : null,
            got ? h('div', { style: { fontSize: '11px', marginTop: '6px', color: '#FFB06D' } }, `Unlocked ${new Date(got).toLocaleDateString()}`) : null);
        }));
      }
      redraw = draw;

      const reset = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!confirm('Reset all badges and click counts? Your trophies will be melted down.')) return;
        state = { unlocked: {}, clicks: 0, clickedIn: [], visited: ['achievements'] };
        save(); toast('Trophy case emptied'); draw();
      } }, 'Reset trophies');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between' } },
          h('span', { class: 'muted' }, 'Unlock badges by using the app. Every click counts (literally). Saved only in this browser.'),
          reset),
        stats,
        grid,
      );
      check();
      draw();
    },
  });
})();
