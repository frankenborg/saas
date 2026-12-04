// Signatures: an email signature generator that makes overly long corporate signatures:
// stacked titles, inspirational quotes, legal disclaimers and a tiny ASCII logo. Copy to clipboard.
// The form is kept under a meta key; saved signatures go to the "signatures" store (local only):
// { name, text }. Uses the newest pivot tagline (from the "pivots" store) when there is one.
// Emits "signature:copied" and "signature:saved".
(() => {
  const KEY = 'saasfactory-meta.signatureForm'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const LEVELS = [
    { id: 'long', label: 'Long', titles: 3, quotes: 1, disclaimers: 2, extras: 2 },
    { id: 'very', label: 'Very long', titles: 5, quotes: 2, disclaimers: 4, extras: 4 },
    { id: 'legal', label: 'Legally actionable', titles: 8, quotes: 3, disclaimers: 7, extras: 6 },
  ];
  const TITLES = ['Thought Leader', 'Certified Scrum Master (online, 45 min)', 'Synergy Evangelist', 'TEDx Attendee', 'Serial Intrapreneur',
    'Chief Vibes Officer', 'Growth Hacker', 'Keynote Speaker (twice, once at a wedding)', 'Forbes Reader', 'Disruptor-in-Residence',
    'Blockchain Enthusiast (2021)', 'Ex-Founder of 3 stealth startups', 'Notion Power User', 'Six Sigma Yellow Belt', 'Podcast Guest',
    'Lifelong Learner', 'Mentor', 'Angel Investor ($50 in total)', 'LinkedIn Top Voice (self-nominated)', 'Agile Coach Coach',
    'AI Whisperer', 'Inbox Zero Practitioner (aspiring)', 'Husband of a Very Patient Spouse', 'Dog Parent', 'Marathoner (half)'];
  const QUOTES = [
    '"Move fast and circle back." — Unknown',
    '"The best time to pivot was yesterday. The second best time is now." — Our CEO (a cat)',
    '"Synergy is not a word, it is a lifestyle." — Me',
    '"If you are not first, you are a fast follower." — A slide deck',
    '"Be the low-hanging fruit you wish to see in the world." — Gandhi (probably not)',
    '"Hustle in silence. Let your out-of-office reply make the noise." — Anonymous VP',
    '"There is no I in team, but there is in KPI." — HR',
    '"Every meeting could have been an email. This email could have been a meeting." — Ancient proverb',
    '"Dream big. Then schedule a follow-up." — Calendar app',
    '"Done is better than perfect. Shipped is better than done." — The Feelings Board',
    '"Fortune favours the bold. And the well-funded." — Series B',
    '"I came, I saw, I aligned." — Julius Caesar, Head of Strategy',
  ];
  const DISCLAIMERS = [
    'CONFIDENTIALITY NOTICE: This email and any attachments are intended solely for the addressee. If you received it by mistake, please delete it, forget it, and undergo light hypnosis.',
    'Please consider the environment before printing this email. Also before reading it. Also before replying-all.',
    'The views expressed in this email are my own and not those of my employer, my manager, my therapist or Gerald the office goat.',
    'This message may contain forward-looking statements, backward-looking statements and statements that are just looking around.',
    'Any deadlines mentioned in this email are aspirational and non-binding.',
    'Sent from my smart fridge. Please excuse brevity, typos and the smell of cheese.',
    'This email has been scanned for viruses, vibes and buzzwords. Results: inconclusive.',
    'Nothing in this email constitutes a binding offer, contract, promise, or genuine enthusiasm.',
    'If you are not the intended recipient, congratulations: you are now the intended recipient. Welcome aboard.',
    'Response times may vary depending on coffee machine availability.',
    'WARNING: Replying to this email may result in a calendar invite.',
    'By reading this footer you agree to the footer. The footer may be updated at any time without notice.',
    'This signature is longer than the email. That is intentional and part of our brand.',
  ];
  const EXTRAS = [
    '🌱 Proud member of the Carbon-Neutral Inbox Initiative',
    '🏆 Winner: "Most Synergistic Signature" 2024, 2025, 2026 (self-awarded)',
    '📅 My working hours may not be your working hours. My working hours are always.',
    '🗓️ Book time with me: just reply and wait 3-5 business weeks',
    '🎧 Currently listening to: the sound of my own leadership',
    '📈 Ask me about our Q4 roadmap (please do not ask me about our Q4 roadmap)',
    '🐐 Proud colleague of Gerald, Chief Lawn Officer',
    '☕ Fuelled by cloud-brewed coffee',
    '🔮 Today\'s synergy score: off the charts',
    '🧘 Out of office in spirit since Monday',
    '🌍 HQ: Everywhere. Also nowhere. Hybrid.',
    '📣 We\'re hiring! (We are not hiring.)',
    '🦙 Legendary Llama loyalty tier member',
  ];

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const take = (r, a, n) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x.slice(0, n); };
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const initials = (s) => (clip(s, 60).split(/[\s-]+/).filter(Boolean).map((w) => w[0]).join('').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'SF').slice(0, 3);

  const LOGOS = [
    (i) => { const t = ` ${i.split('').join(' ')} `; const bar = '═'.repeat(t.length); return [`╔${bar}╗`, `║${t}║`, `╚${bar}╝`]; },
    (i) => ['   /\\', '  /  \\', ` /${i.padEnd(3, ' ').slice(0, 3).padStart(3, ' ')} \\`.replace(/^ \/(...)\s\\$/, ' /$1 \\'), '/______\\'].map((l, n) => (n === 2 ? ` /${i.padStart(2 + Math.ceil(i.length / 2), ' ').padEnd(4, ' ')}\\` : l)),
    (i) => ['  .-""-.', ` / ${i.padEnd(3, ' ')}  \\`, ' \\  ~~  /', "  '-..-'"],
    (i) => ['+---+---+', `| ${i[0] || 'S'} | ${i[1] || '✦'} |`, '+---+---+', `| ${i[2] || '★'} | ↗ |`, '+---+---+'],
  ];

  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return s; } catch { /* corrupt */ }
    return null;
  }
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } };

  function build(f, tagline) {
    const lvl = LEVELS.find((l) => l.id === f.level) || LEVELS[1];
    const r = rng(hash(`sig|${f.seed}`));
    const name = clip(f.name, 60) || 'Alex Placeholder';
    const title = clip(f.title, 80) || 'Senior Vice President of Vibes';
    const company = clip(f.company, 60) || 'SaaS Factory';
    const phone = clip(f.phone, 40);
    const logo = LOGOS[Math.floor(r() * LOGOS.length)](initials(company));
    const sep = '─'.repeat(44);
    const out = ['-- ', '', 'Best regards, warmest wishes and synergistic salutations,', ''];
    out.push(name.toUpperCase(), title, take(r, TITLES, lvl.titles).join(' | '), '');
    out.push(...logo.map((l) => `  ${l}`));
    out.push(`  ${company}`);
    if (tagline) out.push(`  ${tagline}`);
    out.push('');
    if (phone) out.push(`📞 ${phone} (texts preferred, calls tolerated, voicemails ignored)`);
    out.push(...take(r, EXTRAS, lvl.extras), '', sep);
    out.push(...take(r, QUOTES, lvl.quotes), sep, '');
    take(r, DISCLAIMERS, lvl.disclaimers).forEach((d) => out.push(d, ''));
    out.push(`© ${new Date().getFullYear()} ${company}. All rights reserved. Some wrongs also reserved.`);
    return out.join('\n');
  }

  const css = document.createElement('style');
  css.textContent = `
    .sig-pre { margin: 0; padding: 14px; background: #0f1016; border: 1px solid #2b2e3a; border-radius: 10px; white-space: pre-wrap; overflow-wrap: anywhere; font: 12.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #e9e9ee; max-height: 520px; overflow-y: auto; }
    .sig-chip[aria-pressed="true"] { background: #1f2130; color: #fff; }
    @media (max-width: 600px) { .sig-pre { font-size: 11.5px; padding: 10px; } }`;
  document.head.append(css);

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }

  Factory.register({
    id: 'signatures', name: 'Signatures', icon: '✍️', order: 42,
    render(el, { h, store, toast, emit }) {
      const sigs = store('signatures');
      const pivots = store('pivots');
      const form = { name: '', title: '', company: 'SaaS Factory', phone: '', level: 'very', seed: Math.floor(Math.random() * 1e9), ...(load() || {}) };
      const tagline = () => {
        const p = pivots.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0))[0];
        return p && p.tagline ? clip(p.tagline, 120) : 'We build software that builds software.';
      };

      const field = (id, key, label, ph, max) => {
        const inp = h('input', { id, maxlength: max, placeholder: ph, value: form[key] || '', autocomplete: 'off' });
        inp.addEventListener('input', () => { form[key] = inp.value; save(form); draw(); });
        return h('div', {}, h('label', { for: id }, label), inp);
      };
      const preview = h('pre', { class: 'sig-pre', 'aria-label': 'Signature preview', tabindex: '0' });
      const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Signature length', style: { marginTop: '12px' } });
      const list = h('div', { class: 'list' });
      const text = () => build(form, tagline());

      function draw() {
        preview.textContent = text();
        chips.replaceChildren(h('span', { class: 'muted', style: { fontSize: '13px' } }, 'Length:'), ...LEVELS.map((l) => h('button', {
          class: 'btn line sm sig-chip', type: 'button', 'aria-pressed': String(form.level === l.id),
          onclick: () => { form.level = l.id; save(form); draw(); },
        }, l.label)));
      }

      async function doCopy(t) {
        if (await copy(t)) { toast('📋 Copied. Paste responsibly.'); emit('signature:copied', { length: t.length }); }
        else toast('Could not copy. Select the text and copy it by hand.');
      }

      function drawSaved() {
        const all = sigs.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No saved signatures yet. Press "Save" to keep one.')); return; }
        list.replaceChildren(...all.map((s) => h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1' } }, `✍️ ${s.name || 'Signature'}`),
            h('div', { class: 'row' },
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Copy signature ${s.name || ''}`, onclick: () => doCopy(String(s.text || '')) }, 'Copy'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete signature ${s.name || ''}`, onclick: () => { sigs.remove(s.id); toast('Signature shredded'); drawSaved(); } }, 'Delete'))),
          h('details', { style: { marginTop: '6px' } },
            h('summary', { style: { cursor: 'pointer', color: '#9a9cab', fontSize: '13px' } }, `Show (${String(s.text || '').split('\n').length} lines)`),
            h('pre', { class: 'sig-pre', style: { marginTop: '8px' } }, String(s.text || ''))),
          h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, new Date(s.created).toLocaleString()))));
      }

      const reshuffle = h('button', { class: 'btn line', type: 'button', onclick: () => { form.seed = Math.floor(Math.random() * 1e9); save(form); draw(); toast('🎲 New flourishes'); } }, '🎲 Reshuffle');
      const copyBtn = h('button', { class: 'btn', type: 'button', onclick: () => doCopy(text()) }, '📋 Copy to clipboard');
      const saveBtn = h('button', { class: 'btn line', type: 'button', onclick: () => {
        const rec = sigs.add({ name: `${clip(form.name, 60) || 'Alex Placeholder'} · ${(LEVELS.find((l) => l.id === form.level) || LEVELS[1]).label}`, text: text() });
        emit('signature:saved', rec); toast('Signature saved'); drawSaved();
      } }, 'Save');

      el.append(
        h('p', { class: 'muted' }, 'Generate a gloriously long corporate email signature: titles, quotes, disclaimers and a tiny ASCII logo. Everything stays in this browser.'),
        h('div', { class: 'card' },
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' } },
            field('sig-name', 'name', 'Your name', 'e.g. Alex Placeholder', 60),
            field('sig-title', 'title', 'Job title', 'e.g. Senior VP of Vibes', 80),
            field('sig-company', 'company', 'Company', 'e.g. SaaS Factory', 60),
            field('sig-phone', 'phone', 'Phone (optional)', 'e.g. 555-0100', 40)),
          chips,
          h('div', { class: 'row', style: { marginTop: '12px' } }, copyBtn, reshuffle, saveBtn)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 10px' } }, 'Preview'),
        preview,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Saved signatures'),
        list,
      );
      draw(); drawSaved();
    },
  });
})();
