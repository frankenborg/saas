// Server Moods: a status page where each (entirely fake) server has a mood and a speech bubble.
// Moods are generated from the server name and the current 10-minute slot, so nothing needs saving.
// The database is always grumpy on weekends. A "pep talk" makes a server happy for 15 minutes;
// pep talks go to the "serverhugs" store (local only): { server, before }. Emits "servers:peptalk".
// Adds a Dashboard widget with the overall emotional status. Demo only: no real servers exist.
(() => {
  const SLOT = 10 * 60 * 1000;
  const HUG_MS = 15 * 60 * 1000;
  const SERVERS = [
    { id: 'database', name: 'database', emoji: '🗄️', role: 'Stores everything. Remembers everything. Forgives nothing.' },
    { id: 'cache', name: 'cache', emoji: '⚡', role: 'Fast, forgetful, proud of it.' },
    { id: 'loadbalancer', name: 'load-balancer', emoji: '⚖️', role: 'Mediates between servers who are not speaking.' },
    { id: 'auth', name: 'auth-service', emoji: '🔐', role: 'Asks everyone who they are. Existentially.' },
    { id: 'mailqueue', name: 'email-queue', emoji: '📬', role: 'Holds 40,000 newsletters nobody will open.' },
    { id: 'cron', name: 'cron-job', emoji: '⏰', role: 'Wakes up at 3 a.m. on purpose.' },
    { id: 'backup', name: 'backup-server', emoji: '💾', role: 'Keeps copies of your mistakes, just in case.' },
    { id: 'search', name: 'search-index', emoji: '🔎', role: 'Finds anything except what you meant.' },
    { id: 'printer', name: 'printer (honorary)', emoji: '🖨️', role: 'Not technically a server. Insists on being here.' },
  ];
  const MOODS = {
    happy: { label: 'Happy', emoji: '😄', color: '#5fd38d', status: 'Operational', bad: 0 },
    zen: { label: 'Zen', emoji: '🧘', color: '#7dd3fc', status: 'Operational (centered)', bad: 0 },
    tired: { label: 'Tired', emoji: '🥱', color: '#FFB06D', status: 'Degraded performance', bad: 1 },
    grumpy: { label: 'Grumpy', emoji: '😠', color: '#FF7369', status: 'Degraded attitude', bad: 1 },
    anxious: { label: 'Anxious', emoji: '😰', color: '#facc15', status: 'Partial outage (of confidence)', bad: 2 },
    burnout: { label: 'Burned out', emoji: '🫠', color: '#c084fc', status: 'Major outage (emotionally)', bad: 3 },
  };
  const WEIGHTS = [['happy', 4], ['zen', 2], ['tired', 3], ['grumpy', 2], ['anxious', 2], ['burnout', 1]];
  const GENERIC = {
    happy: ['Everything is fine! Genuinely! This is not sarcasm!', 'I processed a request in 2 ms and I am SO proud.', 'Great day to be a server. Love my rack.', 'Zero errors in the log. I checked twice.'],
    zen: ['I am one with the packets.', 'A request arrives. A response departs. Such is life.', 'I do not have bugs. I have opportunities.', 'Breathing in latency, breathing out throughput.'],
    tired: ['I have been up since the last deploy.', 'Can someone turn me off and on again? For a nap?', 'My fans are spinning but my heart is not.', 'Running on 3% CPU and pure spite.'],
    grumpy: ['Who deployed on a Friday? Show yourself.', 'Do not ping me. I mean it.', 'Another "quick" migration? Sure. Great.', 'I saw that stack trace. I know what you did.'],
    anxious: ['Is that a traffic spike or am I just imagining it?', 'What if the disk fills up? What if it already has?', 'Someone said "we should refactor" near me and I cannot stop thinking about it.', 'Did I close that connection? I think I did. Did I?'],
    burnout: ['I have nothing left to serve.', 'I returned a 503 and I felt nothing.', 'Please route my traffic somewhere else. Anywhere. The sea.', 'I am a teapot now. RFC 2324. Leave me alone.'],
  };
  const SPECIAL = {
    database: {
      grumpy: ['Please stop querying me on weekends.', 'SELECT * FROM my_patience; 0 rows returned.', 'Index your columns or lose my respect.'],
      tired: ['Another full table scan? At this hour?', 'I am vacuuming. Emotionally and literally.'],
      anxious: ['Did anyone test that backup? Asking for me.'],
      happy: ['Someone used a prepared statement today. I cried a little.'],
    },
    cache: {
      happy: ['Hit rate 99%! I remember EVERYTHING. Well, almost.'],
      anxious: ['Wait, what was I storing? Who are you?', 'They keep saying "invalidate the cache" and I take it personally.'],
      burnout: ['Evicting myself. Goodbye.'],
    },
    loadbalancer: {
      grumpy: ['Server 2 and server 3 are fighting again and I am in the middle.'],
      zen: ['I give equal love to every backend. Round robin, round heart.'],
      tired: ['Everybody wants to go to server 1. Nobody asks how server 1 feels.'],
    },
    auth: {
      anxious: ['Who are you? Who am I? Who is anyone?', 'Your token expired. So did my optimism.'],
      grumpy: ['Password "password123"? Really?', 'No, I will not "just let you in".'],
      zen: ['You are who you say you are. I believe in you.'],
    },
    mailqueue: {
      tired: ['47,203 messages waiting. They are all "Quick question".', 'Still sending last month\'s newsletter.'],
      burnout: ['I have seen too many reply-alls.'],
      happy: ['Inbox zero! (Mine, not yours.)'],
    },
    cron: {
      tired: ['Ran at 3:00 a.m. again. Nobody thanked me.', 'Every day at midnight. Every. Single. Day.'],
      zen: ['* * * * * — and yet, each minute is new.'],
      grumpy: ['Someone set me to run every second. I am filing a complaint.'],
    },
    backup: {
      anxious: ['Nobody has ever restored me. What if I am not enough?'],
      happy: ['I have copies of copies of copies. I feel so safe.'],
      zen: ['What is lost will be restored. Probably.'],
    },
    search: {
      grumpy: ['You searched for "that thing from the meeting". Be specific.'],
      happy: ['Found 1,204 results for "synergy". Living my best life.'],
      anxious: ['Did you mean...? No? Sorry. Sorry.'],
    },
    printer: {
      grumpy: ['PC LOAD LETTER. Figure it out.', 'Paper jam. Not sorry.'],
      happy: ['I printed a page! In color! On the first try!'],
      burnout: ['Out of toner. Out of hope.'],
    },
  };
  const WEEKEND = { database: 'Please stop querying me on weekends.' };
  const HUGGED = ['Thank you. Nobody ever asks how I am. 🥹', 'I feel seen. And monitored. Mostly seen.', 'Okay. Okay! I can handle a few more requests.', 'That pep talk dropped my latency by 40%.', 'I will tell the other servers you were nice to me.'];
  const BANNERS = [
    { max: 0, text: 'All systems emotionally operational', emoji: '🟢', color: '#5fd38d' },
    { max: 3, text: 'Minor feelings detected', emoji: '🟡', color: '#FFB06D' },
    { max: 7, text: 'Partial emotional outage', emoji: '🟠', color: '#FF7369' },
    { max: Infinity, text: 'Major meltdown in progress. Bring snacks.', emoji: '🔴', color: '#c084fc' },
  ];

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;

  function lastHug(hugs, id) {
    let best = null;
    for (const x of hugs) if (x.server === id && (!best || (x.created || 0) > (best.created || 0))) best = x;
    return best;
  }

  function moodOf(s, now, hugs) {
    const hug = lastHug(hugs, s.id);
    if (hug && now - (hug.created || 0) < HUG_MS) return { mood: 'happy', hugged: true, until: (hug.created || 0) + HUG_MS };
    const d = new Date(now);
    if (s.id === 'database' && isWeekend(d)) return { mood: 'grumpy', weekend: true };
    const r = rng(hash(`${s.id}|${Math.floor(now / SLOT)}`));
    const total = WEIGHTS.reduce((t, [, w]) => t + w, 0);
    let x = r() * total;
    for (const [m, w] of WEIGHTS) { x -= w; if (x < 0) return { mood: m }; }
    return { mood: 'happy' };
  }

  function lineOf(s, m, now, roll) {
    if (m.hugged) return pickR(rng(hash(`${s.id}|hug|${roll}`)), HUGGED);
    if (m.weekend && roll === 0) return WEEKEND[s.id];
    const pool = [...((SPECIAL[s.id] || {})[m.mood] || []), ...((SPECIAL[s.id] || {})[m.mood] || []), ...GENERIC[m.mood]];
    if (m.weekend) pool.unshift(WEEKEND[s.id]);
    return pickR(rng(hash(`${s.id}|${Math.floor(now / SLOT)}|${m.mood}|${roll}`)), pool);
  }

  function stats(s, now) {
    const r = rng(hash(`${s.id}|stats|${new Date(now).toDateString()}`));
    return { uptime: (97 + r() * 2.99).toFixed(2), ms: 3 + Math.floor(r() * 400) };
  }

  function overall(hugs, now) {
    const score = SERVERS.reduce((t, s) => t + MOODS[moodOf(s, now, hugs).mood].bad, 0);
    return BANNERS.find((b) => score <= b.max);
  }

  const css = document.createElement('style');
  css.textContent = `
    .sm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; margin-top: 16px; }
    .sm-bubble { position: relative; margin: 12px 0 4px; padding: 10px 12px; background: #f3f1ea; color: #1a1a1a; border-radius: 14px; font-weight: 600; font-size: 14px; word-break: break-word; }
    .sm-bubble::before { content: ""; position: absolute; top: -8px; left: 22px; border-left: 8px solid transparent; border-right: 8px solid transparent; border-bottom: 9px solid #f3f1ea; }
    .sm-face { font-size: 34px; line-height: 1; display: inline-block; }
    .sm-burnout .sm-face { animation: sm-melt 3s ease-in-out infinite; }
    .sm-anxious .sm-face { animation: sm-shiver .3s infinite; }
    @keyframes sm-melt { 0%,100% { transform: scaleY(1) } 50% { transform: scaleY(.85) translateY(3px) } }
    @keyframes sm-shiver { 0%,100% { transform: translateX(0) } 50% { transform: translateX(1px) } }
    .sm-dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }
    @media (prefers-reduced-motion: reduce) { .sm-face { animation: none !important; } }`;
  document.head.append(css);

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go, store } = ctx;
    const now = Date.now();
    const b = overall(store('serverhugs').all(), now);
    el.append(h('div', { class: 'card', style: { marginTop: '12px', borderColor: b.color } },
      h('h3', {}, '🖥️ Server moods'),
      h('div', { style: { fontWeight: '900', fontSize: '18px', color: b.color } }, `${b.emoji} ${b.text}`),
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn line sm', type: 'button', onclick: () => go('servermoods') }, 'Open status page'))));
  });

  Factory.register({
    id: 'servermoods', name: 'Server Moods', icon: '🖥️', order: 61,
    render(el, { h, store, toast, emit }) {
      const hugs = store('serverhugs');
      const rolls = new Map();
      const banner = h('div', { class: 'card', 'aria-live': 'polite' });
      const grid = h('div', { class: 'sm-grid' });
      const countEl = h('div', { class: 'big' });
      const updated = h('p', { class: 'muted', style: { fontSize: '12px', margin: '10px 0 0' } });

      function pep(s) {
        const now = Date.now();
        const before = moodOf(s, now, hugs.all());
        if (before.hugged) { toast(`${s.name} is still glowing from the last pep talk`); return; }
        const rec = hugs.add({ server: s.id, before: before.mood });
        emit('servers:peptalk', rec);
        rolls.set(s.id, 0);
        toast(`🤗 You told ${s.name} it is doing great`);
        draw();
      }

      function draw() {
        const now = Date.now();
        const all = hugs.all();
        const b = overall(all, now);
        banner.style.borderColor = b.color;
        banner.replaceChildren(
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('div', { style: { fontSize: '20px', fontWeight: '900', color: b.color, minWidth: '0' } }, `${b.emoji} ${b.text}`),
            h('span', { class: 'pill demo' }, 'Demo · fake servers')),
          h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } },
            isWeekend(new Date(now)) ? 'It is the weekend. The database would like a word.' : 'Moods are re-evaluated every 10 minutes. Feelings are not SLA-backed.'));
        countEl.textContent = String(all.length);
        updated.textContent = `Last checked ${new Date(now).toLocaleTimeString()}`;

        grid.replaceChildren(...SERVERS.map((s) => {
          const m = moodOf(s, now, all);
          const mo = MOODS[m.mood];
          const st = stats(s, now);
          const roll = rolls.get(s.id) || 0;
          const line = lineOf(s, m, now, roll);
          return h('section', { class: `card sm-${m.mood}`, 'aria-label': `${s.name}: ${mo.label}, ${mo.status}`, style: { borderLeft: `3px solid ${mo.color}` } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' } },
              h('div', { style: { minWidth: '0' } },
                h('div', { style: { fontWeight: '800', fontSize: '16px', wordBreak: 'break-word' } }, `${s.emoji} ${s.name}`),
                h('div', { class: 'muted', style: { fontSize: '12px' } }, s.role)),
              h('span', { class: 'sm-face', role: 'img', 'aria-label': mo.label }, mo.emoji)),
            h('p', { class: 'sm-bubble' }, `“${line}”`),
            h('div', { style: { fontSize: '13px', marginTop: '8px' } },
              h('span', { class: 'sm-dot', 'aria-hidden': 'true', style: { background: mo.color } }),
              h('b', { style: { color: mo.color } }, mo.label), ` · ${mo.status}`),
            h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } },
              `Uptime ${st.uptime}% · ${st.ms} ms · ${m.hugged ? `Feeling supported until ${new Date(m.until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'No recent pep talk'}`),
            h('div', { class: 'row', style: { marginTop: '10px' } },
              h('button', { class: 'btn sm', type: 'button', disabled: !!m.hugged, style: { opacity: m.hugged ? '.5' : '1' }, onclick: () => pep(s) }, m.hugged ? '🤗 Feeling better' : '🤗 Pep talk'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Ask ${s.name} again how it is doing`, onclick: () => { rolls.set(s.id, roll + 1); draw(); } }, '💬 Ask again')));
        }));
      }

      const clearBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        const all = hugs.all();
        if (!all.length) { toast('No pep talks to forget'); return; }
        if (!confirm('Forget all pep talks? The servers will go back to how they really feel.')) return;
        all.forEach((x) => hugs.remove(x.id)); toast('Pep talks forgotten. Brace yourself.'); draw();
      } }, 'Forget pep talks');

      el.append(
        h('p', { class: 'muted' }, 'The status page for how our (entirely imaginary) servers are feeling. Nothing real is monitored.'),
        banner,
        grid,
        updated,
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, '🤗 Pep talks given'), countEl,
            h('div', { class: 'row', style: { marginTop: '8px' } }, clearBtn))),
      );
      draw();
      const timer = setInterval(() => {
        if (!el.isConnected || !el.contains(grid)) { clearInterval(timer); return; }
        draw();
      }, 30000);
    },
  });
})();
