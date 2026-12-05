// Calendar: a month view with events. Events can be linked to a client.
// Data lives in the "calendarEvents" store (local only):
//   { title, date: 'YYYY-MM-DD', time: 'HH:MM' | '', kind, clientId, clientName, notes }
// Emits "calendar:added", "calendar:updated", "calendar:removed". Adds a Dashboard widget and a
// section to the client detail panel (via "clients:detail").
(() => {
  const STORE = 'calendarEvents';
  const KINDS = [
    { id: 'meeting', label: 'Meeting', emoji: '🤝', color: '#7dd3fc' },
    { id: 'call', label: 'Call', emoji: '📞', color: '#5fd38d' },
    { id: 'deadline', label: 'Deadline', emoji: '⏰', color: '#FF7369' },
    { id: 'followup', label: 'Follow-up', emoji: '🔁', color: '#c084fc' },
    { id: 'other', label: 'Other', emoji: '📌', color: '#FFB06D' },
  ];
  const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[KINDS.length - 1];
  const DEMO = [
    ['Quarterly vibe review', 'meeting', '10:00'], ['Renewal call', 'call', '14:30'], ['Contract deadline', 'deadline', ''],
    ['Check in after onboarding', 'followup', '09:15'], ['Synergy workshop', 'meeting', '13:00'], ['Send the llama clause', 'other', ''],
  ];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const clip = (s, n) => String(s || '').trim().replace(/[ \t]+/g, ' ').slice(0, n);
  const validTime = (t) => (/^\d{2}:\d{2}$/.test(t || '') ? t : '');
  const sortEv = (a, b) => String(a.date).localeCompare(String(b.date)) || (validTime(a.time) || '').localeCompare(validTime(b.time) || '') || String(a.title || '').localeCompare(String(b.title || ''));
  const longDate = (d) => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const shortDate = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const evStore = () => Factory.store(STORE);
  const upcoming = () => { const t = iso(new Date()); return evStore().all().filter((e) => parse(e.date) && e.date >= t).sort(sortEv); };

  // Shared between the client panel and the module: open the calendar ready to add an event for a client.
  let prefillClient = null;

  const css = document.createElement('style');
  css.textContent = `
    .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
    .cal-wd { text-align: center; font-size: 12px; color: #9a9cab; font-weight: 700; padding: 4px 0; }
    .cal-day { min-height: 86px; min-width: 0; padding: 6px; border-radius: 10px; border: 1px solid #1e2029; background: #0f1016; color: #ddd; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 3px; font: inherit; overflow: hidden; }
    .cal-day:hover { border-color: #2b2e3a; background: #13141b; }
    .cal-day.cal-out { opacity: .4; }
    .cal-day[aria-pressed="true"] { border-color: #FFB06D; box-shadow: inset 0 0 0 1px #FFB06D; }
    .cal-n { font-weight: 800; font-size: 13px; line-height: 20px; min-width: 20px; text-align: center; }
    .cal-day.cal-today .cal-n { background: linear-gradient(90deg, #FF7369, #FFB06D); color: #111; border-radius: 99px; padding: 0 6px; }
    .cal-ev { font-size: 11px; line-height: 1.4; padding: 1px 5px; border-radius: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: #1f2130; border-left: 3px solid #FFB06D; }
    .cal-more { font-size: 11px; color: #9a9cab; }
    .cal-dots { display: none; gap: 3px; flex-wrap: wrap; justify-content: center; }
    .cal-dot { width: 6px; height: 6px; border-radius: 50%; }
    .cal-item { border-left: 3px solid #FFB06D; }
    html.cfo-dark .cal-day { background: #000; border-color: #14151b; }
    @media (max-width: 600px) {
      .cal-grid { gap: 3px; }
      .cal-day { min-height: 50px; padding: 4px 2px; align-items: center; }
      .cal-ev, .cal-more { display: none; }
      .cal-dots { display: flex; }
    }`;
  document.head.append(css);

  // Client detail panel: this client's events.
  Factory.on('clients:detail', ({ el, client }) => {
    if (!el || !client) return;
    const h = Factory.h;
    const t = iso(new Date());
    const mine = evStore().all().filter((e) => e.clientId === client.id && parse(e.date)).sort(sortEv);
    const next = mine.filter((e) => e.date >= t);
    const past = mine.length - next.length;
    el.append(h('section', { class: 'card', 'aria-label': `Events with ${client.name || 'this client'}`, style: { marginTop: '10px' } },
      h('h3', {}, '📅 Calendar'),
      next.length
        ? h('ul', { style: { listStyle: 'none', margin: '0', padding: '0', display: 'grid', gap: '4px' } },
          ...next.slice(0, 5).map((e) => { const k = kindOf(e.kind); return h('li', { style: { wordBreak: 'break-word' } },
            `${k.emoji} ${shortDate(parse(e.date))}${validTime(e.time) ? ` ${e.time}` : ''} · ${e.title || 'Untitled event'}`); }),
          next.length > 5 ? h('li', { class: 'muted', style: { fontSize: '12px' } }, `+ ${next.length - 5} more`) : null)
        : h('p', { class: 'muted', style: { margin: '0', fontSize: '13px' } }, 'No upcoming events.'),
      past ? h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, `${past} past event${past === 1 ? '' : 's'}`) : null,
      h('div', { class: 'row', style: { marginTop: '8px' } },
        h('button', { class: 'btn line sm', type: 'button', onclick: () => { prefillClient = client.id; location.hash = '#/calendar'; } }, '＋ Add event'))));
  });

  // Dashboard widget: next events.
  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const list = upcoming().slice(0, 4);
    el.append(h('div', { class: 'card', style: { marginTop: '12px' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('h3', { style: { margin: '0' } }, h('span', { 'aria-hidden': 'true' }, '📅 '), 'Upcoming events'),
        h('button', { class: 'btn line sm', type: 'button', onclick: () => go('calendar') }, 'Open calendar')),
      list.length
        ? h('ul', { style: { listStyle: 'none', margin: '10px 0 0', padding: '0', display: 'grid', gap: '6px' } },
          ...list.map((e) => { const k = kindOf(e.kind); return h('li', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } },
            h('span', { style: { minWidth: '0', wordBreak: 'break-word', fontWeight: '600' } }, `${k.emoji} ${e.title || 'Untitled event'}${e.clientName ? ` · ${e.clientName}` : ''}`),
            h('span', { class: 'muted', style: { fontSize: '13px', whiteSpace: 'nowrap' } }, `${shortDate(parse(e.date))}${validTime(e.time) ? ` ${e.time}` : ''}`)); }))
        : h('p', { class: 'muted', style: { margin: '8px 0 0', fontSize: '13px' } }, 'Nothing scheduled. Enjoy the calm.')));
  });

  let viewY = null, viewM = null, selected = null;

  Factory.register({
    id: 'calendar', name: 'Calendar', icon: '📅', order: 22,
    render(el, { h, store, toast, emit, go }) {
      const events = store(STORE);
      const clients = store('clients');
      const now = new Date();
      if (viewY === null) { viewY = now.getFullYear(); viewM = now.getMonth(); }
      if (!selected) selected = iso(now);
      let editingId = null;

      const monthLabel = h('h2', { style: { flex: '1', textAlign: 'center', margin: '0', fontSize: '18px', minWidth: '0' }, 'aria-live': 'polite' });
      const grid = h('div', { class: 'cal-grid', role: 'group', 'aria-label': 'Month' });
      const dayTitle = h('h2', { style: { fontSize: '17px', margin: '0', minWidth: '0', wordBreak: 'break-word' } });
      const dayList = h('div', { class: 'list', style: { marginTop: '10px' } });
      const upList = h('div', { class: 'list', style: { marginTop: '10px' } });
      const formTitle = h('h3', {}, '＋ New event');

      const title = h('input', { id: 'cal-title', maxlength: 120, placeholder: 'e.g. Kick-off call' });
      const date = h('input', { id: 'cal-date', type: 'date' });
      const time = h('input', { id: 'cal-time', type: 'time' });
      const kind = h('select', { id: 'cal-kind' }, ...KINDS.map((k) => h('option', { value: k.id }, `${k.emoji} ${k.label}`)));
      const clientSel = h('select', { id: 'cal-client' });
      const notes = h('textarea', { id: 'cal-notes', maxlength: 1000, placeholder: 'Optional details', style: { minHeight: '60px' } });
      const saveBtn = h('button', { class: 'btn', type: 'button', onclick: save }, 'Add event');
      const cancelBtn = h('button', { class: 'btn line sm', type: 'button', style: { display: 'none' }, onclick: resetForm }, 'Cancel edit');
      title.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });

      function fillClients(keepId, keepName) {
        const list = clients.all().slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
        const opts = [h('option', { value: '' }, '— No client —'), ...list.map((c) => h('option', { value: c.id }, c.name || 'Unnamed client'))];
        if (keepId && !list.some((c) => c.id === keepId)) opts.push(h('option', { value: keepId }, `${keepName || 'Client'} (deleted)`));
        clientSel.replaceChildren(...opts);
        clientSel.value = keepId || '';
      }

      function resetForm() {
        editingId = null;
        title.value = ''; time.value = ''; notes.value = ''; kind.value = 'meeting';
        date.value = selected;
        fillClients('');
        formTitle.textContent = '＋ New event';
        saveBtn.textContent = 'Add event';
        cancelBtn.style.display = 'none';
      }

      function startEdit(e) {
        editingId = e.id;
        title.value = e.title || ''; date.value = e.date || selected; time.value = validTime(e.time);
        kind.value = kindOf(e.kind).id; notes.value = e.notes || '';
        fillClients(e.clientId || '', e.clientName);
        formTitle.textContent = '✏️ Edit event';
        saveBtn.textContent = 'Save changes';
        cancelBtn.style.display = '';
        title.focus();
      }

      function save() {
        const t = clip(title.value, 120);
        if (!t) { toast('Give the event a title'); title.focus(); return; }
        if (!parse(date.value)) { toast('Pick a date'); date.focus(); return; }
        let clientId = '', clientName = '';
        if (clientSel.value) {
          const c = clients.get(clientSel.value);
          const old = editingId ? events.get(editingId) : null;
          if (c) { clientId = c.id; clientName = c.name || 'Unnamed client'; }
          else if (old && old.clientId === clientSel.value) { clientId = old.clientId; clientName = old.clientName || ''; }
        }
        const rec = { title: t, date: date.value, time: validTime(time.value), kind: kindOf(kind.value).id, clientId, clientName, notes: String(notes.value || '').trim().slice(0, 1000) };
        if (editingId && events.get(editingId)) {
          events.update(editingId, rec);
          emit('calendar:updated', events.get(editingId));
          toast('📅 Event updated');
        } else {
          const added = events.add(rec);
          emit('calendar:added', added);
          toast(`📅 Event added${clientName ? ` for ${clientName}` : ''}`);
        }
        const d = parse(rec.date);
        selected = rec.date; viewY = d.getFullYear(); viewM = d.getMonth();
        resetForm();
        draw();
      }

      function remove(e) {
        if (!confirm(`Delete "${e.title || 'this event'}"?`)) return;
        events.remove(e.id);
        if (editingId === e.id) resetForm();
        emit('calendar:removed', { id: e.id });
        toast('Event deleted');
        draw();
      }

      function select(day) {
        selected = day;
        if (!editingId) date.value = day;
        draw();
        if (window.matchMedia && matchMedia('(max-width: 600px)').matches) {
          const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
          dayTitle.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }
      }

      function card(e, showDate) {
        const k = kindOf(e.kind);
        const d = parse(e.date);
        const clientExists = e.clientId && clients.get(e.clientId);
        return h('div', { class: 'card cal-item', style: { borderLeftColor: k.color, padding: '12px' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('b', { style: { wordBreak: 'break-word' } }, `${k.emoji} ${e.title || 'Untitled event'}`),
              h('div', { class: 'muted', style: { fontSize: '13px' } },
                `${showDate && d ? `${shortDate(d)} · ` : ''}${validTime(e.time) || 'All day'} · ${k.label}`)),
            h('div', { class: 'row' },
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Edit ${e.title || 'event'}`, onclick: () => startEdit(e) }, 'Edit'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete ${e.title || 'event'}`, onclick: () => remove(e) }, 'Delete'))),
          e.clientName ? h('div', { style: { marginTop: '6px' } },
            clientExists
              ? h('button', { class: 'pill', type: 'button', style: { background: 'none', color: '#7dd3fc', borderColor: '#7dd3fc', cursor: 'pointer', font: 'inherit', fontSize: '12px', fontWeight: '700' }, onclick: () => go('clients') }, `👥 ${e.clientName}`)
              : h('span', { class: 'pill' }, `👥 ${e.clientName} (deleted)`)) : null,
          e.notes ? h('p', { style: { whiteSpace: 'pre-wrap', margin: '6px 0 0', fontSize: '14px', wordBreak: 'break-word' } }, e.notes) : null);
      }

      function draw() {
        const all = events.all().filter((e) => parse(e.date)).sort(sortEv);
        const byDay = new Map();
        for (const e of all) { if (!byDay.has(e.date)) byDay.set(e.date, []); byDay.get(e.date).push(e); }
        const first = new Date(viewY, viewM, 1);
        monthLabel.textContent = first.toLocaleString(undefined, { month: 'long', year: 'numeric' });
        const offset = (first.getDay() + 6) % 7;
        const daysIn = new Date(viewY, viewM + 1, 0).getDate();
        const cells = Math.ceil((offset + daysIn) / 7) * 7;
        const todayIso = iso(new Date());
        const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleString(undefined, { weekday: 'short' }));
        grid.replaceChildren(
          ...wd.map((w) => h('div', { class: 'cal-wd', 'aria-hidden': 'true' }, w)),
          ...Array.from({ length: cells }, (_, i) => {
            const d = new Date(viewY, viewM, 1 - offset + i);
            const key = iso(d);
            const evs = byDay.get(key) || [];
            const out = d.getMonth() !== viewM;
            return h('button', {
              type: 'button',
              class: `cal-day${out ? ' cal-out' : ''}${key === todayIso ? ' cal-today' : ''}`,
              'aria-pressed': String(key === selected),
              'aria-label': `${longDate(d)}${key === todayIso ? ', today' : ''}: ${evs.length ? `${evs.length} event${evs.length === 1 ? '' : 's'}` : 'no events'}`,
              onclick: () => { if (out) { viewY = d.getFullYear(); viewM = d.getMonth(); } select(key); },
            },
              h('span', { class: 'cal-n', 'aria-hidden': 'true' }, String(d.getDate())),
              ...evs.slice(0, 3).map((e) => h('span', { class: 'cal-ev', 'aria-hidden': 'true', style: { borderLeftColor: kindOf(e.kind).color } },
                `${validTime(e.time) ? `${e.time} ` : ''}${e.title || 'Untitled'}`)),
              evs.length > 3 ? h('span', { class: 'cal-more', 'aria-hidden': 'true' }, `+${evs.length - 3} more`) : null,
              evs.length ? h('span', { class: 'cal-dots', 'aria-hidden': 'true' },
                ...evs.slice(0, 4).map((e) => h('span', { class: 'cal-dot', style: { background: kindOf(e.kind).color } }))) : null);
          }));

        const sd = parse(selected) || new Date();
        dayTitle.textContent = `${selected === todayIso ? 'Today · ' : ''}${longDate(sd)}`;
        const dayEvs = byDay.get(selected) || [];
        dayList.replaceChildren(...(dayEvs.length ? dayEvs.map((e) => card(e, false)) : [h('p', { class: 'muted', style: { margin: '0' } }, 'No events on this day. Add one below.')]));

        const up = all.filter((e) => e.date >= todayIso).slice(0, 6);
        upList.replaceChildren(...(up.length ? up.map((e) => card(e, true)) : [h('p', { class: 'muted', style: { margin: '0' } }, 'Nothing coming up.')]));
      }

      const shiftMonth = (n) => { const d = new Date(viewY, viewM + n, 1); viewY = d.getFullYear(); viewM = d.getMonth(); draw(); };

      const demoBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        const list = clients.all().filter((c) => c.status !== 'churned');
        const daysIn = new Date(viewY, viewM + 1, 0).getDate();
        DEMO.forEach(([t, k, tm]) => {
          const c = list.length ? list[Math.floor(Math.random() * list.length)] : null;
          const day = 1 + Math.floor(Math.random() * daysIn);
          events.add({ title: t, date: iso(new Date(viewY, viewM, day)), time: tm, kind: k, clientId: c ? c.id : '', clientName: c ? (c.name || 'Unnamed client') : '', notes: '', demo: true });
        });
        toast('📅 Demo events added to this month');
        draw();
      } }, 'Add demo events');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Plan meetings, calls and deadlines. Link events to clients. Saved only in this browser.'),
          demoBtn),
        h('div', { class: 'card', style: { padding: '12px' } },
          h('div', { class: 'row', style: { flexWrap: 'nowrap', marginBottom: '10px' } },
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Previous month', onclick: () => shiftMonth(-1) }, '←'),
            monthLabel,
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Next month', onclick: () => shiftMonth(1) }, '→')),
          grid,
          h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } },
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { const t = new Date(); viewY = t.getFullYear(); viewM = t.getMonth(); select(iso(t)); } }, 'Today'))),
        h('section', { 'aria-label': 'Selected day', style: { marginTop: '18px', scrollMarginTop: '12px' } },
          dayTitle,
          dayList),
        h('div', { class: 'card', style: { marginTop: '16px' } },
          formTitle,
          h('label', { for: 'cal-title' }, 'Title'), title,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'cal-date' }, 'Date'), date),
            h('div', {}, h('label', { for: 'cal-time' }, 'Time (optional)'), time),
            h('div', {}, h('label', { for: 'cal-kind' }, 'Type'), kind),
            h('div', {}, h('label', { for: 'cal-client' }, 'Client'), clientSel)),
          h('label', { for: 'cal-notes' }, 'Notes'), notes,
          h('div', { class: 'row', style: { marginTop: '12px' } }, saveBtn, cancelBtn,
            h('button', { class: 'btn line sm', type: 'button', onclick: () => go('clients') }, '👥 Open Clients'))),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Coming up'),
        upList,
      );

      resetForm();
      if (prefillClient) {
        const c = clients.get(prefillClient);
        prefillClient = null;
        if (c) {
          clientSel.value = c.id;
          toast(`Adding an event for ${c.name || 'client'}`);
          setTimeout(() => { if (title.isConnected) { title.scrollIntoView({ block: 'center' }); title.focus(); } }, 0);
        }
      }
      draw();
    },
  });
})();
