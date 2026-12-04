// Remote Work Bingo: a 5x5 card of video-call moments ("You're on mute", "Dog barks", "Frozen face"…)
// with a free center square. Tap squares during a call; completed rows, columns or diagonals shout BINGO.
// The current card lives under a meta key; wins go to the "callbingo" store (local only):
//   { words: [text], lineCount }. Emits "remotebingo:won".
(() => {
  const KEY = 'saasfactory-meta.remoteBingoCard'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const SIZE = 5, CENTER = 12;
  const WORDS = [
    "You're on mute", 'Can you see my screen?', 'Dog barks', 'Frozen face', 'Can everyone hear me?',
    'Sorry, you go ahead', 'Kid walks in', 'Cat on the keyboard', 'Doorbell rings', 'Echo… echo… echo',
    '"I think you froze"', 'Someone joins late', 'Wrong screen shared', 'Notifications visible', '"Let me share again"',
    'Camera off all call', 'Bad Wi-Fi apology', 'Someone eating loudly', 'Awkward silence', '"Hello? Hello?"',
    'Virtual background glitch', 'Laundry in the back', '"We\'re a minute over"', 'Two people talk at once', 'Leaves without saying bye',
    '"Can you repeat that?"', 'Robot voice', 'Typing while unmuted', 'Pajama bottoms suspected', 'Delivery at the door',
    'Mic feedback squeal', 'Lawnmower outside', '"Let\'s take this offline"', 'Someone in a car', 'Ceiling-cam angle',
    'Kettle whistles', '"Sorry, I was on mute"', 'Hand-raise ignored', 'Breakout room chaos', '"Is it recording?"',
  ];
  const FREE = 'FREE: camera off 🙈';
  const CHEERS = ['Unmute yourself and yell it!', 'Your bandwidth has been noticed.', 'Achievement unlocked: Zoom veteran.', 'Mute-ual respect earned.', 'Please hold for applause (it may lag).'];
  const LINES = (() => {
    const l = [];
    for (let r = 0; r < SIZE; r++) l.push([0, 1, 2, 3, 4].map((c) => r * SIZE + c));
    for (let c = 0; c < SIZE; c++) l.push([0, 1, 2, 3, 4].map((r) => r * SIZE + c));
    l.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
    return l;
  })();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

  function newCard() {
    const words = shuffle(WORDS).slice(0, 24);
    words.splice(CENTER, 0, FREE);
    const marked = Array(25).fill(false); marked[CENTER] = true;
    return { words, marked, lines: [] };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.words) && s.words.length === 25 && Array.isArray(s.marked) && s.marked.length === 25) {
        const marked = s.marked.map(Boolean); marked[CENTER] = true;
        return { words: s.words.map(String), marked, lines: Array.isArray(s.lines) ? s.lines.filter((n) => Number.isInteger(n) && n >= 0 && n < LINES.length) : [] };
      }
    } catch { /* corrupt */ }
    return null;
  }
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } };

  const css = document.createElement('style');
  css.textContent = `
    .rb-card { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; max-width: 560px; margin: 0 auto; }
    .rb-head { text-align: center; font-weight: 900; font-size: clamp(18px, 5vw, 26px); color: #7dd3fc; }
    .rb-sq { aspect-ratio: 1; min-width: 0; padding: 4px; border-radius: 10px; border: 1px solid #2b2e3a; background: #0f1016; color: #ddd; font: 700 clamp(9px, 2.5vw, 13px)/1.15 system-ui, sans-serif; cursor: pointer; overflow-wrap: anywhere; hyphens: auto; display: flex; align-items: center; justify-content: center; text-align: center; transition: transform .1s, background .15s; }
    .rb-sq:hover { border-color: #7dd3fc; }
    .rb-sq:active { transform: scale(.95); }
    .rb-sq[aria-pressed="true"] { background: linear-gradient(135deg, #7dd3fc, #c084fc); color: #111; border-color: transparent; }
    .rb-sq.rb-win { box-shadow: 0 0 0 3px #5fd38d; }
    .rb-sq.rb-free { cursor: default; }
    .rb-banner { text-align: center; margin: 0 0 12px; padding: 14px; border-radius: 14px; border: 2px solid #5fd38d; background: #102016; animation: rb-pop .4s ease-out; }
    .rb-banner b { display: block; font-size: 28px; font-weight: 900; color: #5fd38d; }
    @keyframes rb-pop { 0% { transform: scale(.8); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
    @media (prefers-reduced-motion: reduce) { .rb-banner { animation: none; } .rb-sq { transition: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'remotebingo', name: 'Remote Work Bingo', icon: '🎥', order: 46,
    render(el, { h, store, toast, emit }) {
      const wins = store('callbingo');
      let state = load() || newCard();
      save(state);

      const banner = h('div', { 'aria-live': 'assertive' });
      const grid = h('div', { class: 'rb-card', role: 'group', 'aria-label': 'Remote work bingo card' });
      const progress = h('p', { class: 'muted', style: { textAlign: 'center', margin: '10px 0 0' }, 'aria-live': 'polite' });
      const winsEl = h('div', { class: 'big' });
      const list = h('div', { class: 'list' });

      const complete = () => LINES.map((l, i) => (l.every((n) => state.marked[n]) ? i : -1)).filter((i) => i >= 0);

      function toggle(i) {
        if (i === CENTER) { toast('Free square: everyone has had their camera off at some point 🙈'); return; }
        state.marked[i] = !state.marked[i];
        const done = complete();
        const fresh = done.filter((l) => !state.lines.includes(l));
        state.lines = state.lines.filter((l) => done.includes(l)).concat(fresh);
        save(state);
        draw();
        if (fresh.length) {
          const words = LINES[fresh[0]].filter((n) => n !== CENTER).map((n) => state.words[n]);
          const rec = wins.add({ words, lineCount: fresh.length });
          emit('remotebingo:won', rec);
          banner.replaceChildren(h('div', { class: 'rb-banner', role: 'status' },
            h('b', {}, '🎉 BINGO!'),
            h('div', { style: { fontWeight: '700' } }, pick(CHEERS)),
            h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '6px', wordBreak: 'break-word' } }, words.join(' · '))));
          drawHistory();
          banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }

      function draw() {
        const winning = new Set(complete().flatMap((l) => LINES[l]));
        grid.replaceChildren(
          ...'BINGO'.split('').map((c) => h('div', { class: 'rb-head', 'aria-hidden': 'true' }, c)),
          ...state.words.map((w, i) => h('button', {
            type: 'button',
            class: `rb-sq${winning.has(i) ? ' rb-win' : ''}${i === CENTER ? ' rb-free' : ''}`,
            'aria-pressed': String(state.marked[i]),
            onclick: () => toggle(i),
          }, w)));
        const n = state.marked.filter(Boolean).length - 1;
        const lines = complete().length;
        progress.textContent = `${n} of 24 call moments spotted · ${lines} line${lines === 1 ? '' : 's'}`;
      }

      function drawHistory() {
        const all = wins.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        winsEl.textContent = String(all.length);
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No bingos yet. Join a call and keep your eyes open.')); return; }
        list.replaceChildren(...all.slice(0, 50).map((w) => h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('b', { style: { minWidth: '0', flex: '1' } }, '🎥 Call bingo'),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Delete this bingo', onclick: () => { wins.remove(w.id); toast('Bingo forgotten'); drawHistory(); } }, 'Delete')),
          Array.isArray(w.words) && w.words.length ? h('div', { style: { fontSize: '13px', marginTop: '4px', wordBreak: 'break-word' } }, w.words.join(' · ')) : null,
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, new Date(w.created).toLocaleString()))));
      }

      const newBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
        if (state.marked.filter(Boolean).length > 1 && !confirm('Deal a new card? Your marks on this one will be cleared.')) return;
        state = newCard(); save(state); banner.replaceChildren(); draw(); toast('Fresh card dealt. Unmute when ready.');
      } }, 'New card');
      const clearBtn = h('button', { class: 'btn line', type: 'button', onclick: () => {
        state.marked = state.marked.map((_, i) => i === CENTER); state.lines = []; save(state); banner.replaceChildren(); draw(); toast('Marks cleared');
      } }, 'Clear marks');

      el.append(
        h('p', { class: 'muted' }, 'Bingo for video calls. Tap a square when it happens: someone is on mute, a dog barks, a face freezes… Complete a row, column or diagonal to win.'),
        banner,
        h('div', { class: 'card' }, grid, progress,
          h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } }, newBtn, clearBtn)),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Call bingos won'), winsEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Call history'),
        list,
      );
      draw(); drawHistory();
    },
  });
})();
