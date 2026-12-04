// Jargon Translator: translates plain English into corporate jargon and back, live as you type.
// Dictionary-based (runs fully in the browser). Same text + same "roll" = same wording; 🎲 re-rolls.
// Saved translations go to the "jargon" store (local only): { direction, input, output }.
// Emits "jargon:saved".
(() => {
  // [plain, [jargon options]]
  const PAIRS = [
    ["I don't know", ["I'll circle back on that", "let me take that away and ideate"]],
    ["I'm tired", ["I'm at capacity", "my bandwidth is fully allocated"]],
    ['out of the office', ['OOO']],
    ['talk later', ['circle back', 'take this offline']],
    ['work together', ['synergize', 'collaborate cross-functionally']],
    ['easy win', ['low-hanging fruit', 'quick win']],
    ['think about', ['ideate on', 'double-click on']],
    ['look into', ['deep dive into', 'unpack']],
    ['make a difference', ['move the needle']],
    ['meeting', ['alignment session', 'sync']],
    ['meetings', ['alignment sessions', 'syncs']],
    ['talk', ['touch base', 'connect']],
    ['help', ['add value', 'provide bandwidth support']],
    ['use', ['leverage', 'utilize']],
    ['idea', ['thought leadership opportunity', 'ideation output']],
    ['ideas', ['ideation outputs', 'blue sky thinking']],
    ['problem', ['challenge', 'growth opportunity']],
    ['problems', ['challenges', 'growth opportunities']],
    ['change', ['pivot', 'paradigm shift']],
    ['easy', ['frictionless', 'seamless']],
    ['time', ['bandwidth']],
    ['busy', ['at capacity', 'heads-down']],
    ['agree', ['are aligned', 'have alignment']],
    ['goal', ['north star', 'KPI']],
    ['goals', ['north stars', 'KPIs']],
    ['plan', ['roadmap', 'strategic framework']],
    ['update', ['level set', 'status ping']],
    ['email', ['ping', 'touchpoint']],
    ['fired', ['rightsized', 'transitioned out']],
    ['layoffs', ['rightsizing', 'workforce optimization']],
    ['yes', ["absolutely, let's action that", '100%, aligned']],
    ['finish', ['close the loop on', 'land']],
    ['task', ['action item', 'deliverable']],
    ['tasks', ['action items', 'deliverables']],
    ['customer', ['stakeholder', 'end user']],
    ['customers', ['stakeholders', 'end users']],
    ['boss', ['people leader', 'thought leader']],
    ['team', ['squad', 'tribe']],
    ['lunch', ['refuel session', 'working lunch']],
    ['coffee', ['caffeinated ideation', 'coffee sync']],
    ['money', ['budget', 'revenue stream']],
    ['cheap', ['cost-optimized']],
    ['expensive', ['premium', 'value-dense']],
    ['mistake', ['learning', 'learning opportunity']],
    ['mistakes', ['learnings']],
    ['failed', ['pivoted', 'gained learnings']],
    ['important', ['mission-critical', 'high-impact']],
    ['new', ['innovative', 'next-gen']],
    ['big', ['scalable', 'enterprise-grade']],
    ['better', ['best-in-class', 'world-class']],
    ['improve', ['optimize', 'move the needle on']],
    ['understand', ['have visibility into', 'get line of sight on']],
    ['everyone', ['all stakeholders', 'the whole ecosystem']],
    ['tomorrow', ['next business cycle', 'EOD tomorrow']],
    ['now', ['in real time', 'as a priority']],
    ['soon', ['in the near term', 'shortly, going forward']],
    ['later', ['at a later touchpoint', 'in a future sprint']],
    ['basically', ['at the end of the day']],
    ['honestly', ['to be fully transparent']],
    ['details', ['granular insights']],
    ['ask around', ['run it up the flagpole']],
  ];
  // Jargon that only exists in the decoding direction: [jargon, plain]
  const EXTRA = [
    ['per my last email', 'as I already said'], ['synergy', 'teamwork'], ['synergies', 'things working together'],
    ['holistic', 'whole'], ['empower', 'let'], ['ecosystem', 'everything around us'], ['boil the ocean', 'do way too much'],
    ['thought leader', 'person with opinions'], ['going forward', 'from now on'], ['disrupt', 'copy, but louder'],
    ['learnings', 'lessons'], ['granular', 'detailed'], ['hard stop', 'I have to leave'], ['value add', 'useful thing'],
    ['best practice', 'how we usually do it'], ['game changer', 'nice thing'], ['win-win', 'fine for both of us'],
    ['at the end of the day', 'basically'], ['paradigm', 'way of thinking'], ['bandwidth', 'time'],
    ['circle back', 'talk later'], ['deep dive', 'close look'], ['ideate', 'think'], ['actionable', 'doable'],
    ['alignment', 'agreement'], ['deliverables', 'tasks'], ['leverage', 'use'], ['scalable', 'big'],
    ["let's park that", 'no'], ['open the kimono', 'share information'], ['swim lanes', 'jobs'],
    ['next steps', 'what now'], ['level set', 'update'], ['move the needle', 'make a difference'],
    ['ping me', 'message me'], ['quick win', 'easy win'], ['stakeholders', 'people involved'], ['agile', 'disorganised, quickly'],
  ];
  const OPEN = ['Per my last email, ', 'Just to level set, ', 'Not to boil the ocean, but ', 'Leaning in here, ', 'Quick thought from a 30,000-foot view, '];
  const CLOSE = [" Let's circle back offline.", ' Happy to take this offline.', ' Looking forward to the synergies.', " Let's action this going forward.", ' Thoughts? 🚀'];
  const TAGS = [' #synergy #leadership', ' #grateful #disrupt', ' #thoughtleadership', ' #alignment #growthmindset'];
  const EXAMPLES = {
    toJargon: ["I don't know, let's talk later.", 'We failed, but we have new ideas.', 'Our boss wants a meeting about the problem tomorrow.', "I'm tired. Lunch now?"],
    fromJargon: ["Let's circle back and leverage our synergies going forward.", 'Per my last email, the deliverables need a deep dive.', "We need to move the needle on our KPIs, but I have a hard stop.", 'Not to boil the ocean, but this is a game changer for all stakeholders.'],
  };

  const norm = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'");
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

  const TO = new Map(), FROM = new Map();
  PAIRS.forEach(([p, js]) => {
    TO.set(norm(p), js);
    js.forEach((j) => { if (!FROM.has(norm(j))) FROM.set(norm(j), [p]); });
  });
  EXTRA.forEach(([j, p]) => { if (!FROM.has(norm(j))) FROM.set(norm(j), [p]); });
  const build = (map) => new RegExp(`\\b(?:${[...map.keys()].sort((a, b) => b.length - a.length).map((k) => esc(k).replace(/'/g, "['’]")).join('|')})\\b`, 'gi');
  const RE = { toJargon: build(TO), fromJargon: build(FROM) };

  function matchCase(src, r) {
    if (src.length > 3 && src === src.toUpperCase() && /[A-Z]/.test(src)) return r.toUpperCase();
    if (/^[A-Z]/.test(src)) return r.charAt(0).toUpperCase() + r.slice(1);
    return r;
  }

  function translate(text, dir, level, roll) {
    const dict = dir === 'toJargon' ? TO : FROM;
    const changes = [];
    const re = RE[dir]; re.lastIndex = 0;
    let out = String(text || '').replace(re, (m) => {
      const opts = dict.get(norm(m));
      if (!opts) return m;
      const r = matchCase(m, opts[hash(`${norm(m)}|${roll}`) % opts.length]);
      changes.push([m, r]);
      return r;
    });
    if (dir === 'toJargon' && level > 0 && out.trim()) {
      const k = hash(`${out}|${roll}`);
      out = out.trim();
      if (!/[.!?…]$/.test(out)) out += '.';
      if (level >= 2) {
        const o = OPEN[k % OPEN.length];
        out = o + (/^I\b/.test(out) ? out : out.charAt(0).toLowerCase() + out.slice(1));
      }
      out += CLOSE[(k >>> 4) % CLOSE.length];
      if (level >= 2) out += TAGS[(k >>> 8) % TAGS.length];
    }
    return { out, changes };
  }

  const css = document.createElement('style');
  css.textContent = `
    .jt-dir[aria-pressed="true"] { background: #1f2130; color: #fff; border-color: #FFB06D; }
    .jt-out { min-height: 90px; margin-top: 6px; padding: 12px; border-radius: 10px; border: 1px dashed #FFB06D; background: #0f1016; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 16px; }
    .jt-out.jt-empty { color: #8b8d9a; font-style: italic; }
    .jt-chip { display: inline-block; margin: 4px 6px 0 0; padding: 2px 10px; border-radius: 99px; border: 1px solid #2b2e3a; font-size: 12px; overflow-wrap: anywhere; }`;
  document.head.append(css);

  Factory.register({
    id: 'jargon', name: 'Jargon Translator', icon: '🗣️', order: 46,
    render(el, { h, store, toast, emit }) {
      const saved = store('jargon');
      let dir = 'toJargon';
      let roll = 0;
      let last = { out: '', changes: [] };

      const input = h('textarea', { id: 'jt-in', maxlength: 2000, placeholder: 'Type something in plain English…' });
      const level = h('select', { id: 'jt-level' },
        h('option', { value: '0' }, 'Business casual'),
        h('option', { value: '1' }, 'Extra synergy (adds a sign-off)'),
        h('option', { value: '2' }, 'Full thought leader (opener, sign-off, hashtags)'));
      level.value = '1';
      const levelWrap = h('div', {}, h('label', { for: 'jt-level' }, 'Buzz level'), level);
      const output = h('div', { class: 'jt-out', id: 'jt-out', role: 'status', 'aria-live': 'polite', 'aria-label': 'Translation' });
      const outLabel = h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '12px' } });
      const inLabel = h('label', { for: 'jt-in' });
      const glossary = h('div', { style: { marginTop: '8px' } });
      const examples = h('div', { class: 'row', style: { marginTop: '8px' } });
      const toBtn = h('button', { class: 'btn line sm jt-dir', type: 'button', onclick: () => setDir('toJargon') }, '🙂 Plain → 💼 Jargon');
      const fromBtn = h('button', { class: 'btn line sm jt-dir', type: 'button', onclick: () => setDir('fromJargon') }, '💼 Jargon → 🙂 Plain');
      const list = h('div', { class: 'list' });

      function setDir(d) {
        dir = d;
        toBtn.setAttribute('aria-pressed', String(dir === 'toJargon'));
        fromBtn.setAttribute('aria-pressed', String(dir === 'fromJargon'));
        inLabel.textContent = dir === 'toJargon' ? 'Plain English' : 'Corporate jargon';
        outLabel.textContent = dir === 'toJargon' ? '💼 In corporate jargon' : '🙂 What they actually mean';
        input.placeholder = dir === 'toJargon' ? 'Type something in plain English…' : 'Paste something a manager said…';
        levelWrap.style.display = dir === 'toJargon' ? 'block' : 'none';
        examples.replaceChildren(h('span', { class: 'muted', style: { fontSize: '12px' } }, 'Try:'),
          ...EXAMPLES[dir].map((t) => h('button', { class: 'btn line sm', type: 'button', onclick: () => { input.value = t; run(); } }, t.length > 34 ? `${t.slice(0, 32)}…` : t)));
        run();
      }

      function run() {
        const text = input.value;
        if (!text.trim()) {
          last = { out: '', changes: [] };
          output.textContent = dir === 'toJargon' ? 'Your synergized message will appear here.' : 'The plain truth will appear here.';
          output.classList.add('jt-empty');
          glossary.replaceChildren();
          return;
        }
        last = translate(text, dir, Number(level.value) || 0, roll);
        output.textContent = last.out;
        output.classList.remove('jt-empty');
        const seen = new Set();
        const uniq = last.changes.filter(([a, b]) => { const k = `${norm(a)}>${b}`; if (seen.has(k)) return false; seen.add(k); return true; });
        glossary.replaceChildren(uniq.length
          ? h('div', { class: 'muted', style: { fontSize: '12px' } }, `${uniq.length} term${uniq.length === 1 ? '' : 's'} translated:`)
          : h('div', { class: 'muted', style: { fontSize: '12px' } }, dir === 'toJargon' ? 'No buzzwords found yet. Try words like meeting, problem, idea, help, later.' : 'No jargon detected. Suspiciously clear.'),
        ...uniq.map(([a, b]) => h('span', { class: 'jt-chip' }, `${a} → ${b}`)));
      }

      input.addEventListener('input', run);
      level.addEventListener('change', run);

      function copy() {
        if (!last.out) { toast('Nothing to copy yet'); return; }
        try {
          navigator.clipboard.writeText(last.out).then(() => toast('Copied 📋 Go forth and synergize'), () => toast('Could not copy. Select the text instead.'));
        } catch { toast('Could not copy. Select the text instead.'); }
      }

      function save() {
        const text = input.value.trim();
        if (!text || !last.out) { toast('Type something to translate first'); return; }
        const rec = saved.add({ direction: dir, input: text.slice(0, 2000), output: last.out.slice(0, 3000) });
        emit('jargon:saved', rec);
        toast('📒 Saved to your phrasebook');
        drawList();
      }

      function drawList() {
        const all = saved.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No saved phrases yet. Translate something and press "Save".')); return; }
        list.replaceChildren(...all.map((x) => h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
            h('span', { class: 'pill' }, x.direction === 'fromJargon' ? '💼 → 🙂 Decoded' : '🙂 → 💼 Jargonized'),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Delete saved phrase', onclick: () => { saved.remove(x.id); toast('Phrase deprecated'); drawList(); } }, 'Delete')),
          h('p', { class: 'muted', style: { margin: '8px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: '14px' } }, x.input || ''),
          h('p', { style: { margin: '6px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontWeight: '700' } }, x.output || ''),
          h('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'space-between' } },
            h('span', { class: 'muted', style: { fontSize: '12px' } }, new Date(x.created).toLocaleString()),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { input.value = x.input || ''; setDir(x.direction === 'fromJargon' ? 'fromJargon' : 'toJargon'); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Open')))));
      }

      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Turn plain English into corporate speak, or decode what that last email really meant.'),
          h('span', { class: 'pill demo' }, 'Just for fun')),
        h('div', { class: 'card' },
          h('div', { class: 'row', role: 'group', 'aria-label': 'Translation direction' }, toBtn, fromBtn),
          inLabel, input,
          levelWrap,
          examples,
          outLabel, output,
          glossary,
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: save }, '📒 Save'),
            h('button', { class: 'btn line sm', type: 'button', onclick: copy }, 'Copy'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { roll++; run(); toast('🎲 Fresh buzzwords'); } }, '🎲 Other wording'),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Swap: translate the result back the other way', onclick: () => {
              if (!last.out) { toast('Nothing to swap yet'); return; }
              input.value = last.out; setDir(dir === 'toJargon' ? 'fromJargon' : 'toJargon');
            } }, '⇄ Swap'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { input.value = ''; run(); input.focus(); } }, 'Clear'))),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, '📒 Phrasebook'),
        list,
      );
      setDir('toJargon');
      drawList();
    },
  });
})();
