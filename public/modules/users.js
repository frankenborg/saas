// Users: a demo user directory seeded with 50 funky generated fake users (demo data, stored locally).
// Emails only use reserved example domains; addresses are fictional streets on real island/territory names.
(() => {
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
  const ROLES = ['Admin', 'Member', 'Viewer'];
  const STATUSES = ['active', 'invited', 'suspended'];
  const SEED_VERSION = '2';
  const VERSION_KEY = 'saasfactory-meta.usersSeedVersion'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const num = (max) => 1 + Math.floor(Math.random() * max);
  const YEAR = 365 * 24 * 60 * 60 * 1000;
  const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');

  function address() {
    const [town, place] = pick(PLACES);
    const street = Math.random() < 0.2 ? `Hut ${num(9)}, ${pick(STREETS)}` : `${num(99)} ${pick(STREETS)}`;
    return `${street}, ${town}, ${place}`;
  }

  function seed(users) {
    const seen = new Set();
    let made = 0;
    while (made < 50) {
      const first = pick(FIRST); const last = pick(LAST);
      const key = `${slug(first)}.${slug(last)}`;
      if (seen.has(key) && seen.size < FIRST.length * LAST.length) continue;
      seen.add(key);
      users.add({
        name: `${first} ${last}`,
        email: `${key}@${pick(DOMAINS)}`,
        address: address(),
        role: Math.random() < 0.1 ? 'Admin' : pick(ROLES.slice(1).concat('Member')),
        status: Math.random() < 0.75 ? 'active' : pick(STATUSES.slice(1)),
        signup: Date.now() - Math.floor(Math.random() * YEAR),
        demo: true,
      });
      made++;
    }
    try { localStorage.setItem(VERSION_KEY, SEED_VERSION); } catch { /* full */ }
  }

  const statusColor = { active: '#5fd38d', invited: '#FFB06D', suspended: '#FF7369' };

  Factory.register({
    id: 'users', name: 'Users', icon: '👥', order: 20,
    render(el, { h, store, toast, emit }) {
      const users = store('users');
      let version = null;
      try { version = localStorage.getItem(VERSION_KEY); } catch { /* ignore */ }
      if (version !== SEED_VERSION) {
        // One-time upgrade: replace old demo users with the funky set.
        users.all().forEach((u) => users.remove(u.id));
        seed(users);
        emit('users:changed', users.all());
      } else if (users.all().length === 0) { seed(users); emit('users:changed', users.all()); }

      const search = h('input', { type: 'search', placeholder: 'Search by name, email or address…', 'aria-label': 'Search users' });
      const count = h('span', { class: 'muted', style: { fontSize: '13px' } });
      const tbody = h('tbody');

      const draw = () => {
        const q = search.value.trim().toLowerCase();
        const rows = users.all()
          .filter((u) => !q || [u.name, u.email, u.address].some((f) => (f || '').toLowerCase().includes(q)))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        count.textContent = `${rows.length} of ${users.all().length} users`;
        tbody.replaceChildren(...rows.map((u) => h('tr', {},
          h('td', {},
            h('div', { style: { fontWeight: '700' } }, u.name),
            h('div', { class: 'muted', style: { fontSize: '12px', wordBreak: 'break-all' } }, u.email),
            u.address ? h('div', { class: 'muted show-sm', style: { fontSize: '12px' } }, `📬 ${u.address}`) : null),
          h('td', { class: 'hide-sm', style: { fontSize: '13px' } }, u.address || '—'),
          h('td', { class: 'hide-sm' }, u.role),
          h('td', {}, h('span', { class: 'pill', style: { color: statusColor[u.status] || '#ccc', borderColor: statusColor[u.status] || '#2b2e3a' } }, u.status)),
          h('td', { class: 'hide-sm' }, new Date(u.signup).toLocaleDateString()),
          h('td', { style: { textAlign: 'right' } }, h('button', {
            class: 'btn line sm', type: 'button', 'aria-label': `Delete ${u.name}`,
            onclick: () => { users.remove(u.id); emit('users:changed', users.all()); toast('User deleted'); draw(); },
          }, 'Delete')))));
        if (!rows.length) tbody.append(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'No users match your search.')));
      };

      search.addEventListener('input', draw);

      const reset = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!confirm('Delete all users and generate 50 new funky demo users?')) return;
        users.all().forEach((u) => users.remove(u.id));
        seed(users);
        emit('users:changed', users.all());
        toast('Demo users reset');
        draw();
      } }, 'Reset demo users');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'pill demo' }, 'Demo data'), reset),
        h('div', { class: 'card' },
          search,
          h('div', { style: { margin: '8px 0 4px' } }, count),
          h('div', { class: 'table-wrap' },
            h('table', {},
              h('thead', {}, h('tr', {},
                h('th', {}, 'User'), h('th', { class: 'hide-sm' }, 'Mailing address'), h('th', { class: 'hide-sm' }, 'Role'), h('th', {}, 'Status'),
                h('th', { class: 'hide-sm' }, 'Signed up'), h('th', {}, h('span', { class: 'sr-only' }, 'Actions')))),
              tbody))),
      );
      draw();
    },
  });
})();
