// Fax Machine: "send" any note (or a quick message) as a fax. Sending takes 10 seconds of screeching
// (text effects, optional synthesized sound) and about 30% of faxes arrive upside down.
// The send in progress lives under a meta key, so it survives navigation and reloads. Delivered faxes
// go to the "faxes" store (local only): { to, title, body, upsideDown }. Emits "fax:sent".
// Nothing is actually sent anywhere: it is a simulation.
(() => {
  const KEY = 'saasfactory-meta.faxSending'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const DURATION = 10000;
  const FLIP_CHANCE = 0.3;
  const SCREECH = ['EEEEEEE', 'KRRRRK', 'BWEEEEE', 'SKREEEE', 'DWEEDLE', 'PSHHHHH', 'BRRRRRT', 'KSSHHHH', 'WAAAOOO', 'BEEP', 'BOOP', 'GRRZZZT', 'WHEEEE', 'DOOT DOOT', 'KRRSHH'];
  const STEPS = ['📞 Dialing… (rotary, for authenticity)', '🤝 Handshake in progress', '🎚️ Negotiating baud rate: 9600… 4800… 2400…',
    '📠 Transmitting page 1 of 1', '🌀 Paper is going through some things', '📨 Waiting for the other machine to confirm'];
  const NUMBERS = ['+1 555 0100', '+1 555 0123', '+44 20 7946 0000', '+1 555 0199'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clip = (s, n) => String(s || '').slice(0, n);

  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Number.isFinite(Number(s.startedAt))) return { to: clip(s.to, 80), title: clip(s.title, 120), body: clip(s.body, 5000), startedAt: Number(s.startedAt) };
    } catch { /* corrupt */ }
    return null;
  };
  const save = (s) => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* blocked */ } };
  const screech = () => Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => pick(SCREECH)).join('-') + pick(['!', '!!', '…', '~~~']);

  // Optional synthesized screech (Web Audio, generated locally). Only starts from a button press.
  let audio = null;
  function startSound(secondsLeft) {
    stopSound();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      gain.gain.value = 0.04;
      osc.connect(gain); gain.connect(ctx.destination);
      const t0 = ctx.currentTime;
      const end = Math.max(0.5, secondsLeft);
      for (let t = 0; t < end; t += 0.18) osc.frequency.setValueAtTime(400 + Math.random() * 2600, t0 + t);
      osc.start(); osc.stop(t0 + end);
      audio = { ctx, osc };
      osc.onended = () => stopSound();
    } catch { audio = null; }
  }
  function stopSound() {
    if (!audio) return;
    try { audio.osc.stop(); } catch { /* already stopped */ }
    try { audio.ctx.close(); } catch { /* ignore */ }
    audio = null;
  }

  const css = document.createElement('style');
  css.textContent = `
    .fx-screen { margin-top: 14px; background: #0a120c; border: 1px solid #1f3a26; border-radius: 12px; padding: 12px; font-family: ui-monospace, "Courier New", monospace; color: #7dff9a; min-height: 64px; overflow: hidden; }
    .fx-screech { font-weight: 900; font-size: clamp(16px, 4.5vw, 24px); word-break: break-all; display: inline-block; }
    .fx-on .fx-screech { animation: fx-jitter .12s infinite; }
    @keyframes fx-jitter { 0% { transform: translate(0,0) skewX(0) } 25% { transform: translate(-2px,1px) skewX(-6deg) } 50% { transform: translate(2px,-1px) skewX(4deg) } 75% { transform: translate(-1px,-2px) skewX(-2deg) } 100% { transform: translate(1px,2px) skewX(6deg) } }
    .fx-bar { height: 10px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 10px; }
    .fx-bar > div { height: 100%; width: 0%; background: repeating-linear-gradient(90deg, #FF7369 0 10px, #FFB06D 10px 20px); }
    .fx-paper { background: #f3efe2; color: #222; font-family: ui-monospace, "Courier New", monospace; border-radius: 4px; padding: 14px; margin-top: 10px; text-shadow: 0 0 1px rgba(0,0,0,.45); box-shadow: inset 0 0 30px rgba(120,100,60,.18); transition: transform .5s; overflow-wrap: anywhere; }
    .fx-paper.fx-flip { transform: rotate(180deg); }
    .fx-paper hr { border: 0; border-top: 1px dashed #777; margin: 8px 0; }
    .fx-head { font-size: 11px; letter-spacing: .04em; color: #444; }
    @media (prefers-reduced-motion: reduce) { .fx-on .fx-screech { animation: none; } .fx-paper { transition: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'fax', name: 'Fax Machine', icon: '📠', order: 62,
    render(el, { h, store, toast, emit, go }) {
      const notes = store('notes');
      const faxes = store('faxes');
      let state = load();

      const source = h('select', { id: 'fx-src' });
      const custom = h('textarea', { id: 'fx-msg', maxlength: 5000, placeholder: 'Type a message to fax…' });
      const customWrap = h('div', {}, h('label', { for: 'fx-msg' }, 'Message'), custom);
      const to = h('input', { id: 'fx-to', maxlength: 80, placeholder: `e.g. Accounting, ${pick(NUMBERS)}` });
      const soundBox = h('input', { id: 'fx-sound', type: 'checkbox', style: { width: 'auto', margin: '0' } });
      const sendBtn = h('button', { class: 'btn', type: 'button', onclick: send }, '📠 Send fax');

      function drawSource() {
        const keep = source.value;
        const list = notes.all().slice().reverse();
        source.replaceChildren(
          ...list.map((n) => h('option', { value: n.id }, `📝 ${n.title || (n.body || '').slice(0, 40) || 'Untitled note'}`)),
          h('option', { value: '__custom' }, '✍️ Write a quick message'));
        source.value = [...source.options].some((o) => o.value === keep) ? keep : (list[0] ? list[0].id : '__custom');
        customWrap.style.display = source.value === '__custom' ? 'block' : 'none';
      }
      source.addEventListener('change', () => { customWrap.style.display = source.value === '__custom' ? 'block' : 'none'; });

      const screenEl = h('div', { class: 'fx-screen' });
      const screechEl = h('span', { class: 'fx-screech', 'aria-hidden': 'true' });
      const stepEl = h('div', { 'aria-live': 'polite', style: { fontSize: '13px', marginTop: '6px' } });
      const fill = h('div');
      const bar = h('div', { class: 'fx-bar', role: 'progressbar', 'aria-label': 'Fax transmission', 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill);
      screenEl.append(screechEl, stepEl, bar);
      const list = h('div', { class: 'list' });
      const countEl = h('div', { class: 'big' });
      const flipEl = h('div', { class: 'big' });

      function send() {
        if (state) { toast('The line is busy. It is literally screaming.'); return; }
        let title, body;
        if (source.value === '__custom') {
          body = custom.value.trim();
          title = 'Quick message';
          if (!body) { toast('Write something to fax first'); custom.focus(); return; }
        } else {
          const n = notes.get(source.value);
          if (!n) { toast('That note is gone. Pick another.'); drawSource(); return; }
          title = n.title || 'Untitled note'; body = n.body || '';
        }
        state = { to: clip(to.value.trim(), 80) || 'Whoever is near the fax machine', title: clip(title, 120), body: clip(body, 5000), startedAt: Date.now() };
        save(state);
        if (soundBox.checked) startSound(DURATION / 1000);
        toast('📞 Dialing… cover your ears');
        drawMachine();
      }

      function finishIfDone() {
        if (!state || Date.now() - state.startedAt < DURATION) return;
        const upsideDown = Math.random() < FLIP_CHANCE;
        const rec = faxes.add({ to: state.to, title: state.title, body: state.body, upsideDown, demo: true });
        state = null; save(null); stopSound();
        emit('fax:sent', rec);
        if (source.value === '__custom') custom.value = '';
        toast(upsideDown ? '📠 Fax delivered. Upside down, naturally.' : '📠 Fax delivered. Somehow the right way up.');
        drawMachine(); drawList();
      }

      function drawMachine() {
        if (!state) {
          screenEl.classList.remove('fx-on');
          screechEl.textContent = 'READY_';
          stepEl.textContent = 'Idle. Humming quietly. Plotting.';
          fill.style.width = '0%'; bar.setAttribute('aria-valuenow', '0');
          sendBtn.disabled = false; sendBtn.style.opacity = '1';
          return;
        }
        const f = Math.min(1, (Date.now() - state.startedAt) / DURATION);
        screenEl.classList.add('fx-on');
        screechEl.textContent = screech();
        screechEl.style.color = pick(['#7dff9a', '#FFB06D', '#FF7369', '#7dd3fc', '#fff']);
        const step = `${STEPS[Math.min(STEPS.length - 1, Math.floor(f * STEPS.length))]} → ${state.to}`;
        if (stepEl.textContent !== step) stepEl.textContent = step;
        fill.style.width = `${Math.round(f * 100)}%`;
        bar.setAttribute('aria-valuenow', String(Math.round(f * 100)));
        sendBtn.disabled = true; sendBtn.style.opacity = '.5';
      }

      function drawList() {
        const all = faxes.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        countEl.textContent = String(all.length);
        flipEl.textContent = String(all.filter((x) => x.upsideDown).length);
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No faxes yet. Send one above and enjoy the noise.')); return; }
        list.replaceChildren(...all.map((x) => {
          const when = new Date(x.created);
          return h('div', { class: 'card' },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, `📠 ${x.title || 'Untitled fax'}`),
                h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, `To: ${x.to || '—'} · ${when.toLocaleString()}`)),
              x.upsideDown ? h('span', { class: 'pill', style: { color: '#FF7369', borderColor: '#FF7369' } }, '🙃 Upside down') : h('span', { class: 'pill', style: { color: '#5fd38d', borderColor: '#5fd38d' } }, '🙂 Readable')),
            h('div', { class: `fx-paper${x.upsideDown ? ' fx-flip' : ''}`, role: 'document', 'aria-label': x.upsideDown ? 'Fax page (printed upside down)' : 'Fax page' },
              h('div', { class: 'fx-head' }, `FAX · FROM: SAAS FACTORY · TO: ${(x.to || '').toUpperCase()} · PG 1/1 · ${when.toLocaleDateString()}`),
              h('hr'),
              h('div', { style: { fontWeight: '800', marginBottom: '6px' } }, x.title || ''),
              h('div', { style: { whiteSpace: 'pre-wrap', fontSize: '14px' } }, x.body || '(blank page, very mysterious)')),
            h('div', { class: 'row', style: { marginTop: '10px' } },
              h('button', { class: 'btn line sm', type: 'button', onclick: () => {
                faxes.update(x.id, { upsideDown: !x.upsideDown });
                toast(x.upsideDown ? '🙂 Turned right way up' : '🙃 Flipped for nostalgia');
                drawList();
              } }, x.upsideDown ? '🔄 Turn it right way up' : '🔄 Flip it'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete fax ${x.title || ''}`, onclick: () => { faxes.remove(x.id); toast('Fax shredded'); drawList(); } }, 'Shred')));
        }));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Send any note as a fax. It takes 10 seconds and sometimes arrives upside down.'),
          h('span', { class: 'pill demo' }, 'Demo · simulated')),
        h('div', { class: 'card' },
          h('div', { style: { fontSize: '18px', fontWeight: '800' } }, '📠 FaxMaster 1993 Pro'),
          h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Thermal paper · 9600 baud · Emotionally unstable'),
          h('label', { for: 'fx-src' }, 'What to fax'), source,
          customWrap,
          h('label', { for: 'fx-to' }, 'Recipient'), to,
          h('label', { for: 'fx-sound', class: 'row', style: { gap: '6px', cursor: 'pointer', marginTop: '12px' } }, soundBox, 'Play the screech out loud (generated in your browser)'),
          h('div', { class: 'row', style: { marginTop: '12px' } }, sendBtn,
            h('button', { class: 'btn line sm', type: 'button', onclick: () => go('notes') }, '📝 Open Notes')),
          screenEl,
          h('p', { class: 'muted', style: { fontSize: '12px', margin: '10px 0 0' } }, 'Nothing is really sent: no phone line, no number dialed. The fax lands in the tray below.')),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Faxes sent'), countEl),
          h('div', { class: 'card' }, h('h3', {}, 'Arrived upside down'), flipEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Received tray'),
        list,
      );

      drawSource(); drawMachine(); drawList(); finishIfDone();
      const timer = setInterval(() => {
        if (!el.isConnected || !el.contains(screenEl)) { clearInterval(timer); stopSound(); return; }
        if (state) { drawMachine(); finishIfDone(); }
      }, 140);
    },
  });
})();
