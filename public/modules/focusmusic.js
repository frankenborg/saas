// Focus Music: ambient lo-fi tones generated live in the browser (Web Audio), for focus.
// Nothing is downloaded or streamed. Playback only starts from a button press and keeps playing
// while you browse other modules (a small mini-player lets you pause it anywhere).
// Settings + total focus time live under one meta key (local only). Emits "focusmusic:session" when a focus timer ends.
(() => {
  const KEY = 'saasfactory-meta.focusMusic'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const PRESETS = {
    lofi: {
      name: 'lo-fi beats to invoice to', emoji: '🎧', blurb: 'Dusty chords, lazy drums, vinyl crackle.',
      bpm: 72, barsPerChord: 1, beats: true, pluck: 0.18, noise: 0.025, crackle: 0.5, padLevel: 0.045, padType: 'triangle',
      chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
      tracks: ['net 30 (chill mix)', 'overdue but at peace', 'reconciling at 2 a.m.', 'quarterly vibes', 'late fees & rainy days', 'spreadsheet in the rain', 'per my last email (slowed + reverb)'],
    },
    rain: {
      name: 'rain on the ledger', emoji: '🌧️', blurb: 'Soft rain, slow chords, the odd droplet of piano.',
      bpm: 56, barsPerChord: 2, beats: false, pluck: 0.12, noise: 0.09, crackle: 0.1, padLevel: 0.035, padType: 'sine',
      chords: [[50, 57, 60, 64], [46, 53, 57, 62], [48, 55, 59, 62], [45, 52, 55, 60]],
      tracks: ['drizzle on the balance sheet', 'puddles of receivables', 'umbrella budget', 'grey skies, green numbers', 'the audit can wait'],
    },
    drone: {
      name: 'deep-focus drone', emoji: '🧘', blurb: 'One long warm hum. Nothing happens. On purpose.',
      bpm: 40, barsPerChord: 4, beats: false, pluck: 0.03, noise: 0.015, crackle: 0, padLevel: 0.05, padType: 'sine',
      chords: [[38, 45, 50, 57], [38, 45, 52, 57]],
      tracks: ['the hum of the server room', 'inbox zero (extended)', 'one long meeting-free afternoon', 'ommm-nichannel'],
    },
  };
  const TIMERS = [0, 25, 50, 90];
  const clamp = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

  function load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { s = {}; }
    if (typeof s !== 'object') s = {};
    return {
      preset: Object.prototype.hasOwnProperty.call(PRESETS, s.preset) ? s.preset : 'lofi',
      volume: Math.round(clamp(s.volume, 0, 100, 60)),
      beats: s.beats !== false,
      timer: TIMERS.includes(Number(s.timer)) ? Number(s.timer) : 0,
      focusMs: Math.max(0, Number(s.focusMs) || 0),
      sessions: Math.max(0, Math.floor(Number(s.sessions) || 0)),
    };
  }
  const settings = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* full or blocked */ } };
  const preset = () => PRESETS[settings.preset];
  const vol = () => ((settings.volume / 100) ** 2) * 0.9;
  const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

  function say(m) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 2500);
  }

  // ---- audio engine ----
  let eng = null;
  const listeners = new Set();
  const notify = () => { listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); updateMini(); };

  function brownBuf(ctx, secs) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
    const d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    return b;
  }
  function whiteBuf(ctx, secs) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function crackleBuf(ctx, secs) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      if (Math.random() < 0.0004) {
        const amp = (Math.random() * 2 - 1) * 0.6;
        for (let k = 0; k < 40 && i + k < d.length; k++) d[i + k] += amp * Math.exp(-k / 6) * (Math.random() * 2 - 1);
      }
    }
    return b;
  }

  function applyLevels() {
    if (!eng) return;
    const p = preset(); const now = eng.ctx.currentTime;
    eng.noiseG.gain.setTargetAtTime(p.noise, now, 0.5);
    eng.crackG.gain.setTargetAtTime(p.crackle * 0.12, now, 0.5);
  }

  function start() {
    if (eng) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { say('Your browser cannot make sounds here. The silence is very focused, though.'); return false; }
    let ctx;
    try { ctx = new AC(); } catch { say('Could not start audio in this browser.'); return false; }
    const master = ctx.createGain(); master.gain.value = 0;
    const warm = ctx.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 2400; warm.Q.value = 0.3;
    master.connect(warm); warm.connect(ctx.destination);
    // Slow "tape wobble" on the tone.
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.15;
    const lfoG = ctx.createGain(); lfoG.gain.value = 500;
    lfo.connect(lfoG); lfoG.connect(warm.frequency); lfo.start();
    const noise = ctx.createBufferSource(); noise.buffer = brownBuf(ctx, 3); noise.loop = true;
    const noiseG = ctx.createGain(); noiseG.gain.value = 0;
    noise.connect(noiseG); noiseG.connect(master); noise.start();
    const crackle = ctx.createBufferSource(); crackle.buffer = crackleBuf(ctx, 4); crackle.loop = true;
    const crackG = ctx.createGain(); crackG.gain.value = 0;
    crackle.connect(crackG); crackG.connect(master); crackle.start();
    eng = { ctx, master, noiseG, crackG, white: whiteBuf(ctx, 1), step: 0, next: ctx.currentTime + 0.1, startedAt: Date.now(), timerEnd: settings.timer ? Date.now() + settings.timer * 60000 : 0, timer: null };
    applyLevels();
    master.gain.setTargetAtTime(vol(), ctx.currentTime, 0.6);
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch { /* ignore */ } }
    eng.timer = setInterval(tick, 150);
    tick();
    notify();
    return true;
  }

  function bank() {
    if (!eng) return;
    settings.focusMs += Math.max(0, Date.now() - eng.startedAt);
    eng.startedAt = Date.now();
    save();
  }

  function stop() {
    if (!eng) return;
    bank();
    const e = eng; eng = null;
    clearInterval(e.timer);
    try { const now = e.ctx.currentTime; e.master.gain.cancelScheduledValues(now); e.master.gain.setTargetAtTime(0, now, 0.15); } catch { /* ignore */ }
    setTimeout(() => { try { e.ctx.close(); } catch { /* ignore */ } }, 800);
    notify();
  }

  function setVolume(v) {
    settings.volume = Math.round(clamp(v, 0, 100, 60)); save();
    if (eng) eng.master.gain.setTargetAtTime(vol(), eng.ctx.currentTime, 0.1);
  }

  function pad(notes, t, dur, p) {
    const { ctx, master } = eng;
    const att = Math.min(1.2, dur * 0.3), rel = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(p.padLevel, t + att);
    g.gain.linearRampToValueAtTime(p.padLevel * 0.7, t + dur);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + rel);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    g.connect(f); f.connect(master);
    const all = [...notes.map((n) => [n, p.padType]), [notes[0] - 12, 'sine']];
    all.forEach(([n, type], i) => {
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.value = mtof(n); o.detune.value = (Math.random() * 12) - 6;
      o.connect(g); o.start(t); o.stop(t + dur + rel + 0.05);
      if (i === all.length - 1) o.onended = () => { try { g.disconnect(); f.disconnect(); } catch { /* ignore */ } };
    });
  }

  function pluck(n, t) {
    const { ctx, master } = eng;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(n);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.4);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.5);
  }

  function kick(t) {
    const { ctx, master } = eng;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.4);
  }

  function hit(t, type, freq, q, level, decay) {
    const { ctx, master } = eng;
    const s = ctx.createBufferSource(); s.buffer = eng.white;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.05);
  }

  function schedule(p, step, t, spb) {
    const inBar = step % 8;
    const perChord = 8 * p.barsPerChord;
    if (step % perChord === 0 || !eng.chord) {
      eng.chord = p.chords[Math.floor(step / perChord) % p.chords.length];
      const left = perChord - (step % perChord);
      pad(eng.chord, t, left * spb, p);
    }
    const swing = step % 2 ? spb * 0.16 : 0;
    if (p.beats && settings.beats) {
      if (inBar === 0 || inBar === 5) kick(t + swing);
      if (inBar === 4) hit(t, 'bandpass', 1800, 0.8, 0.16, 0.18);
      hit(t + swing, 'highpass', 7000, 0.5, step % 2 ? 0.02 : 0.045, 0.05);
    }
    if (Math.random() < p.pluck) {
      const n = eng.chord[Math.floor(Math.random() * eng.chord.length)] + 12 + (Math.random() < 0.4 ? 12 : 0);
      pluck(Math.min(n, 88), t + swing);
    }
  }

  function tick() {
    if (!eng) return;
    if (eng.timerEnd && Date.now() >= eng.timerEnd) {
      const mins = settings.timer;
      stop();
      settings.sessions += 1; save();
      Factory.emit('focusmusic:session', { minutes: mins });
      say(`🍅 ${mins}-minute focus session done. Invoice responsibly.`);
      notify();
      return;
    }
    const p = preset(); const { ctx } = eng;
    const spb = 60 / p.bpm / 2;
    if (eng.next < ctx.currentTime) eng.next = ctx.currentTime + 0.05;
    while (eng.next < ctx.currentTime + 1.2) { schedule(p, eng.step, eng.next, spb); eng.next += spb; eng.step++; }
  }

  addEventListener('pagehide', bank);

  const fmt = (ms) => { const s = Math.floor(ms / 1000); const hh = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60); const ss = s % 60; return hh ? `${hh}h ${String(mm).padStart(2, '0')}m` : `${mm}:${String(ss).padStart(2, '0')}`; };
  const elapsed = () => (eng ? Date.now() - eng.startedAt : 0);
  const track = () => { const p = preset(); return p.tracks[Math.floor(elapsed() / 90000) % p.tracks.length]; };

  // ---- styles ----
  const css = document.createElement('style');
  css.textContent = `
    .fm-hero { text-align: center; padding: 22px 16px; background: linear-gradient(180deg, #1b1626, #14161d); }
    .fm-label { font-size: clamp(22px, 6vw, 34px); font-weight: 900; line-height: 1.1; margin: 6px 0 4px; text-transform: lowercase; background: linear-gradient(90deg, #c084fc, #FFB06D); -webkit-background-clip: text; background-clip: text; color: transparent; overflow-wrap: anywhere; }
    .fm-scene { font-size: 44px; line-height: 1; }
    .fm-viz { display: flex; gap: 4px; justify-content: center; align-items: flex-end; height: 34px; margin: 14px 0 6px; }
    .fm-viz span { width: 6px; height: 6px; border-radius: 3px; background: linear-gradient(180deg, #FFB06D, #c084fc); }
    .fm-on .fm-viz span { animation: fm-bounce 1.1s ease-in-out infinite; }
    .fm-viz span:nth-child(2n) { animation-delay: -.3s !important; } .fm-viz span:nth-child(3n) { animation-delay: -.7s !important; } .fm-viz span:nth-child(5n) { animation-delay: -.5s !important; }
    @keyframes fm-bounce { 0%,100% { height: 6px } 50% { height: 30px } }
    .fm-chip[aria-pressed="true"] { background: #1f2130; color: #fff; border-color: #c084fc; }
    .fm-range { padding: 0; height: 28px; background: none; border: 0; accent-color: #FFB06D; }
    .fm-mini { position: fixed; right: 12px; bottom: 16px; z-index: 40; display: none; align-items: center; gap: 8px; background: #14161d; border: 1px solid #3a2d52; border-radius: 99px; padding: 6px 6px 6px 14px; box-shadow: 0 6px 24px rgba(0,0,0,.45); max-width: calc(100vw - 24px); font-size: 13px; font-weight: 700; }
    .fm-mini.on { display: flex; }
    .fm-mini .fm-mini-t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; color: #ddd; background: none; border: 0; font: inherit; cursor: pointer; padding: 0; }
    @media (max-width: 600px) { .fm-mini { bottom: 70px; } }
    @media (prefers-reduced-motion: reduce) { .fm-on .fm-viz span { animation: none; height: 18px; } }`;
  document.head.append(css);

  // ---- mini player (visible while playing on other modules) ----
  const h = Factory.h;
  const miniText = h('button', { class: 'fm-mini-t', type: 'button', title: 'Open Focus Music', onclick: () => { location.hash = '#/focusmusic'; } });
  const miniBtn = h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Pause focus music', onclick: () => { stop(); say('⏸ Music paused'); } }, '⏸');
  const mini = h('div', { class: 'fm-mini', role: 'region', 'aria-label': 'Focus music mini-player' }, miniText, miniBtn);
  document.body.append(mini);
  function updateMini() {
    const onPage = /^#\/?focusmusic\b/.test(location.hash);
    const show = !!eng && !onPage;
    mini.classList.toggle('on', show);
    if (show) miniText.textContent = `${preset().emoji} ${preset().name}`;
  }
  addEventListener('hashchange', updateMini);

  Factory.register({
    id: 'focusmusic', name: 'Focus Music', icon: '🎧', order: 64,
    render(el, { h, toast }) {
      const hero = h('div', { class: 'card fm-hero' });
      const viz = h('div', { class: 'fm-viz', 'aria-hidden': 'true' }, ...Array.from({ length: 12 }, () => h('span')));
      const label = h('div', { class: 'fm-label' });
      const blurb = h('div', { class: 'muted', style: { fontSize: '13px' } });
      const nowEl = h('p', { 'aria-live': 'polite', style: { margin: '10px 0 0', fontStyle: 'italic', color: '#FFB06D', overflowWrap: 'anywhere' } });
      const playBtn = h('button', { class: 'btn', type: 'button', style: { minWidth: '140px', marginTop: '12px' }, onclick: () => {
        if (eng) { stop(); toast('⏸ Paused. The invoices are watching.'); } else if (start()) toast('▶ Now playing. Focus mode engaged.');
      } });
      hero.append(h('div', { class: 'fm-scene', 'aria-hidden': 'true' }, '🧑‍💼🎧📄☕'), label, blurb, viz, playBtn, nowEl);

      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Choose a mood' });
      const volume = h('input', { id: 'fm-vol', type: 'range', min: 0, max: 100, step: 1, class: 'fm-range', value: String(settings.volume) });
      volume.addEventListener('input', () => setVolume(volume.value));
      const beats = h('input', { id: 'fm-beats', type: 'checkbox', style: { width: 'auto', margin: '0' } });
      beats.checked = settings.beats;
      beats.addEventListener('change', () => { settings.beats = beats.checked; save(); draw(); });
      const beatsRow = h('label', { for: 'fm-beats', class: 'row', style: { gap: '6px', cursor: 'pointer', marginTop: '12px' } }, beats, 'Drums (lo-fi mood only)');
      const timerSel = h('select', { id: 'fm-timer' }, ...TIMERS.map((m) => h('option', { value: String(m) }, m ? `Stop after ${m} minutes${m === 25 ? ' (one tomato 🍅)' : ''}` : 'No timer, play until I stop it')));
      timerSel.value = String(settings.timer);
      timerSel.addEventListener('change', () => {
        settings.timer = Number(timerSel.value) || 0; save();
        if (eng) eng.timerEnd = settings.timer ? Date.now() + settings.timer * 60000 : 0;
        draw();
      });
      const timerLeft = h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } });
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const focusEl = h('div', { class: 'big' });
      const sessEl = h('div', { class: 'big' });
      stats.append(
        h('div', { class: 'card' }, h('h3', {}, '⏱️ Total focus time'), focusEl),
        h('div', { class: 'card' }, h('h3', {}, '🍅 Timed sessions finished'), sessEl));

      function draw() {
        if (!el.isConnected) { listeners.delete(draw); return; }
        const p = preset();
        hero.classList.toggle('fm-on', !!eng);
        label.textContent = p.name;
        blurb.textContent = p.blurb;
        playBtn.textContent = eng ? '⏸ Pause' : '▶ Play';
        playBtn.setAttribute('aria-pressed', String(!!eng));
        playBtn.setAttribute('aria-label', eng ? `Pause ${p.name}` : `Play ${p.name}`);
        const tr = eng ? `Now playing: “${track()}”` : 'Paused. Press play when the invoices get heavy.';
        if (nowEl.textContent !== tr) nowEl.textContent = tr;
        chips.replaceChildren(...Object.entries(PRESETS).map(([id, x]) => h('button', {
          class: 'btn line sm fm-chip', type: 'button', 'aria-pressed': String(settings.preset === id),
          onclick: () => { settings.preset = id; save(); applyLevels(); draw(); updateMini(); },
        }, `${x.emoji} ${x.name}`)));
        beatsRow.style.opacity = p.beats ? '1' : '.5';
        timerLeft.textContent = eng && eng.timerEnd ? `Session ends in ${fmt(Math.max(0, eng.timerEnd - Date.now()))}` : eng ? `Playing for ${fmt(elapsed())}` : '';
        focusEl.textContent = fmt(settings.focusMs + elapsed());
        sessEl.textContent = String(settings.sessions);
      }
      listeners.add(draw);

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Ambient tones for deep work, generated live in your browser. Nothing is downloaded or streamed.'),
          h('span', { class: 'pill demo' }, 'Made of math')),
        hero,
        h('div', { class: 'card', style: { marginTop: '16px' } },
          h('h3', {}, '🎚️ Mood'),
          chips,
          h('label', { for: 'fm-vol' }, 'Volume'), volume,
          beatsRow,
          h('label', { for: 'fm-timer' }, 'Focus timer'), timerSel,
          timerLeft,
          h('p', { class: 'muted', style: { fontSize: '12px', margin: '12px 0 0' } }, 'Keeps playing while you visit other modules. On phones, turn off silent mode to hear it.')),
        stats,
      );
      draw();
      updateMini();
      const timer = setInterval(() => {
        if (!el.isConnected) { clearInterval(timer); listeners.delete(draw); return; }
        if (eng) draw();
      }, 1000);
    },
  });
})();
