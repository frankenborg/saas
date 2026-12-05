// Pricing Page generator: a customisable three-plan pricing table (Free, Pro, Enterprise).
// Enterprise is "call us, we will not answer": its button pretends to ring and nobody picks up.
// The whole config is one object under a meta key (local only). Emits "pricing:changed".
(() => {
  const KEY = 'saasfactory-meta.pricing'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const PLAN_IDS = ['free', 'pro', 'enterprise'];
  const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
  const fid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const DEFAULT = () => ({
    headline: 'Simple, honest pricing',
    sub: 'Pick a plan. Upgrade when the synergy kicks in.',
    currency: '$', period: 'month', highlight: 'pro',
    plans: {
      free: { name: 'Free', price: '0', tagline: 'For tinkerers and the gloriously frugal', cta: 'Start for free' },
      pro: { name: 'Pro', price: '29', tagline: 'For teams that mean business', cta: 'Go Pro' },
      enterprise: { name: 'Enterprise', price: '', tagline: "Call us. We will not answer.", cta: '📞 Call us' },
    },
    features: [
      ['Up to 3 projects', true, true, true],
      ['Unlimited projects', false, true, true],
      ['Buzzword Bingo cards', true, true, true],
      ['Priority fax support', false, true, true],
      ['Gerald the goat reviews your documents', false, true, true],
      ['Dedicated account manager (unreachable)', false, false, true],
      ['SLA of 99.9% (of the time we are thinking of you)', false, false, true],
      ['Custom contract with extra-tiny fine print', false, false, true],
    ].map(([label, free, pro, enterprise]) => ({ id: fid(), label, free, pro, enterprise })),
  });

  function load() {
    const d = DEFAULT();
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch { s = null; }
    if (!s || typeof s !== 'object') return d;
    const out = {
      headline: clip(s.headline ?? d.headline, 120), sub: clip(s.sub ?? d.sub, 240),
      currency: clip(s.currency ?? d.currency, 5), period: clip(s.period ?? d.period, 20),
      highlight: PLAN_IDS.includes(s.highlight) || s.highlight === 'none' ? s.highlight : d.highlight,
      plans: {}, features: [],
    };
    for (const id of PLAN_IDS) {
      const p = (s.plans && s.plans[id]) || {};
      out.plans[id] = {
        name: clip(p.name ?? d.plans[id].name, 40), price: clip(p.price ?? d.plans[id].price, 20),
        tagline: clip(p.tagline ?? d.plans[id].tagline, 120), cta: clip(p.cta ?? d.plans[id].cta, 40),
      };
    }
    out.features = Array.isArray(s.features)
      ? s.features.slice(0, 50).filter((f) => f && typeof f === 'object').map((f) => ({
        id: typeof f.id === 'string' ? f.id : fid(), label: clip(f.label, 120), free: !!f.free, pro: !!f.pro, enterprise: !!f.enterprise,
      }))
      : d.features;
    return out;
  }
  const save = (c) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* full or blocked */ } };

  const css = document.createElement('style');
  css.textContent = `
    .pr-preview { background: #0f1016; border: 1px solid #1e2029; border-radius: 16px; padding: 22px 14px; margin-top: 12px; }
    .pr-head { text-align: center; margin-bottom: 18px; }
    .pr-head h2 { margin: 0; font-size: clamp(22px, 5vw, 30px); font-weight: 900; word-break: break-word; }
    .pr-head p { margin: 6px 0 0; color: #9a9cab; word-break: break-word; }
    .pr-plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; align-items: stretch; }
    .pr-plan { position: relative; background: #14161d; border: 1px solid #2b2e3a; border-radius: 16px; padding: 20px 16px; display: flex; flex-direction: column; min-width: 0; }
    .pr-plan.pr-hot { border: 2px solid #FFB06D; box-shadow: 0 0 24px rgba(255,176,109,.15); }
    .pr-badge { position: absolute; top: -11px; left: 50%; transform: translateX(-50%); background: linear-gradient(90deg, #FF7369, #FFB06D); color: #111; font-size: 12px; font-weight: 800; padding: 2px 12px; border-radius: 99px; white-space: nowrap; }
    .pr-name { font-size: 18px; font-weight: 800; word-break: break-word; }
    .pr-tag { color: #9a9cab; font-size: 13px; margin-top: 2px; min-height: 20px; word-break: break-word; }
    .pr-price { font-size: 34px; font-weight: 900; margin: 12px 0 2px; word-break: break-word; line-height: 1.1; }
    .pr-price small { font-size: 14px; font-weight: 600; color: #9a9cab; }
    .pr-feats { list-style: none; padding: 0; margin: 14px 0; flex: 1; display: grid; gap: 6px; align-content: start; }
    .pr-feats li { display: flex; gap: 8px; font-size: 14px; word-break: break-word; }
    .pr-feats li.pr-no { color: #5d5f6b; text-decoration: line-through; }
    .pr-ring { margin: 8px 0 0; font-size: 13px; color: #FFB06D; font-style: italic; min-height: 20px; text-align: center; }
    .pr-frow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 8px 0; border-bottom: 1px solid #1e2029; }
    .pr-checks { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .pr-checks label { margin: 0; display: flex; gap: 4px; align-items: center; color: #ddd; cursor: pointer; }
    .pr-checks input[type=checkbox] { width: 18px; height: 18px; margin: 0; }
    @media (max-width: 600px) { .pr-frow { grid-template-columns: 1fr; } }`;
  document.head.append(css);

  Factory.register({
    id: 'pricing', name: 'Pricing Page', icon: '💸', order: 31,
    render(el, { h, toast, emit }) {
      let cfg = load();
      let ringTimer = null;
      const changed = () => { save(cfg); drawPreview(); emit('pricing:changed', cfg); };

      const preview = h('div', { class: 'pr-preview', 'aria-label': 'Pricing table preview' });
      const ringEl = h('p', { class: 'pr-ring', 'aria-live': 'polite' });

      function priceNode(p) {
        const raw = String(p.price || '').trim();
        if (!raw) return h('div', { class: 'pr-price' }, 'Call us');
        const isNum = /^\d+([.,]\d+)?$/.test(raw);
        if (isNum && Number(raw.replace(',', '.')) === 0) return h('div', { class: 'pr-price' }, `${cfg.currency}0`, h('small', {}, ' forever'));
        return h('div', { class: 'pr-price' }, isNum ? `${cfg.currency}${raw}` : raw,
          isNum && cfg.period ? h('small', {}, ` / ${cfg.period}`) : null);
      }

      function callUs() {
        clearTimeout(ringTimer);
        const steps = ['📞 Ringing…', '📞 Ringing… ringing…', '📞 Still ringing. Hold music: a kazoo cover of Vivaldi.', '📵 No answer. As promised.'];
        let i = 0;
        const next = () => {
          if (!ringEl.isConnected) return;
          ringEl.textContent = steps[i];
          if (i === steps.length - 1) { toast('Nobody answered. Enterprise-grade unavailability ✨'); return; }
          i++; ringTimer = setTimeout(next, 1100);
        };
        next();
      }

      function drawPreview() {
        const plans = PLAN_IDS.map((id) => {
          const p = cfg.plans[id];
          const hot = cfg.highlight === id;
          const feats = cfg.features.filter((f) => f.label.trim());
          return h('section', { class: `pr-plan${hot ? ' pr-hot' : ''}`, 'aria-label': `${p.name || id} plan` },
            hot ? h('span', { class: 'pr-badge' }, '⭐ Most popular') : null,
            h('div', { class: 'pr-name' }, p.name || '(unnamed plan)'),
            h('div', { class: 'pr-tag' }, p.tagline),
            priceNode(p),
            h('ul', { class: 'pr-feats' }, ...feats.map((f) => h('li', { class: f[id] ? '' : 'pr-no' },
              h('span', { 'aria-hidden': 'true' }, f[id] ? '✅' : '✖️'),
              h('span', {}, f.label, h('span', { class: 'sr-only' }, f[id] ? ' (included)' : ' (not included)'))))),
            h('button', {
              class: hot ? 'btn' : 'btn line', type: 'button', style: { width: '100%' },
              onclick: () => {
                if (id === 'enterprise') callUs();
                else toast(`🎉 Welcome to ${p.name || 'the plan'}! (Demo: no payment, no account.)`);
              },
            }, p.cta || 'Choose'),
            id === 'enterprise' ? ringEl : null);
        });
        preview.replaceChildren(
          h('div', { class: 'pr-head' }, h('h2', {}, cfg.headline || 'Pricing'), cfg.sub ? h('p', {}, cfg.sub) : null),
          h('div', { class: 'pr-plans' }, ...plans));
      }

      // --- Editor
      const input = (id, label, value, max, onset, extra = {}) => h('div', { style: { minWidth: '0' } },
        h('label', { for: id }, label),
        h('input', { id, value, maxlength: max, ...extra, oninput: (e) => { onset(clip(e.target.value, max)); changed(); } }));

      const general = h('div', {},
        input('pr-headline', 'Headline', cfg.headline, 120, (v) => { cfg.headline = v; }),
        input('pr-sub', 'Subtitle', cfg.sub, 240, (v) => { cfg.sub = v; }),
        h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' } },
          input('pr-cur', 'Currency symbol', cfg.currency, 5, (v) => { cfg.currency = v; }),
          input('pr-period', 'Billing period', cfg.period, 20, (v) => { cfg.period = v; }),
          h('div', {}, h('label', { for: 'pr-hot' }, 'Highlighted plan'),
            h('select', { id: 'pr-hot', onchange: (e) => { cfg.highlight = e.target.value; changed(); } },
              ...PLAN_IDS.map((id) => h('option', { value: id, selected: cfg.highlight === id }, cfg.plans[id].name || id)),
              h('option', { value: 'none', selected: cfg.highlight === 'none' }, 'None')))));

      const plansBox = h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' } },
        ...PLAN_IDS.map((id) => {
          const p = cfg.plans[id];
          return h('div', { class: 'card', style: { background: '#101118' } },
            h('h3', {}, id === 'free' ? '🌱 Plan 1' : id === 'pro' ? '🚀 Plan 2' : '🏢 Plan 3'),
            input(`pr-${id}-name`, 'Name', p.name, 40, (v) => { p.name = v; }),
            input(`pr-${id}-price`, 'Price (number, or text; empty = "Call us")', p.price, 20, (v) => { p.price = v; }),
            input(`pr-${id}-tag`, 'Tagline', p.tagline, 120, (v) => { p.tagline = v; }),
            input(`pr-${id}-cta`, 'Button text', p.cta, 40, (v) => { p.cta = v; }));
        }));

      const featList = h('div');
      const newFeat = h('input', { id: 'pr-new', maxlength: 120, placeholder: 'e.g. Unlimited coffee machine integrations' });
      const addFeat = () => {
        const label = clip(newFeat.value.trim(), 120);
        if (!label) { toast('Type a feature first'); newFeat.focus(); return; }
        if (cfg.features.length >= 50) { toast('50 features is plenty. Even for Enterprise.'); return; }
        cfg.features.push({ id: fid(), label, free: false, pro: true, enterprise: true });
        newFeat.value = ''; changed(); drawFeatures(); newFeat.focus();
      };
      newFeat.addEventListener('keydown', (e) => { if (e.key === 'Enter') addFeat(); });

      function drawFeatures() {
        if (!cfg.features.length) { featList.replaceChildren(h('p', { class: 'muted' }, 'No features yet. Add one below.')); return; }
        featList.replaceChildren(...cfg.features.map((f, i) => {
          const name = f.label || `Feature ${i + 1}`;
          return h('div', { class: 'pr-frow' },
            h('input', { value: f.label, maxlength: 120, 'aria-label': `Feature ${i + 1} text`, oninput: (e) => { f.label = clip(e.target.value, 120); changed(); } }),
            h('div', { class: 'pr-checks' },
              ...PLAN_IDS.map((id) => h('label', {},
                h('input', { type: 'checkbox', checked: !!f[id], 'aria-label': `${name} included in ${cfg.plans[id].name || id}`, onchange: (e) => { f[id] = e.target.checked; changed(); } }),
                h('span', { 'aria-hidden': 'true' }, cfg.plans[id].name || id))),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Move ${name} up`, disabled: i === 0, onclick: () => {
                [cfg.features[i - 1], cfg.features[i]] = [cfg.features[i], cfg.features[i - 1]]; changed(); drawFeatures();
              } }, '↑'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Move ${name} down`, disabled: i === cfg.features.length - 1, onclick: () => {
                [cfg.features[i + 1], cfg.features[i]] = [cfg.features[i], cfg.features[i + 1]]; changed(); drawFeatures();
              } }, '↓'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete ${name}`, onclick: () => {
                cfg.features.splice(i, 1); changed(); drawFeatures(); toast('Feature removed');
              } }, 'Delete')));
        }));
      }

      function asText() {
        const lines = [cfg.headline, cfg.sub, ''];
        for (const id of PLAN_IDS) {
          const p = cfg.plans[id];
          const raw = String(p.price || '').trim();
          const isNum = /^\d+([.,]\d+)?$/.test(raw);
          const price = !raw ? 'Call us' : isNum ? `${cfg.currency}${raw}${cfg.period ? ` / ${cfg.period}` : ''}` : raw;
          lines.push(`== ${p.name}${cfg.highlight === id ? ' (most popular)' : ''} · ${price} ==`);
          if (p.tagline) lines.push(p.tagline);
          cfg.features.filter((f) => f.label.trim()).forEach((f) => lines.push(`${f[id] ? '[x]' : '[ ]'} ${f.label}`));
          lines.push('');
        }
        return lines.join('\n').trim();
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Build a pricing table for your SaaS. Edit below; the preview updates as you type.'),
          h('span', { class: 'pill demo' }, 'Demo · no real payments')),
        h('h2', { style: { fontSize: '17px', margin: '0' } }, 'Preview'),
        preview,
        h('div', { class: 'row', style: { marginTop: '12px' } },
          h('button', { class: 'btn line sm', type: 'button', onclick: () => {
            try { navigator.clipboard.writeText(asText()).then(() => toast('Pricing copied 📋'), () => toast('Could not copy')); } catch { toast('Could not copy'); }
          } }, '📋 Copy as text'),
          h('button', { class: 'btn line sm', type: 'button', onclick: () => {
            if (!confirm('Reset the pricing page to the default plans and features?')) return;
            el.replaceChildren(); cfg = DEFAULT(); save(cfg); emit('pricing:changed', cfg);
            Factory.register; dispatchEvent(new HashChangeEvent('hashchange'));
            toast('Pricing reset');
          } }, 'Reset to defaults')),
        h('div', { class: 'card', style: { marginTop: '20px' } }, h('h3', {}, '✏️ Page'), general),
        h('h2', { style: { fontSize: '17px', margin: '20px 0 10px' } }, 'Plans'),
        plansBox,
        h('div', { class: 'card', style: { marginTop: '20px' } },
          h('h3', {}, '✅ Features'),
          h('p', { class: 'muted', style: { margin: '0 0 6px', fontSize: '13px' } }, 'Tick which plans include each feature.'),
          featList,
          h('label', { for: 'pr-new' }, 'New feature'), newFeat,
          h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: addFeat }, 'Add feature'))),
      );
      drawPreview(); drawFeatures();
    },
  });
})();
