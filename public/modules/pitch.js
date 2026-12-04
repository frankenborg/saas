// Elevator Pitch: practice reading a randomly generated startup pitch aloud in exactly 30 seconds.
// When the time is up, your "charisma" is rated (completely at random). Ratings go to the
// "pitches" store (local only): { company, pitch, score, verdict, traits: [[label, n]] }. Emits "pitch:rated".
(() => {
  const SECONDS = 30;
  const A = ['Synerg', 'Pivo', 'Blok', 'Zap', 'Vibe', 'Lumi', 'Quan', 'Hyp', 'Snack', 'Floof', 'Drift', 'Nimb'];
  const B = ['ly', 'ify', 'io', 'tron', 'hub', 'stack', 'loop', 'verse', 'mate', 'flow'];
  const LIKE = ['Uber', 'Netflix', 'Tinder', 'Airbnb', 'Spotify', 'LinkedIn', 'a smart fridge', 'a group chat'];
  const FOR = ['houseplants', 'office goats', 'left socks', 'staplers', 'retired pirates', 'meeting rooms', 'lost umbrellas', 'cats who run companies', 'anxious invoices', 'fax machines'];
  const PROBLEM = ['nobody knows who took the last coffee', 'meetings run 47 minutes too long', 'invoices feel deeply lonely', 'houseplants still have no LinkedIn',
    'someone says "can you see my screen?" every 4 seconds', 'the office printer is plotting something', 'Mondays keep happening'];
  const TECH = ['AI', 'the blockchain', 'quantum vibes', 'one very large spreadsheet', 'carrier pigeons', 'machine learning (we learn, the machine watches)', 'a cloud, but fluffier'];
  const TRACTION = ['three users (two are my mum)', 'a waitlist of 40,000 bots', '$12 in annual recurring revenue', 'the support of a very enthusiastic goat',
    'a logo and a hoodie', 'a 400% growth rate, from one user to four', 'a LinkedIn post with 9 likes'];
  const ASK = ['a $2M seed round', 'a warm intro to literally anyone', 'one (1) high-five', 'your parking spot', 'a $40M Series Vibes', 'five more minutes of your time'];
  const CLOSERS = ['Any questions? No? Great.', 'We are the future. Probably.', 'Ding! That is my floor.', 'Let\'s circle back. Forever.'];
  const TRAITS = ['Eye contact', 'Hand gestures', 'Synergy', 'Confidence', 'Dramatic pauses', 'Buzzword density', 'Elevator etiquette'];
  const BANDS = [
    [90, 'Unicorn energy', '🦄', '#c084fc'],
    [70, 'Investors are reaching for their wallets', '💸', '#5fd38d'],
    [50, 'Solid. Slightly sweaty.', '😅', '#7dd3fc'],
    [30, 'The elevator doors closed mid-sentence', '🚪', '#FFB06D'],
    [0, 'The investor took the stairs', '🪜', '#FF7369'],
  ];
  const COMMENTS = ['You said "synergy" with real conviction.', 'Your hands were doing a lot. Possibly semaphore.', 'Strong pause after "blockchain". Chilling.',
    'The goat in the back row was moved to tears.', 'You made eye contact with the elevator buttons. Bold.', 'Investors detected 3% fear and 97% vibes.',
    'Your voice cracked on "Series A". Relatable.', 'Charisma level: motivational poster.', 'You blinked exactly as often as a CEO should.'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const bandOf = (n) => BANDS.find((b) => n >= b[0]) || BANDS[BANDS.length - 1];

  function generate() {
    const company = `${pick(A)}${pick(B)}`;
    const lines = [
      `Hi! We're ${company}: ${pick(LIKE)}, but for ${pick(FOR)}.`,
      `Every single day, ${pick(PROBLEM)}.`,
      `We fix that with ${pick(TECH)}.`,
      `So far we have ${pick(TRACTION)}.`,
      `We're raising ${pick(ASK)}. ${pick(CLOSERS)}`,
    ];
    return { company, text: lines.join(' ') };
  }

  const css = document.createElement('style');
  css.textContent = `
    .ep-pitch { font-size: clamp(17px, 4.4vw, 22px); line-height: 1.55; font-weight: 700; margin: 8px 0 0; word-break: break-word; }
    .ep-clock { font-size: clamp(44px, 14vw, 72px); font-weight: 900; text-align: center; font-variant-numeric: tabular-nums; line-height: 1; margin: 6px 0; }
    .ep-clock.ep-low { color: #FF7369; }
    .ep-bar { height: 10px; border-radius: 99px; background: #1f2130; overflow: hidden; }
    .ep-bar > div { height: 100%; width: 100%; background: linear-gradient(90deg, #FF7369, #FFB06D); }
    .ep-score { font-size: clamp(40px, 12vw, 60px); font-weight: 900; text-align: center; line-height: 1; }
    .ep-pop { animation: ep-pop .4s ease-out; }
    @keyframes ep-pop { 0% { transform: scale(.7); opacity: 0 } 70% { transform: scale(1.05) } 100% { transform: scale(1); opacity: 1 } }
    @media (prefers-reduced-motion: reduce) { .ep-pop { animation: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'pitch', name: 'Elevator Pitch', icon: '🛗', order: 46,
    render(el, { h, store, toast, emit }) {
      const pitches = store('pitches');
      let current = generate();
      let startedAt = null;
      let announced = new Set();
      let timer = null;

      const pitchEl = h('p', { class: 'ep-pitch' });
      const clock = h('div', { class: 'ep-clock', role: 'timer', 'aria-label': 'Seconds left' });
      const fill = h('div');
      const bar = h('div', { class: 'ep-bar', role: 'progressbar', 'aria-label': 'Time left', 'aria-valuemin': '0', 'aria-valuemax': String(SECONDS) }, fill);
      const live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
      const result = h('div', { 'aria-live': 'polite' });
      const newBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (startedAt) return;
        current = generate(); result.replaceChildren(); drawPitch(); toast('🎲 Fresh pitch generated');
      } }, '🎲 New pitch');
      const startBtn = h('button', { class: 'btn', type: 'button', onclick: () => (startedAt ? stop() : start()) });
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const list = h('div', { class: 'list' });

      function drawPitch() { pitchEl.textContent = current.text; }

      function drawClock() {
        const left = startedAt ? Math.max(0, SECONDS - (Date.now() - startedAt) / 1000) : SECONDS;
        const shown = Math.ceil(left);
        clock.textContent = `0:${String(shown).padStart(2, '0')}`;
        clock.classList.toggle('ep-low', !!startedAt && left <= 10);
        fill.style.width = `${(left / SECONDS) * 100}%`;
        bar.setAttribute('aria-valuenow', String(shown));
        startBtn.textContent = startedAt ? '⏹ Stop (no rating)' : '▶️ Start 30 seconds';
        newBtn.disabled = !!startedAt;
        newBtn.style.opacity = startedAt ? '.5' : '1';
        if (startedAt) {
          [20, 10, 5].forEach((s) => { if (shown <= s && !announced.has(s)) { announced.add(s); live.textContent = `${s} seconds left`; } });
          if (left <= 0) finish();
        }
      }

      function start() {
        startedAt = Date.now(); announced = new Set();
        result.replaceChildren();
        live.textContent = 'Go! Read the pitch aloud.';
        toast('🛗 Doors closing… GO!');
        clearInterval(timer);
        timer = setInterval(() => {
          if (!el.isConnected || !el.contains(clock)) { clearInterval(timer); startedAt = null; return; }
          drawClock();
        }, 200);
        drawClock();
      }

      function stop() {
        clearInterval(timer); startedAt = null; drawClock();
        live.textContent = 'Stopped.';
        toast('Elevator emergency stop. No rating this time.');
      }

      function finish() {
        clearInterval(timer); startedAt = null;
        const score = rand(1, 100);
        const [, verdict, emoji, color] = bandOf(score);
        const traits = TRAITS.slice().sort(() => Math.random() - 0.5).slice(0, 4).map((t) => [t, rand(1, 10)]);
        const comment = pick(COMMENTS);
        const rec = pitches.add({ company: current.company, pitch: current.text, score, verdict, comment, traits });
        emit('pitch:rated', rec);
        drawClock();
        live.textContent = `Time! Charisma ${score} out of 100: ${verdict}`;
        result.replaceChildren(h('div', { class: 'card ep-pop', style: { marginTop: '14px', borderColor: color } },
          h('h3', { style: { textAlign: 'center' } }, '✨ Charisma rating'),
          h('div', { class: 'ep-score', style: { color } }, `${score}`, h('span', { style: { fontSize: '20px', color: '#8b8d9a' } }, '/100')),
          h('p', { style: { textAlign: 'center', fontWeight: '800', margin: '8px 0 4px' } }, `${emoji} ${verdict}`),
          h('p', { class: 'muted', style: { textAlign: 'center', margin: '0 0 12px', fontStyle: 'italic' } }, comment),
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' } },
            ...traits.map(([t, n]) => h('div', {}, h('div', { class: 'muted', style: { fontSize: '12px' } }, t), h('div', { style: { fontWeight: '800' } }, `${n}/10`)))),
          h('p', { class: 'muted', style: { fontSize: '12px', textAlign: 'center', margin: '12px 0 0' } }, 'Rated by a highly scientific random number. Your actual charisma is fine.')));
        toast(`⏰ Time! Charisma: ${score}/100`);
        drawHistory();
      }

      function drawHistory() {
        const all = pitches.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        const scores = all.map((p) => Number(p.score) || 0);
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '🛗 Pitches given'), h('div', { class: 'big' }, String(all.length))),
          h('div', { class: 'card' }, h('h3', {}, '🏆 Best charisma'), h('div', { class: 'big' }, all.length ? String(Math.max(...scores)) : '—')),
          h('div', { class: 'card' }, h('h3', {}, '📊 Average'), h('div', { class: 'big' }, all.length ? String(Math.round(scores.reduce((s, n) => s + n, 0) / all.length)) : '—')));
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No pitches yet. Press Start and read aloud!')); return; }
        list.replaceChildren(...all.slice(0, 50).map((p) => {
          const color = bandOf(Number(p.score) || 0)[3];
          return h('div', { class: 'card', style: { borderLeft: `3px solid ${color}` } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, `🛗 ${p.company || 'Mystery startup'}`),
                h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, p.verdict || '')),
              h('span', { class: 'pill', style: { color, borderColor: color } }, `${Number(p.score) || 0}/100`)),
            p.pitch ? h('p', { style: { margin: '8px 0 0', fontSize: '14px', wordBreak: 'break-word' } }, p.pitch) : null,
            h('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '8px' } },
              h('span', { class: 'muted', style: { fontSize: '12px' } }, new Date(p.created).toLocaleString()),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete pitch ${p.company || ''}`, onclick: () => { pitches.remove(p.id); toast('Pitch forgotten'); drawHistory(); } }, 'Delete')));
        }));
      }

      el.append(
        h('p', { class: 'muted' }, 'You have exactly 30 seconds (one elevator ride) to read this pitch aloud. Then your charisma gets rated. Randomly. Just for fun.'),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('h3', { style: { margin: '0' } }, '🎤 Your pitch'), newBtn),
          pitchEl),
        h('div', { class: 'card', style: { marginTop: '12px' } },
          clock, bar,
          h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } }, startBtn),
          live),
        result,
        stats,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Pitch history'),
        list,
      );
      drawPitch(); drawClock(); drawHistory();
    },
  });
})();
