// Room Booking: book meeting rooms by the hour (local only). One room, "Conference Room Q3", is always
// fully booked by The Ghost of Q3: every slot, every day, forever. Its meeting titles are generated from
// the date and slot, so they never need saving. Bookings live in the "roombookings" store:
//   { room, date: 'YYYY-MM-DD', slot: hour, title, who }. Emits "rooms:booked" and "rooms:cancelled".
// Exorcism attempts are counted under a meta key (just for fun; they always fail).
(() => {
  const ATT_KEY = 'saasfactory-meta.ghostExorcisms'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const ROOMS = [
    { id: 'boardroom', name: 'Boardroom', emoji: '🪑', seats: 12, note: 'Big table, bigger egos' },
    { id: 'focus', name: 'Focus Pod', emoji: '🎧', seats: 2, note: 'Smells faintly of ambition' },
    { id: 'kitchen', name: 'Kitchen Corner', emoji: '☕', seats: 4, note: 'Near the coffee machine (pretend)' },
    { id: 'q3', name: 'Conference Room Q3', emoji: '👻', seats: 6, note: 'Permanently booked. Do not ask.', haunted: true },
  ];
  const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
  const GHOST = 'The Ghost of Q3';
  const GHOST_TITLES = [
    'Q3 retrospective (eternal)', 'Haunting the KPIs', 'Rattling chains re: missed targets', 'Séance with the Q3 forecast',
    'Whispering "synergy" into the void', 'Moaning about the budget', 'Unfinished business review', 'Spectral stand-up',
    'Floating the numbers', 'Boo-dget planning', 'Circling back… from the other side', 'Revenue that never was: a memorial',
    'Cold call (very cold)', 'Pipeline exorcism prep', 'Sync with the dearly departed deals'];
  const BUSY = ['Ooooooh… this room is taken. Forever.', 'A chill runs down your spine. The room is booked.', 'The door will not open. Something hums "Q3… Q3…"',
    'The calendar invite is written in frost. Booked.', 'You hear chains rattling in a spreadsheet. Try another room.'];
  const EXORCISM = ['The ghost has rescheduled the exorcism to Q3. Of next year.', 'Exorcism declined: ghost cited "unfinished business".',
    'The priest was double-booked. By the ghost.', 'Exorcism request lost in the ghost\'s inbox (4,812 unread).',
    'The ghost replied-all: "per my last haunting…"', 'Facilities says it is "a feature".', 'Sage burned. The ghost sneezed. Still booked.'];

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const slotLabel = (hr) => `${pad(hr)}:00–${pad(hr + 1)}:00`;
  const roomOf = (id) => ROOMS.find((r) => r.id === id) || null;
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  const ghostTitle = (date, hr) => GHOST_TITLES[hash(`q3|${date}|${hr}`) % GHOST_TITLES.length];

  const css = document.createElement('style');
  css.textContent = `
    .rb-chip[aria-pressed="true"] { background: #1f2130; color: #fff; border-color: #FFB06D; }
    .rb-slot { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 12px; }
    .rb-time { font-weight: 800; font-variant-numeric: tabular-nums; min-width: 100px; }
    .rb-ghost { background: #16131f; border-color: #3a2d52; }
    .rb-ghost .rb-boo { display: inline-block; animation: rb-float 2.6s ease-in-out infinite; }
    @keyframes rb-float { 0%,100% { transform: translateY(0); opacity: 1 } 50% { transform: translateY(-4px); opacity: .55 } }
    @media (prefers-reduced-motion: reduce) { .rb-ghost .rb-boo { animation: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'roombooking', name: 'Room Booking', icon: '🚪', order: 41,
    render(el, { h, store, toast, emit }) {
      const bookings = store('roombookings');
      let room = ROOMS[0].id;

      const dateIn = h('input', { id: 'rb-date', type: 'date', value: iso(new Date()) });
      const who = h('input', { id: 'rb-who', maxlength: 60, placeholder: 'e.g. Morgana Spreadsheet' });
      const title = h('input', { id: 'rb-title', maxlength: 100, placeholder: 'e.g. Quarterly vibe check' });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Choose a room', style: { marginTop: '12px' } });
      const roomInfo = h('p', { class: 'muted', style: { margin: '10px 0 0', fontSize: '13px' } });
      const slots = h('div', { class: 'list', 'aria-live': 'polite' });
      const mine = h('div', { class: 'list' });
      const attEl = h('div', { class: 'big' });
      const countEl = h('div', { class: 'big' });

      const day = () => (parse(dateIn.value) ? dateIn.value : iso(new Date()));
      const find = (r, d, hr) => bookings.all().find((b) => b.room === r && b.date === d && Number(b.slot) === hr) || null;
      const attempts = () => { try { return Math.max(0, Number(localStorage.getItem(ATT_KEY)) || 0); } catch { return 0; } };

      function book(hr) {
        const d = day();
        const r = roomOf(room);
        if (!r || r.haunted) { toast(pick(BUSY)); return; }
        if (find(room, d, hr)) { toast('Someone beat you to it'); draw(); return; }
        const rec = bookings.add({ room, date: d, slot: hr, title: clip(title.value, 100) || 'Meeting about the meeting', who: clip(who.value, 60) || 'Anonymous booker' });
        emit('rooms:booked', rec);
        toast(`${r.emoji} ${r.name} booked, ${slotLabel(hr)}`);
        draw();
      }

      function cancel(b) {
        if (!confirm('Cancel this booking?')) return;
        bookings.remove(b.id);
        emit('rooms:cancelled', b);
        toast('Booking cancelled. The room breathes a sigh of relief.');
        draw();
      }

      function exorcise() {
        const n = attempts() + 1;
        try { localStorage.setItem(ATT_KEY, String(n)); } catch { /* blocked */ }
        toast(`🕯️ ${pick(EXORCISM)}`);
        drawStats();
      }

      function drawStats() {
        attEl.textContent = String(attempts());
        const today = iso(new Date());
        countEl.textContent = String(bookings.all().filter((b) => b.date >= today).length);
      }

      function draw() {
        const d = day();
        const r = roomOf(room) || ROOMS[0];
        chips.replaceChildren(...ROOMS.map((x) => {
          const free = x.haunted ? 0 : HOURS.filter((hr) => !find(x.id, d, hr)).length;
          return h('button', { class: 'btn line sm rb-chip', type: 'button', 'aria-pressed': String(x.id === room), onclick: () => { room = x.id; draw(); } },
            `${x.emoji} ${x.name} · ${x.haunted ? '0 free 👻' : `${free} free`}`);
        }));
        roomInfo.textContent = `${r.emoji} ${r.name} · ${r.seats} seats · ${r.note}`;

        slots.replaceChildren(...HOURS.map((hr) => {
          if (r.haunted) {
            return h('div', { class: 'card rb-slot rb-ghost' },
              h('span', { class: 'rb-time' }, slotLabel(hr)),
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { color: '#c084fc' } }, h('span', { class: 'rb-boo', 'aria-hidden': 'true' }, '👻'), ` ${GHOST}`),
                h('div', { class: 'muted', style: { fontSize: '13px', fontStyle: 'italic', wordBreak: 'break-word' } }, ghostTitle(d, hr))),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Try to book ${slotLabel(hr)} in ${r.name}`, onclick: () => toast(pick(BUSY)) }, 'Booked (forever)'));
          }
          const b = find(room, d, hr);
          if (b) {
            return h('div', { class: 'card rb-slot', style: { borderColor: '#FFB06D' } },
              h('span', { class: 'rb-time' }, slotLabel(hr)),
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, b.title || 'Meeting'),
                h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, `Booked by ${b.who || 'someone'}`)),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Cancel booking ${slotLabel(hr)}`, onclick: () => cancel(b) }, 'Cancel'));
          }
          return h('div', { class: 'card rb-slot' },
            h('span', { class: 'rb-time' }, slotLabel(hr)),
            h('span', { class: 'muted', style: { flex: '1' } }, 'Free'),
            h('button', { class: 'btn sm', type: 'button', 'aria-label': `Book ${r.name} ${slotLabel(hr)}`, onclick: () => book(hr) }, 'Book'));
        }));

        const today = iso(new Date());
        const upcoming = bookings.all().filter((b) => b.date >= today)
          .sort((a, b) => String(a.date).localeCompare(String(b.date)) || Number(a.slot) - Number(b.slot));
        if (!upcoming.length) mine.replaceChildren(h('p', { class: 'muted' }, 'No upcoming bookings. The ghost is the only one meeting today.'));
        else mine.replaceChildren(...upcoming.map((b) => {
          const x = roomOf(b.room);
          const dd = parse(b.date);
          return h('div', { class: 'card', style: { padding: '12px' } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, `${x ? x.emoji : '🚪'} ${b.title || 'Meeting'}`),
                h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } },
                  `${x ? x.name : 'Unknown room'} · ${dd ? dd.toLocaleDateString() : '—'} · ${slotLabel(Number(b.slot) || 0)} · ${b.who || ''}`)),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Cancel booking ${b.title || ''}`, onclick: () => cancel(b) }, 'Cancel')));
        }));
        drawStats();
      }

      dateIn.addEventListener('change', draw);

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Book a meeting room by the hour. One room is never available. We don\'t talk about it.'),
          h('span', { class: 'pill demo' }, 'Stored in this browser')),
        h('div', { class: 'card' },
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'rb-date' }, 'Day'), dateIn),
            h('div', {}, h('label', { for: 'rb-who' }, 'Your name'), who),
            h('div', {}, h('label', { for: 'rb-title' }, 'Meeting title'), title)),
          chips,
          roomInfo,
          room === 'q3' ? null : null),
        slots,
        h('div', { class: 'card', style: { marginTop: '16px', borderColor: '#3a2d52', background: '#16131f' } },
          h('h3', { style: { color: '#c084fc' } }, '👻 About Conference Room Q3'),
          h('p', { style: { margin: '0 0 10px' } }, `${GHOST} booked this room back in Q3 and never left. Every slot, every day. The coffee in there is always cold.`),
          h('button', { class: 'btn line sm', type: 'button', onclick: exorcise }, '🕯️ Request exorcism')),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, '📅 Upcoming bookings'), countEl),
          h('div', { class: 'card' }, h('h3', {}, '🕯️ Failed exorcisms'), attEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Upcoming bookings'),
        mine,
      );
      draw();
    },
  });
})();
