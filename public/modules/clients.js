// Clients: a demo client directory seeded with 50 funky generated fake clients (demo data, stored locally).
// (Renamed from "Users": old saved data and #/users links are moved over.)
// Emails only use reserved example domains; addresses are fictional streets on real island/territory names.
(() => {
  // One-time move from the old "Users" module: keep each visitor's saved list and send old links here.
  try {
    const OLD = 'saasfactory.users', NEW = 'saasfactory.clients';
    if (localStorage.getItem(OLD) !== null) {
      if (localStorage.getItem(NEW) === null) {
        localStorage.setItem(NEW, localStorage.getItem(OLD));
        const v = localStorage.getItem('saasfactory-meta.usersSeedVersion');
        if (v !== null) localStorage.setItem('saasfactory-meta.clientsSeedVersion', v);
      }
      localStorage.removeItem(OLD); localStorage.removeItem('saasfactory-meta.usersSeedVersion');
    }
  } catch { /* storage blocked */ }
  if (/^#\/?users\b/.test(location.hash)) history.replaceState(null, '', '#/clients');

  const FIRST = ['Ziggy', 'Captain', 'Disco', 'Bubbles', 'Professor', 'Waffles', 'Cosmo', 'Pixel', 'Noodle', 'Sparkle', 'Biscuit', 'Turbo', 'Lady', 'Groovy', 'Mango', 'Sir', 'Jellybean', 'Rocket', 'Doodle', 'Pepper'];
  const LAST = ['Moonwhistle', 'Noodleberg', 'Pickles', 'Fizzlebottom', 'Wobblesworth', 'McSprinkles', 'Thunderpants', 'Bananahammock', 'Glitterbeard', 'Puddingfoot', 'Snorkelton', 'Zoomberry', 'Quackenbush', 'Featherfluff', 'Bongo', 'Tangerine', 'Wigglesby', 'Cheddarwick'];
  const DOMAINS = ['funky.example', 'party.example.test', 'disco.example', 'groove.test', 'silly.example.com', 'wacky.example.org'];
  const STREETS = ['Coconut Lane', 'Lagoon Loop', 'Seagull Reef', 'Flip-Flop Avenue', 'Hammock Row', 'Pineapple Parade', 'Sandcastle Close', 'Snorkel Street', 'Mermaid Mews', 'Conch Shell Court', 'Tiki Torch Terrace', 'Sunburn Boulevard', 'Parrot Perch Path', 'Mango Tango Way'];
  const PLACES = [
    ['Palm Cove', 'Cayman Islands'], ['Bora Bora', 'French Polynesia'], ['Mahé', 'Seychelles'], ['Turtle Bay', 'Maldives'],
    ['Coral Point', 'Fiji'], ['Pink Sands', 'Bermuda'], ['Breezy Bight', 'Aruba'], ["Nuku'alofa", 'Tonga'],
    ['Port Vila', 'Vanuatu'], ['Flamingo Flats', 'Mauritius'], ['Puffin Harbour', 'Faroe Islands'], ['Ponta Delgada', 'Azores, Portugal'],
    ['Hibiscus Hollow', 'Samoa'], ['Rarotonga', 'Cook Islands'], ['Seashell Shore', 'Turks and Caicos Islands'], ['Lazy Lagoon', 'British Virgin Islands'],
  ];
  const PLANS = ['Free', 'Pro', 'Enterprise'];
  const STATUSES = ['lead', 'active', 'churned'];
  // Older saves used app-user fields (role, invited/suspended): map them to client fields.
  const PLAN_FROM_ROLE = { Admin: 'Enterprise', Member: 'Pro', Viewer: 'Free' };
  const STATUS_FROM_OLD = { active: 'active', invited: 'lead', suspended: 'churned' };
  const SEED_VERSION = '2';
  const VERSION_KEY = 'saasfactory-meta.clientsSeedVersion'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const num = (max) => 1 + Math.floor(Math.random() * max);
  const YEAR = 365 * 24 * 60 * 60 * 1000;
  const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');

  function address() {
    const [town, place] = pick(PLACES);
    const street = Math.random() < 0.2 ? `Hut ${num(9)}, ${pick(STREETS)}` : `${num(99)} ${pick(STREETS)}`;
    return `${street}, ${town}, ${place}`;
  }

  function seed(clients) {
    const seen = new Set();
    let made = 0;
    while (made < 50) {
      const first = pick(FIRST); const last = pick(LAST);
      const key = `${slug(first)}.${slug(last)}`;
      if (seen.has(key) && seen.size < FIRST.length * LAST.length) continue;
      seen.add(key);
      clients.add({
        name: `${first} ${last}`,
        email: `${key}@${pick(DOMAINS)}`,
        address: address(),
        plan: (() => { const r = Math.random(); return r < 0.5 ? 'Free' : r < 0.85 ? 'Pro' : 'Enterprise'; })(),
        status: (() => { const r = Math.random(); return r < 0.65 ? 'active' : r < 0.85 ? 'lead' : 'churned'; })(),
        signup: Date.now() - Math.floor(Math.random() * YEAR),
        demo: true,
      });
      made++;
    }
    try { localStorage.setItem(VERSION_KEY, SEED_VERSION); } catch { /* full */ }
  }

  const statusColor = { lead: '#FFB06D', active: '#5fd38d', churned: '#FF7369' };
  const planColor = { Free: '#8b8f98', Pro: '#7dd3fc', Enterprise: '#c084fc' };

  Factory.register({
    id: 'clients', name: 'Clients', icon: '👥', order: 20,
    render(el, { h, store, toast, emit }) {
      const clients = store('clients');
      let version = null;
      try { version = localStorage.getItem(VERSION_KEY); } catch { /* ignore */ }
      if (version !== SEED_VERSION) {
        // One-time upgrade: replace old demo clients with the funky set.
        clients.all().forEach((u) => clients.remove(u.id));
        seed(clients);
        emit('clients:changed', clients.all());
      } else if (clients.all().length === 0) { seed(clients); emit('clients:changed', clients.all()); }
      for (const c of clients.all()) {
        if (c.plan && STATUSES.includes(c.status)) continue;
        const { role, ...rest } = c;
        clients.remove(c.id);
        clients.add({ ...rest, plan: PLANS.includes(c.plan) ? c.plan : PLAN_FROM_ROLE[role] || 'Free', status: STATUS_FROM_OLD[c.status] || (STATUSES.includes(c.status) ? c.status : 'lead') });
      }

      let openId = null;
      const search = h('input', { type: 'search', placeholder: 'Search by name, email or address…', 'aria-label': 'Search clients' });

      // Expanded detail panel for one client; other modules can add to it via the "clients:detail" event.
      const detailRow = (u) => {
        const slot = h('div');
        const fact = (label, value) => h('div', { style: { minWidth: '0' } },
          h('div', { class: 'muted', style: { fontSize: '12px' } }, label),
          h('div', { style: { wordBreak: 'break-word' } }, value));
        const row = h('tr', {}, h('td', { colspan: 6, id: `cl-detail-${u.id}`, style: { background: '#101118' } },
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' } },
            fact('Email', u.email || '—'), fact('Mailing address', u.address || '—'), fact('Plan', u.plan || '—'),
            fact('Status', u.status || '—'), fact('Client since', u.signup ? new Date(u.signup).toLocaleDateString() : '—')),
          slot));
        emit('clients:detail', { el: slot, client: u });
        return row;
      };
      const count = h('span', { class: 'muted', style: { fontSize: '13px' } });
      const tbody = h('tbody');
      // Other modules can add small things under each client's name via the "clients:row" event.
      const rowSlot = (u) => { const s = h('div'); emit('clients:row', { el: s, client: u }); return s; };

      const draw = () => {
        const q = search.value.trim().toLowerCase();
        const rows = clients.all()
          .filter((u) => !q || [u.name, u.email, u.address].some((f) => (f || '').toLowerCase().includes(q)))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        count.textContent = `${rows.length} of ${clients.all().length} clients`;
        tbody.replaceChildren(...rows.flatMap((u) => [h('tr', {},
          h('td', {},
            h('button', {
              type: 'button', 'aria-expanded': String(openId === u.id), 'aria-controls': `cl-detail-${u.id}`,
              style: { background: 'none', border: '0', padding: '0', color: 'inherit', font: 'inherit', fontWeight: '700', textAlign: 'left', cursor: 'pointer', textDecoration: 'underline dotted', textUnderlineOffset: '3px' },
              onclick: () => { openId = openId === u.id ? null : u.id; draw(); },
            }, `${openId === u.id ? '▾' : '▸'} ${u.name}`),
            h('div', { class: 'muted', style: { fontSize: '12px', wordBreak: 'break-all' } }, u.email),
            rowSlot(u),
            u.address ? h('div', { class: 'muted show-sm', style: { fontSize: '12px' } }, `📬 ${u.address}`) : null),
          h('td', { class: 'hide-sm', style: { fontSize: '13px' } }, u.address || '—'),
          h('td', { class: 'hide-sm' }, h('span', { class: 'pill', style: { color: planColor[u.plan] || '#ccc', borderColor: planColor[u.plan] || '#2b2e3a' } }, u.plan || '—')),
          h('td', {}, h('span', { class: 'pill', style: { color: statusColor[u.status] || '#ccc', borderColor: statusColor[u.status] || '#2b2e3a' } }, u.status)),
          h('td', { class: 'hide-sm' }, new Date(u.signup).toLocaleDateString()),
          h('td', { style: { textAlign: 'right' } }, h('button', {
            class: 'btn line sm', type: 'button', 'aria-label': `Delete ${u.name}`,
            onclick: () => { if (openId === u.id) openId = null; clients.remove(u.id); emit('clients:changed', clients.all()); toast('Client deleted'); draw(); },
          }, 'Delete'))), openId === u.id ? detailRow(u) : null].filter(Boolean)));
        if (!rows.length) tbody.append(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'No clients match your search.')));
      };

      search.addEventListener('input', draw);

      const reset = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!confirm('Delete all clients and generate 50 new funky demo clients?')) return;
        clients.all().forEach((u) => clients.remove(u.id));
        seed(clients);
        emit('clients:changed', clients.all());
        toast('Demo clients reset');
        draw();
      } }, 'Reset demo clients');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'pill demo' }, 'Demo data'), reset),
        h('p', { class: 'muted', style: { margin: '0 0 12px', fontSize: '13px' } }, 'Tap a client name to see their details and today\'s business horoscope.'),
        h('div', { class: 'card' },
          search,
          h('div', { style: { margin: '8px 0 4px' } }, count),
          h('div', { class: 'table-wrap' },
            h('table', {},
              h('thead', {}, h('tr', {},
                h('th', {}, 'Client'), h('th', { class: 'hide-sm' }, 'Mailing address'), h('th', { class: 'hide-sm' }, 'Plan'), h('th', {}, 'Status'),
                h('th', { class: 'hide-sm' }, 'Client since'), h('th', {}, h('span', { class: 'sr-only' }, 'Actions')))),
              tbody))),
      );
      draw();
    },
  });
})();
