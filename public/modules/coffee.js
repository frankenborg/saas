// Integrations: a simulated connection to the office coffee machine (DEMO, nothing real is connected).
// Machine state (beans, water, current brew) lives under a meta key; finished brews go to the "brews" store (local only).
// Emits "coffee:brewed" with the saved brew record.
(() => {
  const KEY = 'saasfactory-meta.coffeeMachine'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const DRINKS = [
    { id: 'espresso', label: 'Espresso', emoji: '☕', beans: 9, water: 4, secs: 6 },
    { id: 'americano', label: 'Americano', emoji: '🫖', beans: 9, water: 15, secs: 8 },
    { id: 'cappuccino', label: 'Cappuccino', emoji: '🥛', beans: 9, water: 8, secs: 10 },
    { id: 'meeting', label: 'Meeting-strength (triple shot)', emoji: '⚡', beans: 25, water: 6, secs: 12 },
  ];
  const STEPS = ['Authenticating with the BrewOS cloud…', 'Uploading your coffee preferences to the cloud…', 'Waiting for the cloud to download them again…',
    'Grinding beans (locally, sadly)…', 'Heating water to exactly 93 °C…', 'Extracting…', 'Syncing crema to the blockchain…'];
  const DEFAULT = { connected: true, beans: 72, water: 60, cups: 0, brewing: null };
  const clamp = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch { s = null; }
    if (!s || typeof s !== 'object') return { ...DEFAULT };
    const b = s.brewing && DRINKS.some((d) => d.id === s.brewing.drink) && Number.isFinite(Number(s.brewing.startedAt))
      ? { drink: s.brewing.drink, startedAt: Number(s.brewing.startedAt) } : null;
    return { connected: s.connected !== false, beans: clamp(s.beans, 0, 100, 72), water: clamp(s.water, 0, 100, 60), cups: Math.round(clamp(s.cups, 0, 1e9, 0)), brewing: b };
  }
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } };
  const drinkOf = (id) => DRINKS.find((d) => d.id === id) || DRINKS[0];

  Factory.register({
    id: 'integrations', name: 'Integrations', icon: '🔌', order: 60,
    render(el, { h, store, toast, emit }) {
      const brews = store('brews');
      let state = load();

      const statusPill = h('span', { class: 'pill' });
      const meter = (label) => {
        const fill = h('div', { style: { height: '100%', width: '0%', transition: 'width .3s' } });
        const num = h('span', { style: { fontWeight: '800', fontVariantNumeric: 'tabular-nums' } });
        const bar = h('div', { role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', style: { height: '10px', borderRadius: '99px', background: '#1f2130', overflow: 'hidden', marginTop: '6px' } }, fill);
        return {
          el: h('div', {}, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'muted', style: { fontSize: '13px' } }, label), num), bar),
          set(v) {
            const p = Math.round(v); num.textContent = `${p}%`; fill.style.width = `${p}%`;
            fill.style.background = p < 15 ? '#FF7369' : p < 35 ? '#FFB06D' : '#5fd38d';
            bar.setAttribute('aria-valuenow', String(p));
          },
        };
      };
      const beansM = meter('🫘 Bean level');
      const waterM = meter('💧 Water tank');
      const cupsEl = h('div', { class: 'big' });
      const totalEl = h('div', { class: 'big' });

      const drinkSel = h('select', { id: 'cf-drink' }, ...DRINKS.map((d) => h('option', { value: d.id }, `${d.emoji} ${d.label}`)));
      const brewBtn = h('button', { class: 'btn', type: 'button', onclick: brew }, '☁️ Brew from the cloud');
      const connBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (state.brewing) { toast('Not while it is brewing. Have some respect.'); return; }
        state.connected = !state.connected; save(state);
        toast(state.connected ? '🔌 Reconnected to the (pretend) machine' : '📴 Machine disconnected');
        draw();
      } });
      const refillBeans = h('button', { class: 'btn line sm', type: 'button', onclick: () => { state.beans = 100; save(state); toast('🫘 Beans topped up'); draw(); } }, 'Refill beans');
      const refillWater = h('button', { class: 'btn line sm', type: 'button', onclick: () => { state.water = 100; save(state); toast('💧 Water tank filled'); draw(); } }, 'Refill water');

      const progFill = h('div', { style: { height: '100%', width: '0%', background: 'linear-gradient(90deg, #FF7369, #FFB06D)' } });
      const progBar = h('div', { role: 'progressbar', 'aria-label': 'Brewing progress', 'aria-valuemin': '0', 'aria-valuemax': '100', style: { height: '12px', borderRadius: '99px', background: '#1f2130', overflow: 'hidden' } }, progFill);
      const stepEl = h('p', { 'aria-live': 'polite', style: { margin: '8px 0 0', fontStyle: 'italic', color: '#FFB06D' } });
      const progBox = h('div', { style: { marginTop: '14px', display: 'none' } }, progBar, stepEl);
      const list = h('div', { class: 'list' });

      function status() {
        if (!state.connected) return ['📴 Offline', '#8b8d9a'];
        if (state.brewing) return ['☕ Brewing', '#FFB06D'];
        if (state.beans < 9) return ['🫘 Needs beans', '#FF7369'];
        if (state.water < 4) return ['💧 Needs water', '#FF7369'];
        return ['🟢 Ready', '#5fd38d'];
      }

      function brew() {
        if (!state.connected) { toast('Machine offline. Have you tried turning it off and on again?'); return; }
        if (state.brewing) { toast('Already brewing. Patience is a KPI.'); return; }
        const d = drinkOf(drinkSel.value);
        if (state.beans < d.beans) { toast('Not enough beans. Refill them first.'); return; }
        if (state.water < d.water) { toast('Not enough water. Refill the tank first.'); return; }
        state.beans = Math.max(0, state.beans - d.beans);
        state.water = Math.max(0, state.water - d.water);
        state.brewing = { drink: d.id, startedAt: Date.now() };
        save(state);
        toast(`☁️ Brew request sent: ${d.label}`);
        draw();
      }

      function finishIfDone() {
        if (!state.brewing) return;
        const d = drinkOf(state.brewing.drink);
        if (Date.now() - state.brewing.startedAt < d.secs * 1000) return;
        state.brewing = null; state.cups += 1; save(state);
        const rec = brews.add({ drink: d.label, emoji: d.emoji, demo: true });
        emit('coffee:brewed', rec);
        toast(`${d.emoji} ${d.label} ready! (Imaginary, but still hot.)`);
        draw(); drawHistory();
      }

      function drawProgress() {
        if (!state.brewing) { progBox.style.display = 'none'; stepEl.textContent = ''; return; }
        const d = drinkOf(state.brewing.drink);
        const f = Math.min(1, (Date.now() - state.brewing.startedAt) / (d.secs * 1000));
        progBox.style.display = 'block';
        progFill.style.width = `${Math.round(f * 100)}%`;
        progBar.setAttribute('aria-valuenow', String(Math.round(f * 100)));
        const step = `${d.emoji} ${STEPS[Math.min(STEPS.length - 1, Math.floor(f * STEPS.length))]}`;
        if (stepEl.textContent !== step) stepEl.textContent = step;
      }

      function draw() {
        const [label, color] = status();
        statusPill.textContent = label;
        statusPill.style.color = color; statusPill.style.borderColor = color;
        beansM.set(state.beans); waterM.set(state.water);
        cupsEl.textContent = String(state.cups);
        connBtn.textContent = state.connected ? 'Disconnect' : 'Reconnect';
        brewBtn.disabled = !state.connected || !!state.brewing;
        brewBtn.style.opacity = brewBtn.disabled ? '.5' : '1';
        drawProgress();
      }

      function drawHistory() {
        const all = brews.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        totalEl.textContent = String(all.length);
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No cloud brews yet. Press "Brew from the cloud" above.')); return; }
        list.replaceChildren(...all.slice(0, 50).map((b) => h('div', { class: 'card', style: { padding: '12px' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `${b.emoji || '☕'} ${b.drink || 'Coffee'}`),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete brew ${b.drink || ''}`, onclick: () => { brews.remove(b.id); toast('Brew forgotten'); drawHistory(); } }, 'Delete')),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, new Date(b.created).toLocaleString()))));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Connect the app to things in the office. (Nothing real is connected yet.)'),
          h('span', { class: 'pill demo' }, 'Demo · simulated')),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('div', { style: { fontSize: '18px', fontWeight: '800' } }, '☕ Office coffee machine'),
              h('div', { class: 'muted', style: { fontSize: '13px' } }, 'BeanCounter 9000 · Firmware 0.0.1-beta · Kitchen, 2nd floor (pretend)')),
            statusPill),
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginTop: '14px' } },
            beansM.el, waterM.el),
          h('div', { class: 'row', style: { marginTop: '12px' } }, refillBeans, refillWater, connBtn),
          h('label', { for: 'cf-drink' }, 'Drink'), drinkSel,
          h('div', { class: 'row', style: { marginTop: '12px' } }, brewBtn),
          progBox,
          h('p', { class: 'muted', style: { fontSize: '12px', margin: '12px 0 0' } }, 'This is a simulation: no real machine is contacted and no coffee will appear. Please walk to the kitchen.')),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Cups brewed (all time)'), cupsEl),
          h('div', { class: 'card' }, h('h3', {}, 'Brews in history'), totalEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Brew history'),
        list,
      );

      draw(); drawHistory(); finishIfDone();
      const timer = setInterval(() => {
        if (!el.isConnected || !el.contains(progBox)) { clearInterval(timer); return; }
        if (state.brewing) { drawProgress(); finishIfDone(); }
      }, 250);
    },
  });
})();
