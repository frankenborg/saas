// Support: a demo customer support chat where the bot politely declines every request,
// getting more creative with every message (polite → bureaucratic → absurd → cosmic).
// Messages live in the "supportchat" store (local only): { from: 'user' | 'bot', text, tier }.
// Emits "support:declined" with the saved bot reply. Nothing is sent anywhere: the bot is a script.
(() => {
  const TIERS = [
    { name: 'Polite', color: '#5fd38d', lines: [
      (s) => `Thank you so much for reaching out about “${s}”! Unfortunately, that's not something I can help with today.`,
      () => 'I completely understand how you feel. Sadly, the answer is no. Is there anything else I can say no to?',
      () => 'Great question! I\'m afraid we\'re unable to do that. Have a wonderful day! 😊',
      () => 'I\'ve checked with the whole team, and it\'s a no from all of us. A very warm, very sincere no.',
      (s) => `I hear you, and “${s}” sounds lovely. We just won't be doing it.`,
    ] },
    { name: 'Bureaucratic', color: '#7dd3fc', lines: [
      (s, t) => `Your request “${s}” has been logged as ticket #${t} and immediately closed as "Won't fix".`,
      () => 'Per section 14.2(b) of our Terms of Disservice, requests submitted on a weekday cannot be granted. The same applies to weekends.',
      () => 'I\'ve escalated this to my manager. My manager is also me. We had a meeting. We both said no.',
      () => 'To process this request, please fill in Form NO-7 in triplicate, fax it to us, then shred it.',
      (s) => `“${s}” is on our roadmap, scheduled for Q5. Of a year to be determined.`,
      () => 'Our compliance department reviewed your request and found it 100% compliant. Therefore: no.',
    ] },
    { name: 'Creative', color: '#FFB06D', lines: [
      () => 'I asked the Magic 8-Ball. It said "Outlook not so good". Then it said "no". Then it rolled under the sofa.',
      () => 'Gerald the goat from HR has reviewed your request. He ate it. That\'s a no.',
      (s) => `I ran “${s}” through our AI. It became self-aware, read your request, and politely declined.`,
      () => 'A haiku for you: Your request arrives / like cherry blossoms in spring. / Gently, petals: no.',
      () => 'I would love to help, but Mercury is in retrograde and so is our helpfulness.',
      () => 'The CFO has hidden the answer for their wellbeing. I peeked. It was no.',
      () => 'We pivoted 4 minutes ago. We are now Uber for saying no. Business is booming.',
    ] },
    { name: 'Cosmic', color: '#c084fc', lines: [
      () => 'I have consulted every timeline in the multiverse. In 14,000,605 of them the answer is no. In the other one, also no.',
      () => 'No. Nope. Nah. Negative. Non. Nein. Nyet. Nej. Ei. Hapana. 🙅 (I am running out of languages, not refusals.)',
      () => 'Our servers are powered entirely by declined requests. If I said yes, the lights would go out across three continents.',
      () => 'I\'m putting you on hold. 🎵 … 🎵 … 🎵 … Thank you for holding. Your call is important to us. No.',
      () => 'Interpretive dance response: 🙅 💃 🙅‍♂️ 🕺 🙅‍♀️ (Translation, for accessibility: no.)',
      (s) => `The heat death of the universe is scheduled before “${s}”. We'll circle back then. (We won't.)`,
      () => 'I have written your request on a paper plane and launched it into the sun. The sun said no.',
    ] },
  ];
  const SUGGEST = ['Can I get a refund?', 'Please reset my password', 'Can I talk to a human?', 'Is the app down?', 'Can you just say yes once?', 'Cancel my subscription'];
  const GREETING = 'Hi! 👋 I\'m Nora, your SaaS Factory support assistant. How can I not help you today?';
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const css = document.createElement('style');
  css.textContent = `
    .sp-log { display: flex; flex-direction: column; gap: 8px; max-height: min(460px, 60vh); overflow-y: auto; padding: 4px 2px 8px; }
    .sp-msg { max-width: 85%; padding: 9px 13px; border-radius: 16px; word-break: break-word; white-space: pre-wrap; }
    .sp-bot { align-self: flex-start; background: #1f2130; border-bottom-left-radius: 4px; }
    .sp-user { align-self: flex-end; background: linear-gradient(90deg, #FF7369, #FFB06D); color: #111; font-weight: 600; border-bottom-right-radius: 4px; }
    .sp-meta { font-size: 11px; margin-top: 3px; opacity: .75; }
    .sp-typing span { display: inline-block; width: 6px; height: 6px; margin: 0 2px; border-radius: 50%; background: #9a9cab; animation: sp-dot 1s infinite; }
    .sp-typing span:nth-child(2) { animation-delay: .15s; } .sp-typing span:nth-child(3) { animation-delay: .3s; }
    @keyframes sp-dot { 0%, 60%, 100% { transform: translateY(0); opacity: .5 } 30% { transform: translateY(-4px); opacity: 1 } }
    @media (prefers-reduced-motion: reduce) { .sp-typing span { animation: none; } }`;
  document.head.append(css);

  Factory.register({
    id: 'support', name: 'Support', icon: '🙅', order: 66,
    render(el, { h, store, toast, emit }) {
      const chat = store('supportchat');
      let typing = false;
      const used = new Set();

      const log = h('div', { class: 'sp-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Support conversation' });
      const typingEl = h('div', { class: 'sp-msg sp-bot sp-typing', 'aria-label': 'Nora is typing' }, h('span'), h('span'), h('span'));
      const input = h('input', { id: 'sp-input', maxlength: 300, placeholder: 'Describe your problem…', autocomplete: 'off' });
      const sendBtn = h('button', { class: 'btn', type: 'button', onclick: () => send(input.value) }, 'Send');
      const askedEl = h('div', { class: 'big' });
      const moodEl = h('div', { class: 'big', style: { fontSize: '20px' } });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(input.value); });

      const sorted = () => chat.all().slice().sort((a, b) => (a.created || 0) - (b.created || 0));
      const userCount = () => chat.all().filter((m) => m.from === 'user').length;

      function reply(text) {
        const n = userCount(); // includes the message just sent
        const tier = Math.min(TIERS.length - 1, Math.floor((n - 1) / 3));
        const lines = TIERS[tier].lines;
        let idx = lines.map((_, i) => i).filter((i) => !used.has(`${tier}:${i}`));
        if (!idx.length) { lines.forEach((_, i) => used.delete(`${tier}:${i}`)); idx = lines.map((_, i) => i); }
        const i = pick(idx); used.add(`${tier}:${i}`);
        let out = lines[i](clip(text, 50), 10000 + Math.floor(Math.random() * 90000));
        if (/\bplease\b/i.test(text) && tier > 0) out += ' (Your "please" has been noted. It did not help.)';
        if (/\bhuman\b/i.test(text)) out += ' 🤖 All our humans are also busy saying no.';
        return { text: out, tier };
      }

      function send(raw) {
        const text = clip(raw, 300);
        if (!text) { toast('Tell Nora what you need. She is ready to decline it.'); input.focus(); return; }
        if (typing) return;
        chat.add({ from: 'user', text });
        input.value = '';
        const r = reply(text);
        typing = true; sendBtn.disabled = true; sendBtn.style.opacity = '.5';
        draw();
        const finish = () => {
          const rec = chat.add({ from: 'bot', text: r.text, tier: r.tier });
          emit('support:declined', rec);
          typing = false; sendBtn.disabled = false; sendBtn.style.opacity = '1';
          if (el.isConnected) { draw(); input.focus(); }
        };
        setTimeout(finish, reduced() ? 300 : 900 + Math.random() * 900);
      }

      function bubble(m) {
        const bot = m.from === 'bot';
        const t = bot && TIERS[m.tier] ? TIERS[m.tier] : null;
        return h('div', { class: `sp-msg ${bot ? 'sp-bot' : 'sp-user'}`, style: t ? { borderLeft: `3px solid ${t.color}` } : null },
          h('span', { class: 'sr-only' }, bot ? 'Nora: ' : 'You: '),
          m.text || '',
          h('div', { class: 'sp-meta' }, `${new Date(m.created).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${t ? ` · ${t.name} decline` : ''}`));
      }

      function draw() {
        const all = sorted().slice(-200);
        log.replaceChildren(
          h('div', { class: 'sp-msg sp-bot' }, h('span', { class: 'sr-only' }, 'Nora: '), GREETING),
          ...all.map(bubble),
          typing ? typingEl : null);
        log.scrollTop = log.scrollHeight;
        const n = userCount();
        askedEl.textContent = String(n);
        const tier = Math.min(TIERS.length - 1, Math.floor(Math.max(0, n) / 3));
        moodEl.textContent = n ? `${TIERS[tier].name}` : 'Fresh & eager';
        moodEl.style.color = n ? TIERS[tier].color : '#e9e9ee';
      }

      const clearBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        if (!chat.all().length) return;
        if (!confirm('Start a new conversation? This chat will be deleted.')) return;
        chat.all().forEach((m) => chat.remove(m.id)); used.clear();
        toast('New conversation. Nora has forgotten everything (and still says no).');
        draw();
      } }, 'New conversation');

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Need help? Our support bot is standing by to decline your request, more creatively every time.'),
          h('span', { class: 'pill demo' }, 'Demo · scripted bot')),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '8px' } },
            h('div', {}, h('b', {}, '🙅 Nora'), h('span', { class: 'muted', style: { fontSize: '13px' } }, ' · Support assistant · 🟢 Online, unhelpfully')),
            clearBtn),
          log,
          h('label', { for: 'sp-input', class: 'sr-only' }, 'Your message'),
          h('div', { class: 'row', style: { flexWrap: 'nowrap', marginTop: '8px' } }, input, sendBtn),
          h('div', { class: 'row', style: { marginTop: '10px' }, role: 'group', 'aria-label': 'Suggested requests' },
            ...SUGGEST.map((s) => h('button', { class: 'btn line sm', type: 'button', onclick: () => send(s) }, s))),
          h('p', { class: 'muted', style: { fontSize: '12px', margin: '10px 0 0' } }, 'This is a joke bot: nothing is sent anywhere, and no real support ticket is created. Chats stay in this browser.')),
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, 'Requests made'), askedEl),
          h('div', { class: 'card' }, h('h3', {}, 'Requests granted'), h('div', { class: 'big' }, '0')),
          h('div', { class: 'card' }, h('h3', {}, 'Decline style'), moodEl)),
      );
      draw();
    },
  });
})();
