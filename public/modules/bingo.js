// Buzzword Bingo: a 5x5 card of corporate buzzwords with a free center square.
// Tap squares during meetings; every completed row, column or diagonal shows a celebration
// and a (completely fake) promotion. The current card is kept under a meta key; promotions go
// to the "promotions" store (local only).
(() => {
  const KEY = 'saasfactory-meta.bingoCard'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const SIZE = 5, CENTER = 12;
  const WORDS = ['Synergy', 'Circle back', 'Low-hanging fruit', 'Move the needle', 'Deep dive', 'Take it offline', 'Bandwidth', 'Paradigm shift',
    'Leverage', 'Touch base', 'Win-win', 'Pivot', 'Disrupt', 'Holistic', 'Scalable', 'North star', 'Deliverables', 'Stakeholders',
    'Double-click', 'Boil the ocean', 'Action item', 'Quick win', 'Value add', 'Game changer', 'Best practice', 'Thought leader',
    'Alignment', 'Ecosystem', 'Learnings', 'Ping me', 'Run it up the flagpole', 'Out of the box', 'Next steps', 'Going forward',
    'Empower', 'Agile', 'KPI', 'Blue sky thinking', 'Granular', 'Bake it in', 'Mission-critical', 'Ideate', 'Can you see my screen?',
    'You\'re on mute', 'Let\'s park that', 'At the end of the day', 'Open the kimono… no', 'Hard stop', 'Level set', 'Swim lanes'];
  const LINES = (() => {
    const l = [];
    for (let r = 0; r < SIZE; r++) l.push([0, 1, 2, 3, 4].map((c) => r * SIZE + c));
    for (let c = 0; c < SIZE; c++) l.push([0, 1, 2, 3, 4].map((r) => r * SIZE + c));
    l.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
    return l;
  })();
  const LADDER = ['Junior', 'Associate', 'Senior', 'Lead', 'Principal', 'Head of', 'Director of', 'Senior Director of', 'VP of', 'Senior VP of', 'Executive VP of', 'Chief', 'Galactic Overlord of'];
  const AREAS = ['Synergy', 'Paradigm', 'Vibes', 'Stakeholder', 'Bandwidth', 'Alignment', 'Thought Leadership', 'Low-Hanging Fruit', 'Circle-Back', 'Disruption', 'Deliverable', 'Pivot', 'Ecosystem'];
  const ROLES = ['Enablement', 'Operations', 'Strategy', 'Evangelism', 'Optimization', 'Excellence', 'Orchestration', 'Innovation', 'Wrangling', 'Facilitation'];
  const PERKS = ['A slightly bigger monitor', 'A desk near the window (eventually)', 'Unlimited kombucha', 'Your name on a lanyard', 'A pay raise of exactly $0', 'A standing desk that does not stand', 'One (1) extra pizza slice on Fridays', 'Access to the good stapler', 'A ceremonial hard hat', 'A LinkedIn badge nobody asked for'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

  function newCard() {
    const words = shuffle(WORDS).slice(0, 24);
    words.splice(CENTER, 0, 'FREE ☕');
    const marked = Array(25).fill(false); marked[CENTER] = true;
    return { words, marked, lines: [] };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.words) && s.words.length === 25 && Array.isArray(s.marked) && s.marked.length === 25) {
        return { words: s.words.map(String), marked: s.marked.map(Boolean), lines: Array.isArray(s.lines) ? s.lines.filter((n) => Number.isInteger(n) && n >= 0 && n < LINES.length) : [] };
      }
    } catch { /* corrupt */ }
    return null;
  }
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } };

  const css = document.createElement('style');
  css.textContent = `
    .bg-card { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; max-width: 560px; margin: 0 auto; }
    .bg-head { text-align: center; font-weight: 900; font-size: clamp(18px, 5vw, 26px); background: linear-gradient(90deg, #FF7369, #FFB06D); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .bg-sq { aspect-ratio: 1; min-width: 0; padding: 4px; border-radius: 10px; border: 1px solid #2b2e3a; background: #0f1016; color: #ddd; font: 700 clamp(10px, 2.6vw, 14px)/1.15 system-ui, sans-serif; cursor: pointer; overflow-wrap: anywhere; hyphens: auto; display: flex; align-items: center; justify-content: center; text-align: center; transition: transform .1s, background .15s; }
    .bg-sq:hover { border-color: #FFB06D; }
    .bg-sq:active { transform: scale(.95); }
    .bg-sq[aria-pressed="true"] { background: linear-gradient(135deg, #FF7369, #FFB06D); color: #111; border-color: transparent; }
    .bg-sq.bg-win { box-shadow: 0 0 0 3px #5fd38d; }
    .bg-sq.bg-free { cursor: default; }
    .bg-over { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,.7); display: flex; align-items: center; justify-content: center; padding: 16px; overflow: hidden; }
    .bg-box { position: relative; z-index: 2; max-width: 420px; width: 100%; text-align: center; background: #14161d; border: 2px solid #FFB06D; border-radius: 18px; padding: 22px 18px; animation: bg-pop .4s ease-out; }
    .bg-conf { position: absolute; top: -40px; font-size: 24px; z-index: 1; animation: bg-fall linear forwards; pointer-events: none; }
    @keyframes bg-pop { 0% { transform: scale(.6); opacity: 0 } 70% { transform: scale(1.05) } 100% { transform: scale(1); opacity: 1 } }
    @keyframes bg-fall { to { transform: translateY(110vh) rotate(720deg); } }
    @media (prefers-reduced-motion: reduce) { .bg-box { animation: none; } .bg-conf { display: none; } .bg-sq { transition: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'bingo', name: 'Buzzword Bingo', icon: '🎯', order: 45,
    render(el, { h, store, toast, emit }) {
      const promos = store('promotions');
      let state = load() || newCard();
      save(state);

      const grid = h('div', { class: 'bg-card', role: 'group', 'aria-label': 'Bingo card' });
      const progress = h('p', { class: 'muted', style: { textAlign: 'center', margin: '10px 0 0' }, 'aria-live': 'polite' });
      const list = h('div', { class: 'list' });
      const rankEl = h('div', { class: 'big', style: { fontSize: '20px', wordBreak: 'break-word' } });
      const winsEl = h('div', { class: 'big' });

      const complete = () => LINES.map((l, i) => (l.every((n) => state.marked[n]) ? i : -1)).filter((i) => i >= 0);

      function promotion() {
        const n = promos.all().length;
        const level = LADDER[Math.min(LADDER.length - 1, n)];
        return { title: `${level} ${pick(AREAS)} ${pick(ROLES)}`, perk: pick(PERKS) };
      }

      function celebrate(rec, lineWords) {
        const prev = document.activeElement;
        const close = () => { over.remove(); document.removeEventListener('keydown', onKey); if (prev && prev.isConnected) prev.focus(); };
        const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); if (e.key === 'Escape') close(); } };
        const btn = h('button', { class: 'btn', type: 'button', onclick: close }, 'Accept promotion 🤝');
        const over = h('div', { class: 'bg-over', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bg-dlg-title', onclick: (e) => { if (e.target === over) close(); } },
          h('div', { class: 'bg-box' },
            h('div', { 'aria-hidden': 'true', style: { fontSize: '56px', lineHeight: '1' } }, '🎉'),
            h('h2', { id: 'bg-dlg-title', style: { margin: '8px 0 4px', fontSize: '30px', fontWeight: '900' } }, 'BINGO!'),
            h('p', { class: 'muted', style: { margin: '0 0 12px', fontSize: '13px', wordBreak: 'break-word' } }, lineWords.join(' · ')),
            h('p', { style: { margin: '0' } }, 'Congratulations, you have been promoted to'),
            h('p', { style: { margin: '6px 0', fontSize: '20px', fontWeight: '900', color: '#FFB06D', wordBreak: 'break-word' } }, rec.title),
            h('p', { class: 'muted', style: { margin: '0 0 16px', fontSize: '13px' } }, `Effective immediately. Perk: ${rec.perk}. (Not a real promotion.)`),
            btn));
        const bits = ['🎉', '🎊', '✨', '💼', '📈', '🥳', '⭐'];
        for (let i = 0; i < 40; i++) {
          over.append(h('span', { class: 'bg-conf', 'aria-hidden': 'true', style: { left: `${Math.random() * 100}%`, animationDuration: `${2 + Math.random() * 2.5}s`, animationDelay: `${Math.random() * 0.8}s` } }, pick(bits)));
        }
        document.body.append(over);
        document.addEventListener('keydown', onKey);
        btn.focus();
      }

      function toggle(i) {
        if (i === CENTER) { toast('The free square is always yours ☕'); return; }
        state.marked[i] = !state.marked[i];
        const done = complete();
        const fresh = done.filter((l) => !state.lines.includes(l));
        state.lines = state.lines.filter((l) => done.includes(l)).concat(fresh);
        save(state);
        draw();
        if (fresh.length) {
          const words = LINES[fresh[0]].filter((n) => n !== CENTER).map((n) => state.words[n]);
          let rec = null;
          fresh.forEach(() => { const p = promotion(); rec = promos.add({ title: p.title, perk: p.perk, words }); });
          emit('bingo:won', rec);
          drawCareer();
          celebrate(rec, words);
        }
      }

      function draw() {
        const winning = new Set(complete().flatMap((l) => LINES[l]));
        grid.replaceChildren(
          ...'BINGO'.split('').map((c) => h('div', { class: 'bg-head', 'aria-hidden': 'true' }, c)),
          ...state.words.map((w, i) => h('button', {
            type: 'button',
            class: `bg-sq${winning.has(i) ? ' bg-win' : ''}${i === CENTER ? ' bg-free' : ''}`,
            'aria-pressed': String(state.marked[i]),
            onclick: () => toggle(i),
          }, w)));
        const n = state.marked.filter(Boolean).length - 1;
        const lines = complete().length;
        progress.textContent = `${n} of 24 buzzwords heard · ${lines} line${lines === 1 ? '' : 's'}`;
      }

      function drawCareer() {
        const all = promos.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        winsEl.textContent = String(all.length);
        rankEl.textContent = all.length ? all[0].title : 'Unpaid Intern';
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No promotions yet. Complete a line to climb the ladder.')); return; }
        list.replaceChildren(...all.map((p) => h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `📈 ${p.title || 'Mystery title'}`),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete promotion ${p.title || ''}`, onclick: () => { promos.remove(p.id); toast('Demoted. Ouch.'); drawCareer(); } }, 'Delete')),
          p.perk ? h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } }, `Perk: ${p.perk}`) : null,
          Array.isArray(p.words) && p.words.length ? h('div', { style: { fontSize: '13px', marginTop: '4px', wordBreak: 'break-word' } }, `Earned with: ${p.words.join(' · ')}`) : null,
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, new Date(p.created).toLocaleString()))));
      }

      const newBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
        if (state.marked.filter(Boolean).length > 1 && !confirm('Deal a new card? Your marks on this one will be cleared.')) return;
        state = newCard(); save(state); draw(); toast('Fresh card dealt. Good luck in there.');
      } }, 'New card');
      const clearBtn = h('button', { class: 'btn line', type: 'button', onclick: () => {
        state.marked = state.marked.map((_, i) => i === CENTER); state.lines = []; save(state); draw(); toast('Marks cleared');
      } }, 'Clear marks');

      el.append(
        h('p', { class: 'muted' }, 'Tap a square every time someone says it in a meeting. Complete a row, column or diagonal to get promoted. (Fake promotions, just for fun.)'),
        h('div', { class: 'card' }, grid, progress,
          h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } }, newBtn, clearBtn)),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Current title'), rankEl),
          h('div', { class: 'card' }, h('h3', {}, 'Promotions'), winsEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Career history'),
        list,
      );
      draw(); drawCareer();
    },
  });
})();
