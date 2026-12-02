// Users: a demo user directory seeded with 50 generated fake users (demo data, stored locally).
(() => {
  const FIRST = ['Ada', 'Ben', 'Chloe', 'Diego', 'Emma', 'Farid', 'Grace', 'Hugo', 'Ines', 'Jonas', 'Kira', 'Liam', 'Maya', 'Noah', 'Olga', 'Pablo', 'Quinn', 'Rosa', 'Sami', 'Tara'];
  const LAST = ['Martin', 'Nguyen', 'Schmidt', 'Garcia', 'Rossi', 'Kowalski', 'Dubois', 'Silva', 'Jensen', 'Tanaka', 'Okafor', 'Novak', 'Larsen', 'Haddad', 'Moreau'];
  const ROLES = ['Admin', 'Member', 'Viewer'];
  const STATUSES = ['active', 'invited', 'suspended'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const YEAR = 365 * 24 * 60 * 60 * 1000;

  function seed(users) {
    const seen = new Set();
    let made = 0;
    while (made < 50) {
      const first = pick(FIRST); const last = pick(LAST);
      const key = `${first}.${last}`.toLowerCase();
      if (seen.has(key) && seen.size < FIRST.length * LAST.length) continue;
      seen.add(key);
      users.add({
        name: `${first} ${last}`,
        email: `${key}@example.com`,
        role: Math.random() < 0.1 ? 'Admin' : pick(ROLES.slice(1).concat('Member')),
        status: Math.random() < 0.75 ? 'active' : pick(STATUSES.slice(1)),
        signup: Date.now() - Math.floor(Math.random() * YEAR),
      });
      made++;
    }
  }

  const statusColor = { active: '#5fd38d', invited: '#FFB06D', suspended: '#FF7369' };

  Factory.register({
    id: 'users', name: 'Users', icon: '👥', order: 20,
    render(el, { h, store, toast, emit }) {
      const users = store('users');
      if (users.all().length === 0) { seed(users); emit('users:changed', users.all()); }

      const search = h('input', { type: 'search', placeholder: 'Search by name or email…', 'aria-label': 'Search users' });
      const count = h('span', { class: 'muted', style: { fontSize: '13px' } });
      const tbody = h('tbody');

      const draw = () => {
        const q = search.value.trim().toLowerCase();
        const rows = users.all()
          .filter((u) => !q || (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        count.textContent = `${rows.length} of ${users.all().length} users`;
        tbody.replaceChildren(...rows.map((u) => h('tr', {},
          h('td', {}, h('div', { style: { fontWeight: '700' } }, u.name), h('div', { class: 'muted', style: { fontSize: '12px', wordBreak: 'break-all' } }, u.email)),
          h('td', { class: 'hide-sm' }, u.role),
          h('td', {}, h('span', { class: 'pill', style: { color: statusColor[u.status] || '#ccc', borderColor: statusColor[u.status] || '#2b2e3a' } }, u.status)),
          h('td', { class: 'hide-sm' }, new Date(u.signup).toLocaleDateString()),
          h('td', { style: { textAlign: 'right' } }, h('button', {
            class: 'btn line sm', type: 'button', 'aria-label': `Delete ${u.name}`,
            onclick: () => { users.remove(u.id); emit('users:changed', users.all()); toast('User deleted'); draw(); },
          }, 'Delete')))));
        if (!rows.length) tbody.append(h('tr', {}, h('td', { colspan: 5, class: 'muted' }, 'No users match your search.')));
      };

      search.addEventListener('input', draw);

      const reset = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!confirm('Delete all users and generate 50 new demo users?')) return;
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
                h('th', {}, 'User'), h('th', { class: 'hide-sm' }, 'Role'), h('th', {}, 'Status'),
                h('th', { class: 'hide-sm' }, 'Signed up'), h('th', {}, h('span', { class: 'sr-only' }, 'Actions')))),
              tbody))),
      );
      draw();
    },
  });
})();
