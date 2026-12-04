// Competitors: a new imaginary rival company every week (Monday to Sunday), with a name, a suspicious
// product and a threat level. The rival is generated from the week, so everyone gets the same one for a
// given week and nothing needs saving. Verdicts ("watching", "crushed"…) go to the "competitors" store
// (local only): { week, name, threat, verdict }. Emits "competitors:verdict". Adds a Dashboard widget.
// All companies are fictional; names are built from nonsense syllables.
(() => {
  const DAY = 24 * 60 * 60 * 1000;
  const A = ['Zorb', 'Flux', 'Grift', 'Vapo', 'Synthi', 'Blip', 'Murk', 'Gloom', 'Hype', 'Shad', 'Nimbo', 'Lurk', 'Smug', 'Wobb', 'Plonk', 'Quib', 'Snark', 'Fizz', 'Drono', 'Kludg'];
  const B = ['ly', 'ify', 'io', 'ster', 'tron', 'scape', 'ware', 'hub', 'opolis', 'matic', 'nest', 'lytics', 'verse', 'zilla', 'stack', 'loop'];
  const C = ['Inc.', 'Ltd.', 'Labs', 'Corp.', 'Holdings', '& Associates', 'Collective', 'Dynamics', 'Industries', '(Stealth Mode)'];
  const EMOJI = ['🦹', '🕴️', '🐍', '🦈', '🤖', '👾', '🦝', '🐙', '🧛', '🦂'];
  const PRODUCTS = [
    'An app that does exactly what ours does, but in beige',
    'A blockchain-verified stapler',
    'AI that writes meeting notes for meetings that never happened',
    'A subscription service for pre-chewed documents (they poached a goat)',
    'Invoices that pay themselves, allegedly, with "vibes"',
    'A coffee machine that brews from a different cloud',
    'Cloud-native carrier pigeons',
    'A CRM where every client is the same person',
    'An org chart where the CEO is a dog (unthinkable)',
    'A Kanban board with a sixth column called "Blame"',
    'Synergy, but sold by the kilogram',
    'A productivity app that blocks productivity apps',
    'Buzzword Bingo, Enterprise Edition (the card is all "pivot")',
    'A quarterly report that is even more optimistic than ours',
    'A "free" plan that costs $49 a month',
    'Self-driving spreadsheets',
    'A smart lanyard that reports how often you sigh',
    'Weather forecasts for the inside of meeting rooms',
    'NFTs of our own logo, slightly rotated',
    'Disruption-as-a-Service (they will not say what it disrupts)',
  ];
  const SLOGANS = ['"Like them, but worse. Cheaper, though."', '"We saw your roadmap. We liked it."', '"Move fast and copy things."', '"Your competitor\'s competitor."',
    '"Built different (built by your ex-intern)."', '"Now with 40% more synergy."', '"Trust us."', '"Definitely not a front for something."'];
  const HQ = ['A garage that is suspiciously large', 'A floating office somewhere in international waters', 'The co-working space across the street (they wave)',
    'A treehouse with excellent Wi-Fi', 'Nobody knows. Their address is a QR code', 'A converted lighthouse', 'The basement of a karaoke bar', 'A mountain lair with a great view'];
  const FOUNDERS = ['a former intern of ours', 'a ferret in a turtleneck', 'two raccoons in one trench coat', 'a mysterious figure who only speaks in slide decks',
    'a guy who "has a podcast"', 'an AI that founded itself', 'a parrot who memorised our pitch', 'a disgraced synergy consultant'];
  const RUMORS = ['They are hiring our Gerald with a better hay plan.', 'Their CEO was seen near our office kitchen, taking notes.', 'Their demo video is just ours, mirrored.',
    'They raised money by promising to raise more money.', 'Their whole product is one very long spreadsheet.', 'They claim to have 1 million users. All bots. Very loyal bots.',
    'Someone saw our pricing page in their browser history.', 'They have a pivot button too. Theirs is bigger.', 'Their meetings are only 5 minutes. Terrifying.'];
  const WEAKNESS = ['Cannot survive a single reply-all.', 'Their coffee machine is offline (for real).', 'Has never seen a Feelings Board.',
    'Allergic to deadlines.', 'Their CEO is not a cat.', 'Gets lost in their own org chart.', 'Their invoices are calm. Too calm.', 'Has no horoscope strategy whatsoever.'];
  const THREAT = [
    { label: 'Mildly annoying', color: '#5fd38d', line: 'Pretend not to notice them. They hate that.' },
    { label: 'Concerning', color: '#7dd3fc', line: 'Schedule a meeting about it. Then another one.' },
    { label: 'Elevated', color: '#FFB06D', line: 'Hide the roadmap. Lock the stapler cabinet.' },
    { label: 'Severe', color: '#FF7369', line: 'Emergency pivot recommended. Wake the cat.' },
    { label: 'Existential', color: '#c084fc', line: 'This is fine. Everything is fine. (Update your LinkedIn.)' },
  ];
  const VERDICTS = {
    watching: { label: 'Keeping an eye on them', emoji: '👀', color: '#7dd3fc' },
    crushed: { label: 'Crushed them', emoji: '💥', color: '#5fd38d' },
    acquired: { label: 'Acquired them (Monopoly money)', emoji: '🤝', color: '#c084fc' },
    ignored: { label: 'Ignored them', emoji: '🙈', color: '#8b8d9a' },
  };

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const weekStart = (offset) => { const n = new Date(); const day = (n.getDay() + 6) % 7; return new Date(n.getFullYear(), n.getMonth(), n.getDate() - day + offset * 7); };

  function rival(offset) {
    const ws = weekStart(offset);
    const week = iso(ws);
    const r = rng(hash(`rival|${week}`));
    const name = `${pickR(r, A)}${pickR(r, B)} ${pickR(r, C)}`;
    const threat = 1 + Math.floor(r() * 5);
    return {
      week, start: ws, end: new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 6),
      name, threat, emoji: pickR(r, EMOJI), product: pickR(r, PRODUCTS), slogan: pickR(r, SLOGANS),
      hq: pickR(r, HQ), founder: pickR(r, FOUNDERS), rumor: pickR(r, RUMORS), weakness: pickR(r, WEAKNESS),
      funding: `$${1 + Math.floor(r() * 999)}M Series ${pickR(r, ['A', 'B', 'C', 'Z', '∞', 'Vibes'])}`,
      founded: 2026 - Math.floor(r() * 4),
    };
  }

  const css = document.createElement('style');
  css.textContent = `
    .cp-name { font-size: clamp(22px, 6vw, 30px); font-weight: 900; line-height: 1.15; word-break: break-word; }
    .cp-meter { display: flex; gap: 4px; margin-top: 6px; }
    .cp-meter span { flex: 1; height: 12px; border-radius: 4px; background: #1f2130; }
    .cp-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin-top: 14px; }
    .cp-chip[aria-pressed="true"] { background: #1f2130; color: #fff; }
    @keyframes cp-pulse { 0%,100% { opacity: 1 } 50% { opacity: .55 } }
    .cp-t5 .cp-meter span.on { animation: cp-pulse 1.2s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) { .cp-t5 .cp-meter span.on { animation: none; } }`;
  document.head.append(css);

  function meter(h, x) {
    const t = THREAT[x.threat - 1];
    return h('div', { role: 'img', 'aria-label': `Threat level ${x.threat} of 5: ${t.label}` },
      h('div', { class: 'cp-meter', 'aria-hidden': 'true' },
        ...[1, 2, 3, 4, 5].map((i) => h('span', { class: i <= x.threat ? 'on' : '', style: i <= x.threat ? { background: t.color } : null }))));
  }

  // Dashboard widget: this week's rival at a glance.
  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const x = rival(0); const t = THREAT[x.threat - 1];
    el.append(h('div', { class: 'card', style: { marginTop: '12px', borderColor: t.color } },
      h('h3', {}, '🕵️ Rival of the week'),
      h('div', { style: { fontWeight: '900', fontSize: '18px', wordBreak: 'break-word' } }, `${x.emoji} ${x.name}`),
      h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, x.product),
      h('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'space-between' } },
        h('span', { class: 'pill', style: { color: t.color, borderColor: t.color } }, `Threat: ${t.label}`),
        h('button', { class: 'btn line sm', type: 'button', onclick: () => go('competitors') }, 'Open dossier'))));
  });

  Factory.register({
    id: 'competitors', name: 'Competitors', icon: '🕵️', order: 28,
    render(el, { h, store, toast, emit, go }) {
      const verdicts = store('competitors');
      let offset = 0;
      const verdictOf = (week) => verdicts.all().find((v) => v.week === week) || null;

      function setVerdict(x, id) {
        const cur = verdictOf(x.week);
        verdicts.all().filter((v) => v.week === x.week).forEach((v) => verdicts.remove(v.id));
        if (cur && cur.verdict === id) { toast('Verdict cleared'); draw(); return; }
        const rec = verdicts.add({ week: x.week, name: x.name, threat: x.threat, verdict: id });
        emit('competitors:verdict', rec);
        const v = VERDICTS[id];
        toast(id === 'crushed' ? `💥 ${x.name} has been crushed (in our hearts)` : `${v.emoji} ${v.label}`);
        draw();
      }

      const weekLabel = h('b', { style: { flex: '1', textAlign: 'center', minWidth: '0' } });
      const prevBtn = h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Previous week', onclick: () => { offset--; draw(); } }, '←');
      const nextBtn = h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Next week', onclick: () => { if (offset < 0) { offset++; draw(); } } }, '→');
      const dossier = h('div', { 'aria-live': 'polite' });
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const file = h('div', { class: 'list' });

      function draw() {
        const x = rival(offset);
        const t = THREAT[x.threat - 1];
        const cur = verdictOf(x.week);
        weekLabel.textContent = `${offset === 0 ? 'This week' : offset === -1 ? 'Last week' : 'Week'} · ${x.start.toLocaleDateString()} – ${x.end.toLocaleDateString()}`;
        nextBtn.disabled = offset >= 0;
        nextBtn.style.opacity = offset >= 0 ? '.4' : '1';
        const fact = (label, value) => h('div', { style: { minWidth: '0' } },
          h('div', { class: 'muted', style: { fontSize: '12px' } }, label),
          h('div', { style: { fontWeight: '700', wordBreak: 'break-word' } }, value));

        dossier.replaceChildren(h('div', { class: `card cp-t${x.threat}`, style: { marginTop: '12px', borderColor: t.color } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('span', { class: 'pill demo' }, 'Imaginary company'),
            cur && VERDICTS[cur.verdict] ? h('span', { class: 'pill', style: { color: VERDICTS[cur.verdict].color, borderColor: VERDICTS[cur.verdict].color } }, `${VERDICTS[cur.verdict].emoji} ${VERDICTS[cur.verdict].label}`) : null),
          h('div', { class: 'row', style: { marginTop: '10px', flexWrap: 'nowrap', alignItems: 'center' } },
            h('span', { 'aria-hidden': 'true', style: { fontSize: '48px', lineHeight: '1' } }, x.emoji),
            h('div', { style: { minWidth: '0' } },
              h('div', { class: 'cp-name' }, x.name),
              h('div', { class: 'muted', style: { fontStyle: 'italic', wordBreak: 'break-word' } }, x.slogan))),
          h('h3', { style: { marginTop: '14px' } }, '🧪 Suspicious product'),
          h('p', { style: { margin: '0', fontSize: '17px', fontWeight: '800', wordBreak: 'break-word' } }, x.product),
          h('h3', { style: { marginTop: '14px' } }, `⚠️ Threat level: ${x.threat}/5 · ${t.label}`),
          meter(h, x),
          h('p', { style: { margin: '8px 0 0', fontStyle: 'italic', color: t.color } }, t.line),
          h('div', { class: 'cp-facts' },
            fact('Founded', String(x.founded)), fact('Funding', x.funding),
            fact('Founded by', x.founder), fact('Headquarters', x.hq)),
          h('div', { class: 'cp-facts' },
            fact('🗣️ Rumor', x.rumor), fact('🎯 Known weakness', x.weakness)),
          h('h3', { style: { marginTop: '16px' } }, 'Our response'),
          h('div', { class: 'row', role: 'group', 'aria-label': 'Verdict' },
            ...Object.entries(VERDICTS).map(([id, v]) => h('button', {
              class: 'btn line sm cp-chip', type: 'button', 'aria-pressed': String(!!cur && cur.verdict === id), onclick: () => setVerdict(x, id),
            }, `${v.emoji} ${v.label}`))),
          x.threat >= 4 ? h('div', { class: 'row', style: { marginTop: '10px' } },
            h('button', { class: 'btn sm', type: 'button', onclick: () => go('pivots') }, '🔄 Panic-pivot now')) : null));

        // Stats + rivals file
        const all = verdicts.all();
        const count = (id) => all.filter((v) => v.verdict === id).length;
        stats.replaceChildren(...Object.entries(VERDICTS).map(([id, v]) => h('div', { class: 'card' },
          h('h3', {}, `${v.emoji} ${v.label.replace(/ \(.*\)$/, '')}`), h('div', { class: 'big', style: { color: count(id) ? v.color : '#e9e9ee' } }, String(count(id))))));

        const past = [];
        for (let i = 0; i > -8; i--) past.push(rival(i));
        file.replaceChildren(...past.map((p, i) => {
          const pt = THREAT[p.threat - 1];
          const v = verdictOf(p.week);
          const vv = v && VERDICTS[v.verdict];
          return h('button', {
            class: 'card', type: 'button', style: { textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit', width: '100%', borderLeft: `3px solid ${pt.color}`, outline: i === -offset ? `1px solid ${pt.color}` : null },
            'aria-label': `Open dossier for ${p.name}, week of ${p.start.toLocaleDateString()}`,
            onclick: () => { offset = -i; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
          },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `${p.emoji} ${p.name}`),
              h('span', { class: 'pill', style: { color: pt.color, borderColor: pt.color } }, `${p.threat}/5`)),
            h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px', wordBreak: 'break-word' } }, p.product),
            h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } },
              `${i === 0 ? 'This week' : `Week of ${p.start.toLocaleDateString()}`}${vv ? ` · ${vv.emoji} ${vv.label}` : ''}`));
        }));
      }

      el.append(
        h('p', { class: 'muted' }, 'Every week a new (entirely imaginary) rival appears. Study the dossier, assess the threat, decide how to respond. Any resemblance to real companies is a coincidence.'),
        h('div', { class: 'card' }, h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, prevBtn, weekLabel, nextBtn)),
        dossier,
        stats,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Rivals file (last 8 weeks)'),
        file,
      );
      draw();
    },
  });
})();
