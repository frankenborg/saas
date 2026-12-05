// Birthdays: a birthday (month + day) on each client, saved as "MM-DD" in the client's record
// (field "birthday" in the "clients" store). Adds an editor to the client detail panel, a 🎂 badge on
// client rows when the birthday is within a week, an "Upcoming birthdays" Dashboard widget and a
// Birthdays module. Emits "birthdays:changed". Local only.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const SOON = 30;
  const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(undefined, { month: 'long' }));
  const MAXD = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const pad = (n) => String(n).padStart(2, '0');

  function parseBd(s) {
    const m = /^(?:\d{4}-)?(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    const mo = +m[1], d = +m[2];
    if (mo < 1 || mo > 12 || d < 1 || d > MAXD[mo - 1]) return null;
    return { mo, d };
  }
  function next(bd) {
    const now = new Date();
    const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    for (let y = t0.getFullYear(); y <= t0.getFullYear() + 1; y++) {
      const last = new Date(y, bd.mo, 0).getDate();
      const dt = new Date(y, bd.mo - 1, Math.min(bd.d, last));
      if (dt >= t0) return { date: dt, days: Math.round((dt - t0) / DAY) };
    }
    return { date: t0, days: 0 };
  }
  const label = (bd) => `${MONTHS[bd.mo - 1]} ${bd.d}`;
  const when = (n) => (n === 0 ? 'today 🎉' : n === 1 ? 'tomorrow' : `in ${n} days`);
  const clientsStore = () => Factory.store('clients');

  function withBirthdays() {
    return clientsStore().all()
      .map((c) => { const bd = parseBd(c.birthday); return bd ? { c, bd, ...next(bd) } : null; })
      .filter(Boolean)
      .sort((a, b) => a.days - b.days || String(a.c.name || '').localeCompare(String(b.c.name || '')));
  }
  const upcoming = (within) => withBirthdays().filter((x) => x.days <= within);

  function say(text) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = text; t.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 2500);
  }

  // Month + day picker for one client. Calls onDone() after saving or clearing.
  function editor(client, onDone) {
    const h = Factory.h;
    const cur = parseBd(client.birthday);
    const mId = `bd-m-${client.id}`, dId = `bd-d-${client.id}`;
    const month = h('select', { id: mId }, h('option', { value: '' }, '—'), ...MONTHS.map((n, i) => h('option', { value: String(i + 1) }, n)));
    const day = h('select', { id: dId }, h('option', { value: '' }, '—'), ...Array.from({ length: 31 }, (_, i) => h('option', { value: String(i + 1) }, String(i + 1))));
    if (cur) { month.value = String(cur.mo); day.value = String(cur.d); }
    const info = h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '6px' }, 'aria-live': 'polite' });
    const showInfo = (bd) => {
      if (!bd) { info.textContent = 'No birthday saved yet.'; return; }
      const n = next(bd);
      info.textContent = `🎂 ${label(bd)} · next birthday ${when(n.days)}`;
    };
    showInfo(cur);
    const save = () => {
      const mo = Number(month.value), d = Number(day.value);
      if (!mo || !d) { say('Pick a month and a day'); return; }
      if (d > MAXD[mo - 1]) { say(`${MONTHS[mo - 1]} has no day ${d}`); day.focus(); return; }
      if (!clientsStore().get(client.id)) { say('That client is gone'); return; }
      const value = `${pad(mo)}-${pad(d)}`;
      clientsStore().update(client.id, { birthday: value });
      client.birthday = value;
      Factory.emit('birthdays:changed', { clientId: client.id, birthday: value });
      showInfo(parseBd(value));
      say(`🎂 Birthday saved for ${client.name || 'client'}`);
      if (onDone) onDone();
    };
    const clear = () => {
      if (!parseBd(client.birthday)) { say('No birthday to clear'); return; }
      clientsStore().update(client.id, { birthday: '' });
      client.birthday = '';
      month.value = ''; day.value = '';
      Factory.emit('birthdays:changed', { clientId: client.id, birthday: '' });
      showInfo(null);
      say('Birthday cleared');
      if (onDone) onDone();
    };
    return h('div', {},
      h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' } },
        h('div', {}, h('label', { for: mId }, 'Month'), month),
        h('div', {}, h('label', { for: dId }, 'Day'), day)),
      h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'btn sm', type: 'button', onclick: save }, 'Save birthday'),
        h('button', { class: 'btn line sm', type: 'button', onclick: clear }, 'Clear')),
      info);
  }

  // Client detail panel: birthday editor.
  Factory.on('clients:detail', ({ el, client }) => {
    if (!el || !client) return;
    const h = Factory.h;
    el.append(h('section', { class: 'card', 'aria-label': `Birthday of ${client.name || 'this client'}`, style: { marginTop: '10px' } },
      h('h3', {}, '🎂 Birthday'),
      editor(client)));
  });

  // Client rows: badge when the birthday is within a week (placed next to other add-ons, not inside them).
  Factory.on('clients:row', ({ el, client }) => {
    if (!el || !client) return;
    const bd = parseBd(client.birthday);
    if (!bd) return;
    const n = next(bd);
    if (n.days > 7) return;
    const badge = Factory.h('div', { style: { fontSize: '12px', color: '#FFB06D', fontWeight: '700', marginTop: '2px' } }, `🎂 Birthday ${when(n.days)}`);
    setTimeout(() => { if (el.isConnected && el.parentNode) el.before(badge); }, 0);
  });

  // Dashboard widget.
  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const list = upcoming(SOON);
    el.append(h('div', { class: 'card', style: { marginTop: '12px' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('h3', { style: { margin: '0' } }, h('span', { 'aria-hidden': 'true' }, '🎂 '), 'Upcoming birthdays'),
        h('button', { class: 'btn line sm', type: 'button', onclick: () => go('birthdays') }, 'Open birthdays')),
      list.length
        ? h('ul', { style: { listStyle: 'none', margin: '10px 0 0', padding: '0', display: 'grid', gap: '6px' } },
          ...list.slice(0, 6).map((x) => h('li', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } },
            h('span', { style: { minWidth: '0', wordBreak: 'break-word', fontWeight: x.days === 0 ? '800' : '600' } }, `🎂 ${x.c.name || 'Unnamed client'}`),
            h('span', { class: 'muted', style: { fontSize: '13px', whiteSpace: 'nowrap' } }, `${label(x.bd)} · ${when(x.days)}`))),
          list.length > 6 ? h('li', { class: 'muted', style: { fontSize: '12px' } }, `+ ${list.length - 6} more in the next ${SOON} days`) : null)
        : h('p', { class: 'muted', style: { margin: '8px 0 0', fontSize: '13px' } }, `No client birthdays in the next ${SOON} days.`)));
  });

  Factory.register({
    id: 'birthdays', name: 'Birthdays', icon: '🎂', order: 21,
    render(el, { h, toast, go }) {
      const soonBox = h('div', { class: 'list' });
      const allBody = h('tbody');
      const pickSel = h('select', { id: 'bd-client' });
      const editBox = h('div');

      function drawPicker() {
        const keep = pickSel.value;
        const list = clientsStore().all().slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
        pickSel.replaceChildren(...list.map((c) => h('option', { value: c.id }, `${c.name || 'Unnamed client'}${parseBd(c.birthday) ? ' 🎂' : ''}`)));
        if (!list.length) { editBox.replaceChildren(h('p', { class: 'muted' }, 'No clients yet. Open Clients to create the demo list.')); return; }
        pickSel.value = list.some((c) => c.id === keep) ? keep : list[0].id;
        drawEditor();
      }
      function drawEditor() {
        const c = clientsStore().get(pickSel.value);
        editBox.replaceChildren(c ? editor({ ...c }, () => { drawLists(); const v = pickSel.value; drawPickerLabels(v); }) : h('p', { class: 'muted' }, 'Pick a client.'));
      }
      function drawPickerLabels(v) {
        for (const o of pickSel.options) {
          const c = clientsStore().get(o.value);
          if (c) o.textContent = `${c.name || 'Unnamed client'}${parseBd(c.birthday) ? ' 🎂' : ''}`;
        }
        pickSel.value = v;
      }
      pickSel.addEventListener('change', drawEditor);

      function drawLists() {
        const all = withBirthdays();
        const soon = all.filter((x) => x.days <= SOON);
        soonBox.replaceChildren(...(soon.length ? soon.map((x) => h('div', { class: 'card', style: { borderLeft: `3px solid ${x.days <= 7 ? '#FFB06D' : '#2b2e3a'}` } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `🎂 ${x.c.name || 'Unnamed client'}`),
            h('span', { class: 'pill', style: x.days === 0 ? { color: '#FFB06D', borderColor: '#FFB06D' } : null }, when(x.days))),
          h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } }, `${label(x.bd)} · ${x.date.toLocaleDateString(undefined, { weekday: 'long' })}`)))
          : [h('p', { class: 'muted' }, `No birthdays in the next ${SOON} days.`)]));
        allBody.replaceChildren(...(all.length ? all.map((x) => h('tr', {},
          h('td', { style: { wordBreak: 'break-word' } }, x.c.name || 'Unnamed client'),
          h('td', {}, label(x.bd)),
          h('td', { class: 'hide-sm' }, when(x.days)),
          h('td', { style: { textAlign: 'right' } }, h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Clear birthday of ${x.c.name || 'client'}`, onclick: () => {
            clientsStore().update(x.c.id, { birthday: '' });
            Factory.emit('birthdays:changed', { clientId: x.c.id, birthday: '' });
            toast('Birthday cleared');
            drawLists(); drawPicker();
          } }, 'Clear'))))
          : [h('tr', {}, h('td', { colspan: 4, class: 'muted' }, 'No birthdays saved yet.'))]));
      }

      const demoBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        const missing = clientsStore().all().filter((c) => !parseBd(c.birthday));
        if (!missing.length) { toast('Every client already has a birthday'); return; }
        missing.forEach((c) => {
          const mo = 1 + Math.floor(Math.random() * 12);
          const d = 1 + Math.floor(Math.random() * (mo === 2 ? 28 : MAXD[mo - 1]));
          clientsStore().update(c.id, { birthday: `${pad(mo)}-${pad(d)}` });
        });
        Factory.emit('birthdays:changed', {});
        toast(`🎂 ${missing.length} client${missing.length === 1 ? '' : 's'} got a demo birthday`);
        drawLists(); drawPicker();
      } }, 'Give demo birthdays');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Never miss a client\'s birthday. Saved only in this browser.'),
          h('div', { class: 'row' }, demoBtn, h('button', { class: 'btn line sm', type: 'button', onclick: () => go('clients') }, '👥 Open Clients'))),
        h('h2', { style: { fontSize: '17px', margin: '8px 0 0' } }, `Next ${SOON} days`),
        soonBox,
        h('div', { class: 'card', style: { marginTop: '16px' } },
          h('h3', {}, '✏️ Set a birthday'),
          h('label', { for: 'bd-client' }, 'Client'), pickSel,
          editBox),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 10px' } }, 'All birthdays'),
        h('div', { class: 'card' }, h('div', { class: 'table-wrap' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Client'), h('th', {}, 'Birthday'), h('th', { class: 'hide-sm' }, 'Next'), h('th', {}, h('span', { class: 'sr-only' }, 'Actions')))),
          allBody))),
      );
      drawPicker();
      drawLists();
    },
  });
})();
