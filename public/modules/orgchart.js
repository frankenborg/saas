// Pet Org Chart: an org chart where every employee is an animal. The CEO is always a cat.
// Clients can be assigned an animal account manager (also editable from the Clients detail panel).
// Data (local only): "pets" store { name, species, title, managerId, ceo } and
// "accountmanagers" store { clientId, petId }.
(() => {
  const SEED_KEY = 'saasfactory-meta.orgchartSeeded'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const ANIMALS = [
    ['cat', '🐈', 'Cat'], ['dog', '🐕', 'Dog'], ['owl', '🦉', 'Owl'], ['parrot', '🦜', 'Parrot'], ['fox', '🦊', 'Fox'],
    ['hamster', '🐹', 'Hamster'], ['otter', '🦦', 'Otter'], ['rabbit', '🐇', 'Rabbit'], ['penguin', '🐧', 'Penguin'],
    ['sloth', '🦥', 'Sloth'], ['turtle', '🐢', 'Turtle'], ['goldfish', '🐠', 'Goldfish'], ['hedgehog', '🦔', 'Hedgehog'],
    ['llama', '🦙', 'Llama'], ['raccoon', '🦝', 'Raccoon'], ['duck', '🦆', 'Duck'], ['frog', '🐸', 'Frog'], ['bee', '🐝', 'Bee'],
  ];
  const animalOf = (s) => ANIMALS.find((a) => a[0] === s) || ['pet', '🐾', 'Pet'];
  const CEO_DEFAULT = { name: 'Mittens Purrington III', species: 'cat', title: 'Chief Executive Officer', ceo: true, managerId: null };
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);

  function seed(pets) {
    const ceo = pets.add({ ...CEO_DEFAULT, demo: true });
    const add = (name, species, title, boss) => pets.add({ name, species, title, managerId: boss.id, ceo: false, demo: true });
    const cto = add('Biscuit Barkley', 'dog', 'Chief Technology Officer', ceo);
    const cfo = add('Professor Hoots', 'owl', 'Chief Financial Officer', ceo);
    add('Polly Pitchdeck', 'parrot', 'Chief Marketing Officer', ceo);
    const sales = add('Foxy Closewell', 'fox', 'Head of Sales', ceo);
    add('Nibbles Quota', 'hamster', 'Senior Account Manager', sales);
    add('Ottie Handholder', 'otter', 'Account Manager', sales);
    add('Clover Upsell', 'rabbit', 'Account Manager', sales);
    add('Tux Deploy', 'penguin', 'Staff Engineer', cto);
    add('Slowan Backlog', 'sloth', 'Product Manager', cto);
    add('Shelly Ledger', 'turtle', 'Accountant (thorough)', cfo);
  }

  /** Make sure there is exactly one CEO, it is a cat, and everyone reports up to it. Returns the CEO. */
  function ensure() {
    const pets = Factory.store('pets');
    let seeded = null;
    try { seeded = localStorage.getItem(SEED_KEY); } catch { /* blocked */ }
    if (!seeded && !pets.all().length) seed(pets);
    try { localStorage.setItem(SEED_KEY, '1'); } catch { /* full */ }

    let ceo = pets.all().find((p) => p.ceo);
    if (!ceo) ceo = pets.add({ ...CEO_DEFAULT });
    else if (ceo.species !== 'cat' || ceo.managerId) pets.update(ceo.id, { species: 'cat', managerId: null });
    pets.all().filter((p) => p.ceo && p.id !== ceo.id).forEach((p) => pets.update(p.id, { ceo: false, managerId: ceo.id }));

    for (const p of pets.all()) {
      if (p.id === ceo.id) continue;
      const byId = new Map(pets.all().map((x) => [x.id, x]));
      let cur = byId.get(p.id), steps = 0;
      while (cur && cur.id !== ceo.id && steps <= byId.size) { cur = byId.get(cur.managerId); steps++; }
      if (!cur || cur.id !== ceo.id) pets.update(p.id, { managerId: ceo.id });
    }
    return pets.get(ceo.id);
  }

  function assignmentOf(clientId) {
    const pets = Factory.store('pets');
    const a = Factory.store('accountmanagers').all().find((x) => x.clientId === clientId);
    return a && pets.get(a.petId) ? a : null;
  }
  function assign(clientId, petId) {
    const st = Factory.store('accountmanagers');
    st.all().filter((x) => x.clientId === clientId).forEach((x) => st.remove(x.id));
    if (petId) st.add({ clientId, petId });
    Factory.emit('orgchart:assigned', { clientId, petId: petId || null });
  }
  const petLabel = (p) => `${animalOf(p.species)[1]} ${p.name || 'Unnamed'} · ${p.title || animalOf(p.species)[2]}`;
  const sortedPets = () => Factory.store('pets').all().slice().sort((a, b) => (b.ceo ? 1 : 0) - (a.ceo ? 1 : 0) || (a.name || '').localeCompare(b.name || ''));

  const css = document.createElement('style');
  css.textContent = `
    .oc-tree, .oc-tree ul { list-style: none; margin: 0; padding: 0; }
    .oc-tree ul { margin-left: 14px; padding-left: 14px; border-left: 2px solid #2b2e3a; }
    .oc-tree li { margin-top: 8px; position: relative; }
    .oc-tree ul > li::before { content: ''; position: absolute; left: -14px; top: 28px; width: 12px; border-top: 2px solid #2b2e3a; }
    .oc-node { display: flex; gap: 12px; align-items: flex-start; background: #14161d; border: 1px solid #1e2029; border-radius: 14px; padding: 10px 12px; }
    .oc-node.oc-ceo { border-color: #FFB06D; box-shadow: 0 0 16px rgba(255,176,109,.12); }
    .oc-emoji { font-size: 32px; line-height: 1; }
    .oc-node details summary { cursor: pointer; color: #9a9cab; font-size: 13px; margin-top: 6px; }
    .oc-am { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 10px; align-items: center; padding: 8px 0; border-bottom: 1px solid #1e2029; }
    @media (max-width: 600px) {
      .oc-tree ul { margin-left: 6px; padding-left: 10px; }
      .oc-tree ul > li::before { left: -10px; width: 8px; }
      .oc-am { grid-template-columns: 1fr; gap: 4px; }
      .oc-emoji { font-size: 26px; }
    }`;
  document.head.append(css);

  // Account manager picker on each client's detail panel (Clients module).
  Factory.on('clients:detail', ({ el, client }) => {
    if (!el || !client) return;
    const h = Factory.h;
    ensure();
    const id = `oc-am-${client.id}`;
    const status = h('span', { class: 'muted', 'aria-live': 'polite', style: { fontSize: '12px' } });
    const cur = assignmentOf(client.id);
    const sel = h('select', { id }, h('option', { value: '' }, 'No account manager yet'),
      ...sortedPets().map((p) => h('option', { value: p.id }, petLabel(p))));
    sel.value = cur ? cur.petId : '';
    sel.addEventListener('change', () => {
      assign(client.id, sel.value);
      const p = Factory.store('pets').get(sel.value);
      status.textContent = p ? `Saved. ${p.name} is on it ${animalOf(p.species)[1]}` : 'Account manager removed';
    });
    el.append(h('section', { class: 'card', 'aria-label': `Animal account manager for ${client.name || 'this client'}`, style: { marginTop: '10px' } },
      h('h3', { style: { margin: '0' } }, '🐾 Animal account manager'),
      h('label', { for: id }, 'Assigned pet'), sel, status));
  });

  Factory.register({
    id: 'orgchart', name: 'Pet Org Chart', icon: '🐾', order: 22,
    render(el, { h, store, toast, emit, go }) {
      const pets = store('pets');
      const assigns = store('accountmanagers');
      const clients = store('clients');
      ensure();

      const tree = h('ul', { class: 'oc-tree', 'aria-label': 'Org chart' });
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const amList = h('div');
      const amCount = h('span', { class: 'muted', style: { fontSize: '13px' } });
      const amSearch = h('input', { type: 'search', placeholder: 'Search clients…', 'aria-label': 'Search clients' });

      const descendants = (id) => {
        const all = pets.all(); const out = new Set([id]); let grew = true;
        while (grew) { grew = false; for (const p of all) if (!out.has(p.id) && out.has(p.managerId)) { out.add(p.id); grew = true; } }
        return out;
      };
      const clientCount = (petId) => assigns.all().filter((a) => a.petId === petId && clients.get(a.clientId)).length;

      // --- Hire form
      const nName = h('input', { id: 'oc-name', maxlength: 60, placeholder: 'e.g. Sir Wigglesworth' });
      const nSpecies = h('select', { id: 'oc-species' }, ...ANIMALS.map(([v, e, l]) => h('option', { value: v }, `${e} ${l}`)));
      nSpecies.value = 'dog';
      const nTitle = h('input', { id: 'oc-title', maxlength: 60, placeholder: 'e.g. Account Manager' });
      const nBoss = h('select', { id: 'oc-boss' });
      function hire() {
        const name = clip(nName.value, 60);
        if (!name) { toast('Every pet needs a name'); nName.focus(); return; }
        const boss = pets.get(nBoss.value) || ensure();
        const species = ANIMALS.some((a) => a[0] === nSpecies.value) ? nSpecies.value : 'dog';
        const rec = pets.add({ name, species, title: clip(nTitle.value, 60) || 'Very Good Employee', managerId: boss.id, ceo: false });
        emit('orgchart:hired', rec);
        nName.value = ''; nTitle.value = '';
        toast(`${animalOf(species)[1]} ${name} joined the team`);
        draw();
      }
      nName.addEventListener('keydown', (e) => { if (e.key === 'Enter') hire(); });

      function fire(p) {
        if (p.ceo) { toast('The cat cannot be fired. The cat owns the company.'); return; }
        if (!confirm(`Let ${p.name} go? Their reports move up to their manager and their clients become unassigned.`)) return;
        pets.all().filter((x) => x.managerId === p.id).forEach((x) => pets.update(x.id, { managerId: p.managerId }));
        assigns.all().filter((a) => a.petId === p.id).forEach((a) => assigns.remove(a.id));
        pets.remove(p.id);
        toast(`${p.name} is now pursuing other opportunities (napping)`);
        draw();
      }

      function nodeEl(p, seen) {
        seen.add(p.id);
        const [, emoji, label] = animalOf(p.species);
        const kids = pets.all().filter((x) => x.managerId === p.id && !seen.has(x.id)).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        const n = clientCount(p.id);

        let manage = null;
        if (!p.ceo) {
          const blocked = descendants(p.id);
          const bossId = `oc-boss-${p.id}`, titleId = `oc-t-${p.id}`;
          const boss = h('select', { id: bossId }, ...sortedPets().filter((x) => !blocked.has(x.id)).map((x) => h('option', { value: x.id }, petLabel(x))));
          boss.value = p.managerId;
          boss.addEventListener('change', () => { pets.update(p.id, { managerId: boss.value }); toast(`${p.name} has a new boss`); draw(); });
          const title = h('input', { id: titleId, maxlength: 60, value: p.title || '' });
          manage = h('details', {},
            h('summary', {}, 'Manage'),
            h('label', { for: bossId }, 'Reports to'), boss,
            h('label', { for: titleId }, 'Job title'), title,
            h('div', { class: 'row', style: { marginTop: '8px' } },
              h('button', { class: 'btn line sm', type: 'button', onclick: () => { pets.update(p.id, { title: clip(title.value, 60) || 'Very Good Employee' }); toast('Title updated'); draw(); } }, 'Save title'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Let ${p.name} go`, onclick: () => fire(p) }, 'Let go')));
        } else {
          const nameId = 'oc-ceo-name';
          const nm = h('input', { id: nameId, maxlength: 60, value: p.name || '' });
          manage = h('details', {},
            h('summary', {}, 'Manage'),
            h('label', { for: nameId }, 'CEO name (species: cat, non-negotiable)'), nm,
            h('div', { class: 'row', style: { marginTop: '8px' } },
              h('button', { class: 'btn line sm', type: 'button', onclick: () => { pets.update(p.id, { name: clip(nm.value, 60) || CEO_DEFAULT.name }); toast('The cat acknowledges this. Barely.'); draw(); } }, 'Rename')));
        }

        return h('li', {},
          h('div', { class: `oc-node${p.ceo ? ' oc-ceo' : ''}` },
            h('span', { class: 'oc-emoji', 'aria-hidden': 'true' }, emoji),
            h('div', { style: { minWidth: '0', flex: '1' } },
              h('div', { style: { fontWeight: '800', wordBreak: 'break-word' } }, p.name || 'Unnamed'),
              h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, p.title || label),
              h('div', { class: 'row', style: { marginTop: '4px', gap: '6px' } },
                p.ceo ? h('span', { class: 'pill', style: { color: '#FFB06D', borderColor: '#FFB06D' } }, '👑 CEO') : null,
                h('span', { class: 'pill' }, label),
                n ? h('span', { class: 'pill', style: { color: '#7dd3fc', borderColor: '#7dd3fc' } }, `💼 ${n} client${n === 1 ? '' : 's'}`) : null,
                kids.length ? h('span', { class: 'muted', style: { fontSize: '12px' } }, `${kids.length} direct report${kids.length === 1 ? '' : 's'}`) : null),
              manage)),
          kids.length ? h('ul', {}, ...kids.map((k) => nodeEl(k, seen))) : null);
      }

      function drawAM() {
        const pl = sortedPets();
        const all = clients.all().slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        if (!all.length) {
          amCount.textContent = '';
          amList.replaceChildren(h('p', { class: 'muted' }, 'No clients yet.'), h('button', { class: 'btn sm', type: 'button', onclick: () => go('clients') }, 'Open Clients'));
          return;
        }
        const assigned = all.filter((c) => assignmentOf(c.id)).length;
        amCount.textContent = `${assigned} of ${all.length} clients have an animal account manager`;
        const q = amSearch.value.trim().toLowerCase();
        const rows = all.filter((c) => !q || (c.name || '').toLowerCase().includes(q));
        if (!rows.length) { amList.replaceChildren(h('p', { class: 'muted' }, 'No clients match your search.')); return; }
        amList.replaceChildren(...rows.map((c) => {
          const id = `oc-row-${c.id}`;
          const cur = assignmentOf(c.id);
          const sel = h('select', { id }, h('option', { value: '' }, '— Unassigned —'), ...pl.map((p) => h('option', { value: p.id }, petLabel(p))));
          sel.value = cur ? cur.petId : '';
          sel.addEventListener('change', () => {
            assign(c.id, sel.value);
            const p = pets.get(sel.value);
            toast(p ? `${animalOf(p.species)[1]} ${p.name} now manages ${c.name}` : `${c.name} is unassigned`);
            drawTree(); drawStats(); drawAMCount();
          });
          return h('div', { class: 'oc-am' },
            h('label', { for: id, style: { margin: '0', color: '#e9e9ee', fontWeight: '700', wordBreak: 'break-word' } }, c.name || 'Unnamed client',
              h('span', { class: 'muted', style: { display: 'block', fontWeight: '400', fontSize: '12px' } }, `${c.plan || '—'} · ${c.status || '—'}`)),
            sel);
        }));
      }
      function drawAMCount() {
        const all = clients.all();
        if (all.length) amCount.textContent = `${all.filter((c) => assignmentOf(c.id)).length} of ${all.length} clients have an animal account manager`;
      }
      amSearch.addEventListener('input', drawAM);

      function autoAssign() {
        const all = pets.all();
        const pool = all.filter((p) => !p.ceo);
        const choices = pool.length ? pool : all;
        const todo = clients.all().filter((c) => !assignmentOf(c.id));
        if (!todo.length) { toast('Every client already has a pet'); return; }
        todo.forEach((c) => {
          // Enterprise clients sometimes get the cat herself.
          const ceo = all.find((p) => p.ceo);
          const p = c.plan === 'Enterprise' && ceo && Math.random() < 0.3 ? ceo : choices[Math.floor(Math.random() * choices.length)];
          assign(c.id, p.id);
        });
        toast(`${todo.length} client${todo.length === 1 ? '' : 's'} got an animal account manager 🐾`);
        draw();
      }
      function clearAll() {
        if (!assigns.all().length) return;
        if (!confirm('Remove every account manager assignment?')) return;
        assigns.all().forEach((a) => assigns.remove(a.id));
        toast('All clients are unassigned'); draw();
      }

      function drawTree() {
        const ceo = pets.all().find((p) => p.ceo) || ensure();
        tree.replaceChildren(nodeEl(ceo, new Set()));
      }
      function drawStats() {
        const all = pets.all();
        const species = new Set(all.map((p) => p.species)).size;
        const managers = new Set(assigns.all().filter((a) => clients.get(a.clientId) && pets.get(a.petId)).map((a) => a.petId)).size;
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, 'Employees'), h('div', { class: 'big' }, all.length)),
          h('div', { class: 'card' }, h('h3', {}, 'Species'), h('div', { class: 'big' }, species)),
          h('div', { class: 'card' }, h('h3', {}, 'Account managers'), h('div', { class: 'big' }, managers)),
          h('div', { class: 'card' }, h('h3', {}, 'CEO species'), h('div', { class: 'big' }, '🐈 Cat')));
      }
      function drawForm() {
        const keep = nBoss.value;
        const pl = sortedPets();
        nBoss.replaceChildren(...pl.map((p) => h('option', { value: p.id }, petLabel(p))));
        nBoss.value = pl.some((p) => p.id === keep) ? keep : (pl[0] && pl[0].id) || '';
      }
      function draw() { ensure(); drawTree(); drawStats(); drawForm(); drawAM(); }

      el.append(
        h('p', { class: 'muted' }, 'Meet the team. Everyone here is an animal, and the CEO is a cat (this is not up for discussion). Gerald the goat is in HR and reports to nobody.'),
        h('div', { class: 'card', style: { overflowX: 'auto' } }, tree),
        stats,
        h('div', { class: 'card', style: { marginTop: '16px' } },
          h('h3', {}, '🐾 Hire a pet'),
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'oc-name' }, 'Name'), nName),
            h('div', {}, h('label', { for: 'oc-species' }, 'Animal'), nSpecies),
            h('div', {}, h('label', { for: 'oc-title' }, 'Job title'), nTitle),
            h('div', {}, h('label', { for: 'oc-boss' }, 'Reports to'), nBoss)),
          h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn', type: 'button', onclick: hire }, 'Hire'))),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 4px' } }, 'Client account managers'),
        h('p', { class: 'muted', style: { margin: '0 0 10px', fontSize: '13px' } }, 'Give each client an animal account manager. You can also do this from a client\'s detail panel in Clients.'),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { marginBottom: '8px' } },
            h('button', { class: 'btn sm', type: 'button', onclick: autoAssign }, '🎲 Auto-assign the rest'),
            h('button', { class: 'btn line sm', type: 'button', onclick: clearAll }, 'Clear all')),
          amSearch,
          h('div', { style: { margin: '8px 0 4px' } }, amCount),
          amList),
      );
      draw();
    },
  });
})();
