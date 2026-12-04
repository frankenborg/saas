// Invoices: invoices linked to clients, each with a mood that gets more anxious the longer it is overdue.
// calm (not overdue or paid) → nervous (1–14 days late) → panicking (15–44) → haunting your dreams (45+).
// Data lives in the "invoices" store (local only); client names are copied in so invoices survive client deletion.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const MOODS = [
    { id: 'calm', label: 'Calm', emoji: '😌', color: '#5fd38d', min: -Infinity },
    { id: 'nervous', label: 'Nervous', emoji: '😬', color: '#FFB06D', min: 1 },
    { id: 'panicking', label: 'Panicking', emoji: '😱', color: '#FF7369', min: 15 },
    { id: 'haunting', label: 'Haunting your dreams', emoji: '👻', color: '#c084fc', min: 45 },
  ];
  const LINES = {
    calm: (d) => (d < 0 ? `Due in ${-d} day${d === -1 ? '' : 's'}. Sipping herbal tea.` : 'Due today. Still zen. Mostly.'),
    nervous: (d) => `${d} day${d === 1 ? '' : 's'} overdue. Checking the inbox every five minutes.`,
    panicking: (d) => `${d} days overdue! Pacing the hallway, refreshing the bank app.`,
    haunting: (d) => `${d} days overdue. It rattles chains at 3 a.m. and whispers "net 30"…`,
  };
  const SEVERITY = { calm: 0, nervous: 1, panicking: 2, haunting: 3 };
  const DESCS = ['Synergy consulting retainer', 'Website rebrand (round 7)', 'Emergency PowerPoint polish', 'Quarterly vibe check', 'Cloud migration (to a nicer cloud)', 'Bespoke spreadsheet artistry', 'Meeting about the meeting'];

  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const daysLate = (due) => { const d = parse(due); return d ? Math.round((today() - d) / DAY) : 0; };
  const moodOf = (inv) => {
    if (inv.paid) return { ...MOODS[0], line: 'Paid in full. At peace. 🕊️' };
    const d = daysLate(inv.due);
    const m = MOODS.slice().reverse().find((x) => d >= x.min) || MOODS[0];
    return { ...m, line: LINES[m.id](d) };
  };

  // Gentle animations; switched off for people who prefer reduced motion.
  const css = document.createElement('style');
  css.textContent = `
    @keyframes inv-shake { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-2px) rotate(-3deg) } 75% { transform: translateX(2px) rotate(3deg) } }
    @keyframes inv-float { 0%,100% { transform: translateY(0); opacity: 1 } 50% { transform: translateY(-4px); opacity: .6 } }
    .inv-emoji { display: inline-block; font-size: 26px; line-height: 1; }
    .inv-panicking .inv-emoji { animation: inv-shake .35s infinite; }
    .inv-haunting .inv-emoji { animation: inv-float 2.4s ease-in-out infinite; }
    .inv-haunting { box-shadow: 0 0 18px rgba(192,132,252,.18); }
    .inv-chip[aria-pressed="true"] { background: #1f2130; color: #fff; }
    @media (prefers-reduced-motion: reduce) { .inv-emoji { animation: none !important; } }`;
  document.head.append(css);

  Factory.register({
    id: 'invoices', name: 'Invoices', icon: '🧾', order: 25,
    render(el, { h, store, toast, emit, go }) {
      const invoices = store('invoices');
      const clients = store('clients');
      let filter = 'all';

      const clientList = () => clients.all().slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      const clientSel = h('select', { id: 'inv-client' });
      const amount = h('input', { id: 'inv-amount', type: 'number', min: 0, max: 100000000, step: '0.01', inputmode: 'decimal', placeholder: 'e.g. 1200' });
      const due = h('input', { id: 'inv-due', type: 'date', value: iso(new Date(Date.now() + 14 * DAY)) });
      const desc = h('input', { id: 'inv-desc', maxlength: 120, placeholder: 'What is this invoice for?' });
      const formBody = h('div');

      function drawForm() {
        const list = clientList();
        if (!list.length) {
          formBody.replaceChildren(
            h('p', { class: 'muted' }, 'Invoices need a client, and there are none yet.'),
            h('button', { class: 'btn', type: 'button', onclick: () => go('clients') }, 'Open Clients'));
          return;
        }
        const keep = clientSel.value;
        clientSel.replaceChildren(h('option', { value: '' }, 'Choose a client…'), ...list.map((c) => h('option', { value: c.id }, c.name || 'Unnamed client')));
        if (list.some((c) => c.id === keep)) clientSel.value = keep;
        formBody.replaceChildren(
          h('label', { for: 'inv-client' }, 'Client'), clientSel,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'inv-amount' }, 'Amount ($)'), amount),
            h('div', {}, h('label', { for: 'inv-due' }, 'Due date'), due)),
          h('label', { for: 'inv-desc' }, 'Description'), desc,
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: create }, 'Create invoice'),
            h('button', { class: 'btn line sm', type: 'button', onclick: demo }, 'Add demo invoices')));
      }

      function create() {
        const c = clients.get(clientSel.value);
        const amt = Math.round(Number(amount.value) * 100) / 100;
        if (!c) { toast('Choose a client first'); return; }
        if (!Number.isFinite(amt) || amt <= 0) { toast('Enter an amount above zero'); return; }
        if (!parse(due.value)) { toast('Pick a due date'); return; }
        const rec = invoices.add({ clientId: c.id, clientName: c.name || 'Unnamed client', amount: amt, due: due.value, description: desc.value.trim().slice(0, 120), paid: false });
        emit('invoices:created', rec);
        amount.value = ''; desc.value = '';
        toast(`Invoice created — currently ${moodOf(rec).label.toLowerCase()}`);
        draw();
      }

      function demo() {
        const list = clientList();
        if (!list.length) return;
        [-20, -3, 0, 5, 12, 22, 38, 60, 120].forEach((late) => {
          const c = list[Math.floor(Math.random() * list.length)];
          invoices.add({
            clientId: c.id, clientName: c.name || 'Unnamed client',
            amount: Math.round((150 + Math.random() * 9000) * 100) / 100,
            due: iso(new Date(today().getTime() - late * DAY)),
            description: DESCS[Math.floor(Math.random() * DESCS.length)], paid: false, demo: true,
          });
        });
        toast('Demo invoices added — brace yourself'); draw();
      }

      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Filter by mood', style: { margin: '24px 0 0' } });
      const list = h('div', { class: 'list' });

      function draw() {
        drawForm();
        const all = invoices.all().map((inv) => ({ inv, mood: moodOf(inv) }));
        const open = all.filter((x) => !x.inv.paid);
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, 'Outstanding'), h('div', { class: 'big' }, money(open.reduce((s, x) => s + (Number(x.inv.amount) || 0), 0)))),
          ...MOODS.map((m) => {
            const n = open.filter((x) => x.mood.id === m.id).length;
            return h('div', { class: 'card' }, h('h3', {}, `${m.emoji} ${m.label}`), h('div', { class: 'big', style: { color: n ? m.color : '#e9e9ee' } }, n));
          }));

        const opts = [['all', 'All'], ...MOODS.map((m) => [m.id, `${m.emoji} ${m.label}`]), ['paid', '✅ Paid']];
        chips.replaceChildren(...opts.map(([id, label]) => h('button', {
          class: 'btn line sm inv-chip', type: 'button', 'aria-pressed': String(filter === id),
          onclick: () => { filter = id; draw(); },
        }, label)));

        const rows = all
          .filter((x) => filter === 'all' || (filter === 'paid' ? x.inv.paid : !x.inv.paid && x.mood.id === filter))
          .sort((a, b) => (a.inv.paid - b.inv.paid) || (SEVERITY[b.mood.id] - SEVERITY[a.mood.id]) || String(a.inv.due).localeCompare(String(b.inv.due)));
        if (!rows.length) {
          list.replaceChildren(h('p', { class: 'muted' }, all.length ? 'No invoices in this mood.' : 'No invoices yet. Create one above, or add demo invoices.'));
          return;
        }
        list.replaceChildren(...rows.map(({ inv, mood }) => {
          const client = clients.get(inv.clientId);
          const name = client ? client.name : `${inv.clientName || 'Unknown client'} (deleted)`;
          const card = h('div', { class: `card inv-${inv.paid ? 'paid' : mood.id}`, style: { borderColor: inv.paid ? '#1e2029' : mood.color, opacity: inv.paid ? '.75' : '1' } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { class: 'row', style: { alignItems: 'flex-start', flexWrap: 'nowrap', minWidth: '0' } },
                h('span', { class: 'inv-emoji', 'aria-hidden': 'true' }, inv.paid ? '✅' : mood.emoji),
                h('div', { style: { minWidth: '0' } },
                  h('b', { style: { wordBreak: 'break-word' } }, name),
                  h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, inv.description || 'No description'))),
              h('span', { style: { fontWeight: '800', fontSize: '18px', fontVariantNumeric: 'tabular-nums' } }, money(inv.amount))),
            h('div', { class: 'row', style: { marginTop: '8px' } },
              h('span', { class: 'pill', style: { color: inv.paid ? '#5fd38d' : mood.color, borderColor: inv.paid ? '#5fd38d' : mood.color } }, inv.paid ? 'Paid' : mood.label),
              inv.demo ? h('span', { class: 'pill demo' }, 'Demo') : null,
              h('span', { class: 'muted', style: { fontSize: '12px' } }, `Due ${parse(inv.due) ? parse(inv.due).toLocaleDateString() : '—'}`)),
            h('p', { style: { margin: '8px 0 0', fontStyle: 'italic', color: inv.paid ? '#8b8d9a' : mood.color } }, mood.line),
            h('div', { class: 'row', style: { marginTop: '10px' } },
              h('button', { class: inv.paid ? 'btn line sm' : 'btn sm', type: 'button', onclick: () => {
                invoices.update(inv.id, { paid: !inv.paid, paidAt: inv.paid ? null : Date.now() });
                if (!inv.paid) { emit('invoices:paid', invoices.get(inv.id)); toast('Paid! The invoice can finally rest 😌'); } else toast('Invoice reopened');
                draw();
              } }, inv.paid ? 'Reopen' : 'Mark paid'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete invoice for ${name}`, onclick: () => {
                if (!confirm('Delete this invoice?')) return;
                invoices.remove(inv.id); toast('Invoice deleted'); draw();
              } }, 'Delete')));
          // Other modules can add buttons to the actions row and content below it.
          const actions = card.lastElementChild;
          const slot = h('div');
          card.append(slot);
          emit('invoices:card', { el: slot, actions, invoice: inv, client });
          return card;
        }));
      }

      el.append(
        h('p', { class: 'muted' }, 'Bill your clients. Unpaid invoices get more anxious every day they are overdue.'),
        h('div', { class: 'card' }, formBody),
        stats,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Invoices'),
        chips,
        list,
      );
      draw();
    },
  });
})();
