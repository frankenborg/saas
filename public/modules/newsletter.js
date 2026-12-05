// Newsletter: composes a fake weekly company newsletter from recent notes and clients. PREVIEW ONLY: nothing is sent.
// Reads the "notes" and "clients" stores. The designer settings live under a meta key (local only):
//   { name, tone, theme, count, roll, sections: { letter, notes, clients, spotlight, stats, fun } }
(() => {
  const KEY = 'saasfactory-meta.newsletter'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const DAY = 24 * 60 * 60 * 1000;
  const TONES = {
    cheerful: {
      label: '🌈 Cheerful',
      greet: ['Hello, wonderful humans!', 'Good morning, superstars!', 'Hi team, grab a coffee!'],
      letter: ['What a week! We wrote {notes} notes, welcomed {fresh} new faces and nobody microwaved fish (citation needed).',
        'Another fantastic week in the books: {notes} fresh notes and {active} happy clients. Proud of you all!',
        'This week we kept {active} clients smiling and jotted down {notes} brilliant thoughts. High fives all round.'],
      sign: ['Hugs and spreadsheets,', 'With sunshine,', 'Stay awesome,'],
    },
    corporate: {
      label: '💼 Corporate',
      greet: ['Dear valued stakeholders,', 'Team,', 'Dear colleagues,'],
      letter: ['This week we leveraged {notes} notes to drive synergy across {active} active client relationships. Going forward, we will circle back.',
        'Key learnings: {notes} notes were actioned and {fresh} new clients entered the funnel. Our north star remains aligned.',
        'Q-to-date we have empowered {active} active accounts. Please ensure all deliverables are baked in by EOD Friday.'],
      sign: ['Best regards,', 'Kind regards (per my last email),', 'Moving the needle together,'],
    },
    dramatic: {
      label: '🎭 Dramatic',
      greet: ['Friends, colleagues, countrymen!', 'Hear ye, hear ye!', 'Brace yourselves.'],
      letter: ['In a world of {active} clients, one company dared to write {notes} notes. This… is our story.',
        'The week was long. The coffee was cold. Yet {fresh} new clients arrived, and the notes ({notes} of them) kept coming.',
        'They said it could not be done. They were wrong. {notes} notes. {active} clients. One legend: us.'],
      sign: ['Until the next thrilling episode,', 'Yours, from the edge of my seat,', 'Exit, pursued by a llama,'],
    },
  };
  const THEMES = {
    sunset: { label: '🌅 Sunset', a: '#FF7369', b: '#FFB06D', paper: '#fff7f0' },
    ocean: { label: '🌊 Ocean', a: '#2563eb', b: '#7dd3fc', paper: '#f2f8ff' },
    forest: { label: '🌲 Forest', a: '#15803d', b: '#5fd38d', paper: '#f3fbf5' },
    grape: { label: '🍇 Grape', a: '#7c3aed', b: '#c084fc', paper: '#f8f3ff' },
    print: { label: '📰 Newsprint', a: '#222222', b: '#777777', paper: '#f4f1e8' },
  };
  const FUN = ['The office plant grew 2 cm this week. Promotion pending.', 'The coffee machine brewed more cups than we held meetings. Barely.',
    'Gerald the goat ate exactly zero contracts this week. A new record.', 'The CEO (a cat) attended 3 meetings and napped through 2. Leadership.',
    'Fax machine screeches this week: too many to count.', 'The good stapler was returned. Nobody knows by whom.',
    'Someone said "synergy" 14 times in one call. We are investigating.', 'The fridge cleanout uncovered a yoghurt from a previous re-org.'];
  const SECTIONS = [['letter', '✉️ Letter from the editor'], ['notes', '📝 Notes of the week'], ['clients', '👋 New clients'],
    ['spotlight', '🌟 Client spotlight'], ['stats', '📊 By the numbers'], ['fun', '🎉 Fun fact']];
  const DEFAULT = { name: 'The Factory Floor', tone: 'cheerful', theme: 'sunset', count: 3, roll: 0, sections: { letter: true, notes: true, clients: true, spotlight: true, stats: true, fun: true } };

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') {
        const sections = { ...DEFAULT.sections };
        if (s.sections && typeof s.sections === 'object') for (const [k] of SECTIONS) if (k in s.sections) sections[k] = !!s.sections[k];
        return {
          name: String(s.name || DEFAULT.name).slice(0, 60),
          tone: TONES[s.tone] ? s.tone : DEFAULT.tone,
          theme: THEMES[s.theme] ? s.theme : DEFAULT.theme,
          count: Math.min(6, Math.max(1, Math.floor(Number(s.count) || 3))),
          roll: Math.max(0, Math.floor(Number(s.roll) || 0)),
          sections,
        };
      }
    } catch { /* corrupt */ }
    return { ...DEFAULT, sections: { ...DEFAULT.sections } };
  }
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } };

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  const clip = (s, n) => { const t = String(s || '').trim().replace(/\s+/g, ' '); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
  const weekStart = () => { const n = new Date(); const d = (n.getDay() + 6) % 7; return new Date(n.getFullYear(), n.getMonth(), n.getDate() - d); };
  const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

  function compose(s, notesStore, clientsStore) {
    const ws = weekStart();
    const r = rng(hash(`${ws.toDateString()}|${s.roll}|${s.tone}`));
    const tone = TONES[s.tone];
    const notes = notesStore.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
    const weekNotes = notes.filter((n) => (n.created || 0) >= ws.getTime());
    const shownNotes = (weekNotes.length ? weekNotes : notes).slice(0, s.count);
    const clients = clientsStore.all();
    const bySignup = clients.slice().sort((a, b) => (Number(b.signup) || 0) - (Number(a.signup) || 0));
    const fresh = bySignup.filter((c) => (Number(c.signup) || 0) >= Date.now() - 30 * DAY);
    const newClients = (fresh.length ? fresh : bySignup).filter((c) => c.status !== 'churned').slice(0, 4);
    const active = clients.filter((c) => c.status === 'active');
    const spotlight = active.length ? active[Math.floor(r() * active.length)] : clients[0] || null;
    const issue = Math.max(1, Math.floor((ws.getTime() - new Date(2025, 0, 6).getTime()) / (7 * DAY)) + 1);
    const vars = { notes: weekNotes.length || notes.length, fresh: fresh.length, active: active.length };
    return {
      ws, issue, tone, theme: THEMES[s.theme],
      greet: pickR(r, tone.greet), letter: fill(pickR(r, tone.letter), vars), sign: pickR(r, tone.sign),
      shownNotes, notesThisWeek: weekNotes.length, newClients, freshCount: fresh.length, spotlight,
      stats: { clients: clients.length, active: active.length, leads: clients.filter((c) => c.status === 'lead').length, notes: notes.length },
      fun: pickR(r, FUN),
    };
  }

  const css = document.createElement('style');
  css.textContent = `
    .nl-paper { color: #222; border-radius: 12px; overflow: hidden; max-width: 680px; margin: 16px auto 0; box-shadow: 0 6px 30px rgba(0,0,0,.35); overflow-wrap: anywhere; }
    .nl-mast { padding: 20px 18px; color: #fff; text-align: center; }
    .nl-mast h2 { margin: 0; font-size: clamp(22px, 6vw, 32px); font-weight: 900; letter-spacing: -.01em; }
    .nl-mast p { margin: 4px 0 0; font-size: 13px; opacity: .9; }
    .nl-body { padding: 16px 18px 20px; }
    .nl-body h3 { margin: 18px 0 6px; font-size: 13px; text-transform: uppercase; letter-spacing: .08em; }
    .nl-body p { margin: 0 0 8px; line-height: 1.55; }
    .nl-item { padding: 8px 10px; border-radius: 8px; background: rgba(0,0,0,.04); margin-bottom: 8px; }
    .nl-nums { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; }
    .nl-num { text-align: center; padding: 8px; border-radius: 8px; background: rgba(0,0,0,.04); }
    .nl-num b { display: block; font-size: 22px; }
    .nl-foot { font-size: 11px; color: #777; text-align: center; padding: 10px 18px 16px; border-top: 1px solid rgba(0,0,0,.08); }
    .nl-checks { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 2px 10px; }
    .nl-checks label { display: flex; gap: 8px; align-items: center; color: #e9e9ee; font-size: 14px; cursor: pointer; margin: 6px 0; }
    .nl-checks input { width: 18px; height: 18px; margin: 0; flex: none; }`;
  document.head.append(css);

  Factory.register({
    id: 'newsletter', name: 'Newsletter', icon: '📰', order: 67,
    render(el, { h, store, toast, go }) {
      const notesStore = store('notes');
      const clientsStore = store('clients');
      const s = load();
      const preview = h('div', { 'aria-live': 'polite' });

      const nameIn = h('input', { id: 'nl-name', maxlength: 60, value: s.name });
      const toneSel = h('select', { id: 'nl-tone' }, ...Object.entries(TONES).map(([id, t]) => h('option', { value: id }, t.label)));
      toneSel.value = s.tone;
      const themeSel = h('select', { id: 'nl-theme' }, ...Object.entries(THEMES).map(([id, t]) => h('option', { value: id }, t.label)));
      themeSel.value = s.theme;
      const countSel = h('select', { id: 'nl-count' }, ...[1, 2, 3, 4, 5, 6].map((n) => h('option', { value: String(n) }, `${n} note${n === 1 ? '' : 's'}`)));
      countSel.value = String(s.count);
      const checks = h('div', { class: 'nl-checks', role: 'group', 'aria-label': 'Sections' }, ...SECTIONS.map(([id, label]) => {
        const box = h('input', { type: 'checkbox', id: `nl-sec-${id}`, onchange: () => { s.sections[id] = box.checked; update(); } });
        box.checked = !!s.sections[id];
        return h('label', { for: `nl-sec-${id}` }, box, label);
      }));

      function update() {
        s.name = clip(nameIn.value, 60) || DEFAULT.name;
        s.tone = toneSel.value; s.theme = themeSel.value; s.count = Number(countSel.value) || 3;
        save(s); draw();
      }
      nameIn.addEventListener('input', update);
      [toneSel, themeSel, countSel].forEach((x) => x.addEventListener('change', update));

      function asText(n) {
        const L = [`${s.name.toUpperCase()} · Issue #${n.issue} · Week of ${n.ws.toLocaleDateString()}`, ''];
        if (s.sections.letter) L.push(n.greet, n.letter, n.sign, 'The Editor', '');
        if (s.sections.notes) { L.push('NOTES OF THE WEEK'); if (n.shownNotes.length) n.shownNotes.forEach((x) => L.push(`- ${x.title || 'Untitled'}: ${clip(x.body, 220)}`)); else L.push('- No notes yet.'); L.push(''); }
        if (s.sections.clients) { L.push('NEW CLIENTS'); if (n.newClients.length) n.newClients.forEach((c) => L.push(`- ${c.name || 'Unnamed'} (${c.plan || '—'})`)); else L.push('- None yet.'); L.push(''); }
        if (s.sections.spotlight && n.spotlight) L.push('CLIENT SPOTLIGHT', `${n.spotlight.name || 'Unnamed'}, on the ${n.spotlight.plan || 'mystery'} plan since ${n.spotlight.signup ? new Date(n.spotlight.signup).toLocaleDateString() : 'forever'}.`, '');
        if (s.sections.stats) L.push('BY THE NUMBERS', `${n.stats.clients} clients · ${n.stats.active} active · ${n.stats.leads} leads · ${n.stats.notes} notes`, '');
        if (s.sections.fun) L.push('FUN FACT', n.fun, '');
        L.push('(A preview from SaaS Factory. Fictional newsletter, never sent.)');
        return L.join('\n');
      }

      let current = null;
      function draw() {
        const n = compose(s, notesStore, clientsStore);
        current = n;
        const th = n.theme;
        const head = (t) => h('h3', { style: { color: th.a } }, t);
        const parts = [];
        if (s.sections.letter) parts.push(head('✉️ From the editor'), h('p', { style: { fontWeight: '700' } }, n.greet), h('p', {}, n.letter), h('p', { style: { fontStyle: 'italic', margin: '0' } }, n.sign), h('p', {}, '— The Editor'));
        if (s.sections.notes) {
          parts.push(head(`📝 Notes of the week${n.notesThisWeek ? '' : ' (latest)'}`));
          if (n.shownNotes.length) n.shownNotes.forEach((x) => parts.push(h('div', { class: 'nl-item' },
            h('b', {}, x.title || 'Untitled note'), x.body ? h('div', { style: { fontSize: '14px', marginTop: '2px' } }, clip(x.body, 220)) : null,
            h('div', { style: { fontSize: '11px', color: '#777', marginTop: '4px' } }, new Date(x.created).toLocaleDateString()))));
          else parts.push(h('p', { style: { color: '#777' } }, 'No notes yet. The newsroom is suspiciously quiet.'));
        }
        if (s.sections.clients) {
          parts.push(head(n.freshCount ? '👋 Welcome aboard' : '👋 Our newest clients'));
          if (n.newClients.length) parts.push(h('ul', { style: { margin: '0 0 8px', paddingLeft: '20px' } }, ...n.newClients.map((c) => h('li', {}, `${c.name || 'Unnamed client'} `, h('span', { style: { color: '#777', fontSize: '13px' } }, `· ${c.plan || '—'} · ${c.status || ''}`)))));
          else parts.push(h('p', { style: { color: '#777' } }, 'No clients yet.'));
        }
        if (s.sections.spotlight && n.spotlight) {
          const c = n.spotlight;
          parts.push(head('🌟 Client spotlight'), h('div', { class: 'nl-item', style: { borderLeft: `3px solid ${th.b}` } },
            h('b', { style: { fontSize: '17px' } }, c.name || 'Unnamed client'),
            h('div', { style: { fontSize: '14px' } }, `On the ${c.plan || 'mystery'} plan since ${c.signup ? new Date(c.signup).toLocaleDateString() : 'the dawn of time'}.`),
            c.address ? h('div', { style: { fontSize: '13px', color: '#666' } }, `Sends greetings from ${c.address.split(',').slice(-2).join(',').trim()}.`) : null));
        }
        if (s.sections.stats) parts.push(head('📊 By the numbers'), h('div', { class: 'nl-nums' },
          ...[['Clients', n.stats.clients], ['Active', n.stats.active], ['Leads', n.stats.leads], ['Notes', n.stats.notes]].map(([l, v]) =>
            h('div', { class: 'nl-num' }, h('b', { style: { color: th.a } }, String(v)), h('span', { style: { fontSize: '12px', color: '#666' } }, l)))));
        if (s.sections.fun) parts.push(head('🎉 Fun fact'), h('p', {}, n.fun));
        if (!parts.length) parts.push(h('p', { style: { color: '#777', textAlign: 'center' } }, 'All sections are switched off. A minimalist masterpiece.'));

        preview.replaceChildren(h('article', { class: 'nl-paper', style: { background: th.paper }, 'aria-label': `Newsletter preview: ${s.name}` },
          h('header', { class: 'nl-mast', style: { background: `linear-gradient(90deg, ${th.a}, ${th.b})` } },
            h('h2', {}, s.name),
            h('p', {}, `Issue #${n.issue} · Week of ${n.ws.toLocaleDateString()} · ${n.tone.label.replace(/^\S+\s/, '')} edition`)),
          h('div', { class: 'nl-body' }, ...parts),
          h('div', { class: 'nl-foot' }, 'Preview only · this newsletter is fictional and is never sent to anyone. Unsubscribe by closing your eyes.')));
      }

      const copy = () => {
        if (!current) return;
        try { navigator.clipboard.writeText(asText(current)).then(() => toast('Newsletter copied 📋'), () => toast('Could not copy. Select the text instead.')); }
        catch { toast('Could not copy. Select the text instead.'); }
      };

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Design a weekly company newsletter from your latest notes and clients.'),
          h('span', { class: 'pill demo' }, 'Preview only · never sent')),
        h('div', { class: 'card' },
          h('h3', {}, '🎨 Designer'),
          h('label', { for: 'nl-name' }, 'Newsletter name'), nameIn,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'nl-tone' }, 'Tone'), toneSel),
            h('div', {}, h('label', { for: 'nl-theme' }, 'Theme'), themeSel),
            h('div', {}, h('label', { for: 'nl-count' }, 'Notes to feature'), countSel)),
          h('label', {}, 'Sections'), checks,
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: () => { s.roll += 1; save(s); draw(); toast('🎲 Freshly remixed'); } }, '🎲 Remix'),
            h('button', { class: 'btn line sm', type: 'button', onclick: copy }, 'Copy as text'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => go('notes') }, '📝 Notes'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => go('clients') }, '👥 Clients'))),
        preview,
      );
      draw();
    },
  });
})();
