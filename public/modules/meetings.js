// Meetings: a live meeting cost ticker. Attendees × made-up hourly rate × elapsed time.
// The running timer survives navigation/reloads (stored under a meta key); ended meetings go to the "meetings" store.
(() => {
  const KEY = 'saasfactory-meta.meetingTimer'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const THRESHOLD = 1000;
  const DEFAULT = { title: '', attendees: 5, rate: 85, acc: 0, startedAt: null, warned: false };

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const save = (s) => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* full or blocked */ } };
  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pad = (n) => String(n).padStart(2, '0');
  const clock = (ms) => { const s = Math.floor(Math.max(0, ms) / 1000); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
  const clamp = (v, min, max, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };

  Factory.register({
    id: 'meetings', name: 'Meetings', icon: '⏱️', order: 30,
    render(el, { h, store, toast, emit }) {
      const meetings = store('meetings');
      let state = { ...DEFAULT, ...(load() || {}) };
      const elapsed = () => state.acc + (state.startedAt ? Date.now() - state.startedAt : 0);
      const cost = () => (elapsed() / 3600000) * state.attendees * state.rate;
      const persist = () => save(state);

      const title = h('input', { id: 'mt-title', placeholder: 'e.g. Weekly alignment sync', maxlength: 120, value: state.title });
      const attendees = h('input', { id: 'mt-att', type: 'number', min: 1, max: 500, step: 1, inputmode: 'numeric', value: state.attendees });
      const rate = h('input', { id: 'mt-rate', type: 'number', min: 0, max: 10000, step: 1, inputmode: 'decimal', value: state.rate });
      title.addEventListener('input', () => { state.title = title.value; persist(); });
      attendees.addEventListener('input', () => { state.attendees = Math.round(clamp(attendees.value, 1, 500, state.attendees)); persist(); tick(); });
      rate.addEventListener('input', () => { state.rate = clamp(rate.value, 0, 10000, state.rate); persist(); tick(); });

      const costEl = h('div', { style: { fontSize: 'clamp(36px, 11vw, 64px)', fontWeight: '900', lineHeight: '1.1', fontVariantNumeric: 'tabular-nums', wordBreak: 'break-all' } });
      const timeEl = h('div', { class: 'muted', style: { fontSize: '18px', fontVariantNumeric: 'tabular-nums' } });
      const perMin = h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } });
      const warn = h('div', { role: 'status', 'aria-live': 'polite', style: { marginTop: '12px', padding: '12px 14px', borderRadius: '12px', border: '1px solid #FF7369', background: '#2a1517', color: '#FFB06D', fontWeight: '800', display: 'none' } });

      const startBtn = h('button', { class: 'btn', type: 'button' });
      const endBtn = h('button', { class: 'btn line', type: 'button' }, 'End & save');
      const resetBtn = h('button', { class: 'btn line', type: 'button' }, 'Reset');

      startBtn.addEventListener('click', () => {
        if (state.startedAt) { state.acc += Date.now() - state.startedAt; state.startedAt = null; toast('Meeting paused'); }
        else { state.startedAt = Date.now(); toast(state.acc ? 'Meeting resumed' : 'Meeting started — the meter is running'); emit('meetings:started', { ...state }); }
        persist(); tick();
      });
      endBtn.addEventListener('click', () => {
        const ms = elapsed();
        if (ms < 1000) { toast('Start the meeting first'); return; }
        const c = cost();
        const rec = meetings.add({ title: state.title.trim() || 'Untitled meeting', attendees: state.attendees, rate: state.rate, duration: ms, cost: Math.round(c * 100) / 100, emailWorthy: c >= THRESHOLD });
        emit('meetings:ended', rec);
        state = { ...DEFAULT, attendees: state.attendees, rate: state.rate };
        title.value = ''; persist(); toast(`Meeting saved: ${money(rec.cost)} burned`); tick(); drawHistory();
      });
      resetBtn.addEventListener('click', () => {
        if (elapsed() > 0 && !confirm('Reset the timer without saving this meeting?')) return;
        state = { ...state, acc: 0, startedAt: null, warned: false }; persist(); tick();
      });

      function tick() {
        const ms = elapsed(); const c = cost();
        costEl.textContent = money(c);
        costEl.style.color = c >= THRESHOLD ? '#FF7369' : '#e9e9ee';
        timeEl.textContent = `⏱ ${clock(ms)}`;
        perMin.textContent = `Burning ${money((state.attendees * state.rate) / 60)} per minute · ${state.attendees} attendee${state.attendees === 1 ? '' : 's'} × ${money(state.rate)}/h`;
        startBtn.textContent = state.startedAt ? 'Pause' : ms > 0 ? 'Resume' : 'Start meeting';
        const over = c >= THRESHOLD;
        warn.style.display = over ? 'block' : 'none';
        warn.textContent = over ? `📧 This could have been an email. ${money(c)} and counting.` : '';
        if (over && !state.warned) { state.warned = true; persist(); toast('📧 This could have been an email'); emit('meetings:email-suggested', { cost: c, title: state.title }); }
      }

      const totalEl = h('div', { class: 'big' });
      const countEl = h('div', { class: 'big' });
      const emailEl = h('div', { class: 'big' });
      const list = h('div', { class: 'list' });

      function drawHistory() {
        const all = meetings.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        totalEl.textContent = money(all.reduce((s, m) => s + (Number(m.cost) || 0), 0));
        countEl.textContent = String(all.length);
        emailEl.textContent = String(all.filter((m) => m.emailWorthy).length);
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No meetings saved yet. Start one above and press "End & save".')); return; }
        list.replaceChildren(...all.map((m) => h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('b', { style: { wordBreak: 'break-word' } }, m.title || 'Untitled meeting'),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete ${m.title || 'meeting'}`, onclick: () => { meetings.remove(m.id); toast('Meeting deleted'); drawHistory(); } }, 'Delete')),
          h('div', { class: 'row', style: { marginTop: '6px' } },
            h('span', { style: { fontWeight: '800', fontSize: '18px', color: m.emailWorthy ? '#FF7369' : '#e9e9ee' } }, money(m.cost)),
            m.emailWorthy ? h('span', { class: 'pill', style: { color: '#FF7369', borderColor: '#FF7369' } }, '📧 Could have been an email') : null),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } },
            `${new Date(m.created).toLocaleString()} · ${clock(m.duration)} · ${m.attendees} attendee${m.attendees === 1 ? '' : 's'} × ${money(m.rate)}/h`))));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'How much is this meeting costing? (Made-up rates, just for fun.)')),
        h('div', { class: 'card' },
          h('label', { for: 'mt-title' }, 'Meeting name'), title,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'mt-att' }, 'Attendees'), attendees),
            h('div', {}, h('label', { for: 'mt-rate' }, 'Made-up hourly rate per person ($)'), rate)),
          h('div', { style: { textAlign: 'center', margin: '22px 0 10px' } },
            h('h3', { style: { margin: '0 0 4px', color: '#9a9cab', fontSize: '14px', fontWeight: '600' } }, 'Money burned so far'),
            costEl, timeEl, perMin),
          warn,
          h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } }, startBtn, endBtn, resetBtn)),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Total burned'), totalEl),
          h('div', { class: 'card' }, h('h3', {}, 'Meetings'), countEl),
          h('div', { class: 'card' }, h('h3', {}, 'Should have been emails'), emailEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Past meetings'),
        list,
      );

      tick(); drawHistory();
      const timer = setInterval(() => { if (!el.isConnected || !el.contains(costEl)) { clearInterval(timer); return; } if (state.startedAt) tick(); }, 250);
    },
  });
})();
