// Sales Arena: gamified sales. Made-up demo sales reps earn XP for every closed deal, level up
// through silly titles ("Deal Druid"…) and get a level-up celebration.
// Data (local only): "salesreps" store { name, emoji, demo } and "deals" store
// { repId, repName, client, amount, xp, demo }. XP is derived from deals, so deleting a deal removes its XP.
// Emits "sales:deal" and "sales:levelup". Adds a Dashboard widget.
(() => {
  const SEEDED = 'saasfactory-meta.salesSeeded'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const LEVELS = [
    [0, 'Cold Caller', '🥶'], [200, 'Lead Whisperer', '🤫'], [500, 'Pipeline Padawan', '🧑‍🎓'], [900, 'Quota Squire', '🛡️'],
    [1400, 'Deal Druid', '🌿'], [2000, 'Closer of Doors', '🚪'], [2800, 'Upsell Sorcerer', '🪄'], [3800, 'Pipeline Paladin', '⚔️'],
    [5000, 'Revenue Ranger', '🏹'], [6500, 'Commission Archmage', '🧙'], [8500, 'Quota Overlord', '👑'], [11000, 'Legendary Rainmaker', '🌧️'],
  ];
  const DEMO_REPS = [['Brenda Closewell', '🦊'], ['Chad Pipeline', '🦁'], ['Dolores Upsell', '🦉'], ['Kevin Quotasmith', '🐻'], ['Priya Dealmaker', '🐯'], ['Gus Coldcall', '🐧']];
  const EMOJIS = ['🦊', '🦁', '🦉', '🐻', '🐯', '🐧', '🐺', '🦄', '🐙', '🦖', '🐝', '🦈'];
  const DEMO_CLIENTS = ['Globex Imaginary', 'Initech Pretend', 'Umbrella Snacks (fictional)', 'Acme Fake Anvils', 'Hooli-ish Ltd.', 'Wonka-adjacent Sweets'];
  const CHEERS = ['Cha-ching! 💰', 'Another one bites the quota!', 'The gong has been rung 🔔', 'Deal closed. Pipeline weeps with joy.', 'Ring the bell, ring it twice!'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const xpFor = (amt) => 100 + Math.min(400, Math.floor(Math.max(0, Number(amt) || 0) / 50));
  const levelIdx = (xp) => { let i = 0; while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++; return i; };
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);

  function xpOf(repId) { return Factory.store('deals').all().filter((d) => d.repId === repId).reduce((s, d) => s + (Number(d.xp) || 0), 0); }
  function ranked() {
    const deals = Factory.store('deals').all();
    return Factory.store('salesreps').all().map((r) => {
      const mine = deals.filter((d) => d.repId === r.id);
      const xp = mine.reduce((s, d) => s + (Number(d.xp) || 0), 0);
      return { rep: r, xp, deals: mine.length, revenue: mine.reduce((s, d) => s + (Number(d.amount) || 0), 0), lvl: levelIdx(xp) };
    }).sort((a, b) => b.xp - a.xp || (a.rep.name || '').localeCompare(b.rep.name || ''));
  }

  function seed() {
    let done = false;
    try { done = localStorage.getItem(SEEDED) === '1'; } catch { /* blocked */ }
    if (done) return;
    const reps = Factory.store('salesreps'); const deals = Factory.store('deals');
    if (!reps.all().length) {
      DEMO_REPS.forEach(([name, emoji]) => {
        const r = reps.add({ name, emoji, demo: true });
        const n = Math.floor(Math.random() * 7);
        for (let i = 0; i < n; i++) {
          const amount = Math.round(500 + Math.random() * 20000);
          deals.add({ repId: r.id, repName: name, client: pick(DEMO_CLIENTS), amount, xp: xpFor(amount), demo: true });
        }
      });
    }
    try { localStorage.setItem(SEEDED, '1'); } catch { /* blocked */ }
  }

  const css = document.createElement('style');
  css.textContent = `
    .sa-bar { height: 10px; border-radius: 99px; background: #1f2130; overflow: hidden; margin-top: 6px; }
    .sa-bar > div { height: 100%; background: linear-gradient(90deg, #FF7369, #FFB06D); transition: width .5s; }
    .sa-flash { animation: sa-glow 1.2s ease-out; }
    @keyframes sa-glow { 0% { box-shadow: 0 0 0 0 rgba(255,176,109,.9) } 100% { box-shadow: 0 0 0 18px rgba(255,176,109,0) } }
    .sa-over { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,.75); display: flex; align-items: center; justify-content: center; padding: 16px; overflow: hidden; }
    .sa-rays { position: absolute; width: 160vmax; height: 160vmax; left: 50%; top: 50%; margin: -80vmax 0 0 -80vmax; background: repeating-conic-gradient(rgba(255,176,109,.12) 0 10deg, transparent 10deg 20deg); animation: sa-spin 12s linear infinite; pointer-events: none; }
    .sa-box { position: relative; z-index: 2; max-width: 420px; width: 100%; text-align: center; background: #14161d; border: 2px solid #FFB06D; border-radius: 18px; padding: 22px 18px; animation: sa-pop .5s cubic-bezier(.2,1.6,.4,1); }
    .sa-lvl { display: inline-flex; align-items: center; justify-content: center; width: 96px; height: 96px; border-radius: 50%; background: linear-gradient(135deg, #FF7369, #FFB06D); color: #111; font-size: 40px; font-weight: 900; animation: sa-bounce 1s ease-in-out .4s 2; }
    .sa-conf { position: absolute; top: -40px; font-size: 24px; z-index: 1; animation: sa-fall linear forwards; pointer-events: none; }
    @keyframes sa-pop { 0% { transform: scale(.3) rotate(-8deg); opacity: 0 } 100% { transform: scale(1) rotate(0); opacity: 1 } }
    @keyframes sa-bounce { 0%,100% { transform: scale(1) } 50% { transform: scale(1.18) rotate(6deg) } }
    @keyframes sa-spin { to { transform: rotate(360deg) } }
    @keyframes sa-fall { to { transform: translateY(110vh) rotate(720deg) } }
    @media (prefers-reduced-motion: reduce) { .sa-box, .sa-lvl, .sa-rays, .sa-flash { animation: none; } .sa-conf { display: none; } .sa-bar > div { transition: none; } }`;
  document.head.append(css);

  function levelUp(h, rep, idx) {
    const [, title, badge] = LEVELS[idx];
    const prev = document.activeElement;
    const close = () => { over.remove(); document.removeEventListener('keydown', onKey); if (prev && prev.isConnected) prev.focus(); };
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); if (e.key === 'Escape') close(); } };
    const btn = h('button', { class: 'btn', type: 'button', onclick: close }, 'Claim my glory 🏆');
    const over = h('div', { class: 'sa-over', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sa-dlg-title', onclick: (e) => { if (e.target === over) close(); } },
      h('div', { class: 'sa-rays', 'aria-hidden': 'true' }),
      h('div', { class: 'sa-box' },
        h('div', { class: 'sa-lvl', 'aria-hidden': 'true' }, String(idx + 1)),
        h('h2', { id: 'sa-dlg-title', style: { margin: '12px 0 4px', fontSize: '28px', fontWeight: '900' } }, 'LEVEL UP!'),
        h('p', { style: { margin: '0', wordBreak: 'break-word' } }, `${rep.emoji || '🧑‍💼'} ${rep.name} is now level ${idx + 1}`),
        h('p', { style: { margin: '8px 0 16px', fontSize: '22px', fontWeight: '900', color: '#FFB06D' } }, `${badge} ${title}`),
        btn));
    for (let i = 0; i < 36; i++) {
      over.append(h('span', { class: 'sa-conf', 'aria-hidden': 'true', style: { left: `${Math.random() * 100}%`, animationDuration: `${2 + Math.random() * 2.5}s`, animationDelay: `${Math.random() * 0.8}s` } }, pick(['💰', '🏆', '✨', '📈', '🎉', '⭐', badge])));
    }
    document.body.append(over);
    document.addEventListener('keydown', onKey);
    btn.focus();
  }

  Factory.on('dashboard:widgets', ({ el, ctx }) => {
    if (!el || !ctx) return;
    const { h, go } = ctx;
    const top = ranked()[0];
    el.append(h('div', { class: 'card', style: { marginTop: '12px' } },
      h('h3', {}, '🏆 Top closer'),
      top && top.xp > 0
        ? h('div', {}, h('div', { style: { fontWeight: '900', fontSize: '18px', wordBreak: 'break-word' } }, `${top.rep.emoji || '🧑‍💼'} ${top.rep.name}`),
          h('div', { class: 'muted', style: { fontSize: '13px' } }, `Level ${top.lvl + 1} ${LEVELS[top.lvl][1]} · ${top.xp.toLocaleString()} XP`))
        : h('div', { class: 'muted' }, 'No deals closed yet.'),
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn line sm', type: 'button', onclick: () => go('sales') }, 'Open Sales Arena'))));
  });

  Factory.register({
    id: 'sales', name: 'Sales Arena', icon: '🏆', order: 24,
    render(el, { h, store, toast, emit }) {
      seed();
      const reps = store('salesreps');
      const deals = store('deals');
      const clients = store('clients');
      let flashId = null;

      const repSel = h('select', { id: 'sa-rep' });
      const clientSel = h('select', { id: 'sa-client' });
      const amount = h('input', { id: 'sa-amount', type: 'number', min: 1, max: 100000000, step: '1', inputmode: 'numeric', placeholder: 'e.g. 4800' });
      const xpHint = h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' }, 'aria-live': 'polite' });
      const updHint = () => { const a = Number(amount.value); xpHint.textContent = a > 0 ? `Worth ${xpFor(a)} XP` : '100 XP per deal, +1 XP per $50 (up to +400)'; };
      amount.addEventListener('input', updHint);

      const newName = h('input', { id: 'sa-newrep', maxlength: 40, placeholder: 'e.g. Rita Rainmaker (made-up name)' });
      const newEmoji = h('select', { id: 'sa-emoji' }, ...EMOJIS.map((e) => h('option', { value: e }, e)));

      const board = h('div', { class: 'list' });
      const recent = h('div', { class: 'list' });
      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });

      function drawSelects() {
        const keepR = repSel.value, keepC = clientSel.value;
        const rs = reps.all().slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        repSel.replaceChildren(...rs.map((r) => h('option', { value: r.id }, `${r.emoji || '🧑‍💼'} ${r.name}`)));
        if (rs.some((r) => r.id === keepR)) repSel.value = keepR;
        const cs = clients.all().slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        clientSel.replaceChildren(h('option', { value: '' }, '🎲 A mystery demo client'), ...cs.map((c) => h('option', { value: c.id }, c.name || 'Unnamed client')));
        if (cs.some((c) => c.id === keepC)) clientSel.value = keepC;
      }

      function close() {
        const rep = reps.get(repSel.value);
        if (!rep) { toast('Add a sales rep first'); newName.focus(); return; }
        const amt = Math.round(Number(amount.value));
        if (!Number.isFinite(amt) || amt <= 0) { toast('Enter a deal amount above zero'); amount.focus(); return; }
        const c = clientSel.value ? clients.get(clientSel.value) : null;
        const before = levelIdx(xpOf(rep.id));
        const xp = xpFor(amt);
        const rec = deals.add({ repId: rep.id, repName: rep.name, client: c ? (c.name || 'Unnamed client') : pick(DEMO_CLIENTS), amount: amt, xp });
        emit('sales:deal', rec);
        const after = levelIdx(xpOf(rep.id));
        amount.value = ''; updHint();
        flashId = rep.id;
        draw();
        if (after > before) {
          emit('sales:levelup', { repId: rep.id, level: after + 1, title: LEVELS[after][1] });
          levelUp(h, rep, after);
        } else toast(`+${xp} XP · ${pick(CHEERS)}`);
      }

      function addRep() {
        const name = clip(newName.value, 40);
        if (!name) { toast('Give the new rep a name'); newName.focus(); return; }
        const r = reps.add({ name, emoji: EMOJIS.includes(newEmoji.value) ? newEmoji.value : '🦊' });
        newName.value = '';
        repSel.value = '';
        drawSelects(); repSel.value = r.id;
        toast(`${r.emoji} ${name} joined as a ${LEVELS[0][1]}`);
        draw();
      }
      newName.addEventListener('keydown', (e) => { if (e.key === 'Enter') addRep(); });
      amount.addEventListener('keydown', (e) => { if (e.key === 'Enter') close(); });

      function draw() {
        drawSelects();
        const all = ranked();
        const ds = deals.all();
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '🤝 Deals closed'), h('div', { class: 'big' }, String(ds.length))),
          h('div', { class: 'card' }, h('h3', {}, '💰 Revenue'), h('div', { class: 'big' }, money(ds.reduce((s, d) => s + (Number(d.amount) || 0), 0)))),
          h('div', { class: 'card' }, h('h3', {}, '⭐ Total XP'), h('div', { class: 'big' }, ds.reduce((s, d) => s + (Number(d.xp) || 0), 0).toLocaleString())));

        if (!all.length) board.replaceChildren(h('p', { class: 'muted' }, 'No sales reps yet. Add one above.'));
        else board.replaceChildren(...all.map((s, i) => {
          const [, title, badge] = LEVELS[s.lvl];
          const next = LEVELS[s.lvl + 1];
          const pct = next ? Math.min(100, Math.round(((s.xp - LEVELS[s.lvl][0]) / (next[0] - LEVELS[s.lvl][0])) * 100)) : 100;
          const medal = s.xp > 0 ? (['🥇', '🥈', '🥉'][i] || `#${i + 1}`) : '';
          return h('div', { class: `card${flashId === s.rep.id ? ' sa-flash' : ''}` },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' } },
              h('div', { class: 'row', style: { flexWrap: 'nowrap', minWidth: '0', alignItems: 'center' } },
                h('span', { 'aria-hidden': 'true', style: { fontSize: '36px', lineHeight: '1' } }, s.rep.emoji || '🧑‍💼'),
                h('div', { style: { minWidth: '0' } },
                  h('b', { style: { wordBreak: 'break-word' } }, `${medal ? `${medal} ` : ''}${s.rep.name}`),
                  h('div', { style: { color: '#FFB06D', fontWeight: '700', fontSize: '14px' } }, `${badge} Lv ${s.lvl + 1} · ${title}`))),
              h('div', { style: { textAlign: 'right', whiteSpace: 'nowrap' } },
                h('div', { style: { fontWeight: '800', fontVariantNumeric: 'tabular-nums' } }, `${s.xp.toLocaleString()} XP`),
                h('div', { class: 'muted', style: { fontSize: '12px' } }, `${s.deals} deal${s.deals === 1 ? '' : 's'} · ${money(s.revenue)}`))),
            h('div', { class: 'sa-bar', role: 'progressbar', 'aria-label': next ? `${s.rep.name}: progress to ${next[1]}` : `${s.rep.name}: max level`, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
              h('div', { style: { width: `${pct}%` } })),
            h('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '6px' } },
              h('span', { class: 'muted', style: { fontSize: '12px' } }, next ? `${(next[0] - s.xp).toLocaleString()} XP to ${next[2]} ${next[1]}` : 'Max level. Legends never cold-call.'),
              h('span', { class: 'row', style: { gap: '6px' } },
                s.rep.demo ? h('span', { class: 'pill demo' }, 'Demo') : null,
                h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Remove ${s.rep.name}`, onclick: () => {
                  if (!confirm(`Remove ${s.rep.name} and their ${s.deals} deal${s.deals === 1 ? '' : 's'}?`)) return;
                  deals.all().filter((d) => d.repId === s.rep.id).forEach((d) => deals.remove(d.id));
                  reps.remove(s.rep.id); toast('Rep has left to "pursue other opportunities"'); draw();
                } }, 'Remove'))));
        }));
        flashId = null;

        const rows = ds.slice().sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 30);
        if (!rows.length) recent.replaceChildren(h('p', { class: 'muted' }, 'No deals yet. Close one above.'));
        else recent.replaceChildren(...rows.map((d) => {
          const r = reps.get(d.repId);
          return h('div', { class: 'card', style: { padding: '12px' } },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, `🤝 ${d.client || 'Mystery client'} · ${money(d.amount)}`),
                h('div', { class: 'muted', style: { fontSize: '12px', wordBreak: 'break-word' } }, `${r ? `${r.emoji || ''} ${r.name}` : (d.repName || 'Former rep')} · +${Number(d.xp) || 0} XP · ${new Date(d.created).toLocaleString()}`)),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete deal with ${d.client || 'client'}`, onclick: () => {
                deals.remove(d.id); toast('Deal un-closed. XP clawed back.'); draw();
              } }, 'Delete')));
        }));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Close deals, earn XP, level up. From Cold Caller to Legendary Rainmaker.'),
          h('span', { class: 'pill demo' }, 'Demo reps · made-up names')),
        h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' } },
          h('div', { class: 'card' },
            h('h3', {}, '🤝 Log a closed deal'),
            h('label', { for: 'sa-rep' }, 'Sales rep'), repSel,
            h('label', { for: 'sa-client' }, 'Client'), clientSel,
            h('label', { for: 'sa-amount' }, 'Deal amount ($)'), amount, xpHint,
            h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn', type: 'button', onclick: close }, 'Close deal 🔔'))),
          h('div', { class: 'card' },
            h('h3', {}, '🧑‍💼 Hire a rep'),
            h('label', { for: 'sa-newrep' }, 'Name'), newName,
            h('label', { for: 'sa-emoji' }, 'Spirit animal'), newEmoji,
            h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn line', type: 'button', onclick: addRep }, 'Add rep')),
            h('p', { class: 'muted', style: { fontSize: '12px', margin: '10px 0 0' } }, `Titles: ${LEVELS.map((l) => l[1]).join(' → ')}`))),
        stats,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Leaderboard'),
        board,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Recent deals'),
        recent,
      );
      updHint();
      draw();
    },
  });
})();
