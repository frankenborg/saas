// Invoice haiku: a "🌸 Haiku" button on each invoice that shows it as a 5-7-5 haiku
// (client · amount · due date). Listens to "invoices:card" from the Invoices module.
// Nothing is stored; the open state and the re-rolls only live in memory.
(() => {
  const ONES = [['zero', 2], ['one', 1], ['two', 1], ['three', 1], ['four', 1], ['five', 1], ['six', 1], ['seven', 2], ['eight', 1], ['nine', 1], ['ten', 1],
    ['eleven', 3], ['twelve', 1], ['thirteen', 2], ['fourteen', 2], ['fifteen', 2], ['sixteen', 2], ['seventeen', 3], ['eighteen', 2], ['nineteen', 2]];
  const TENS = [null, null, ['twenty', 2], ['thirty', 2], ['forty', 2], ['fifty', 2], ['sixty', 2], ['seventy', 3], ['eighty', 2], ['ninety', 2]];
  const ORD = [null, ['first', 1], ['second', 2], ['third', 1], ['fourth', 1], ['fifth', 1], ['sixth', 1], ['seventh', 2], ['eighth', 1], ['ninth', 1], ['tenth', 1],
    ['eleventh', 3], ['twelfth', 1], ['thirteenth', 2], ['fourteenth', 2], ['fifteenth', 2], ['sixteenth', 2], ['seventeenth', 3], ['eighteenth', 2], ['nineteenth', 2], ['twentieth', 3]];
  const MONTHS = [['January', 4], ['February', 4], ['March', 1], ['April', 2], ['May', 1], ['June', 1], ['July', 2], ['August', 2], ['September', 3], ['October', 3], ['November', 3], ['December', 3]];

  const NAME_T = {
    0: ['{x}'],
    1: ['Dear {x}', 'O {x}', 'Ah, {x}'],
    2: ['{x}, my friend', 'Hey there, {x}', '{x}, dear one'],
    3: ['Dear {x}, hello', 'Oh, {x}, my friend', '{x}, our dear friend'],
    4: ['{x}, old friend of mine', 'Oh, dear client {x}'],
  };
  const AMOUNT_T = {
    open: {
      0: ['{x}'],
      1: ['Owed: {x}', '{x}, please'],
      2: ['You owe {x}', '{x}, alas'],
      3: ['You still owe {x}', '{x} we wait for'],
      4: ['You still owe us {x}', 'Kindly send us {x}'],
      5: ['The sum, still unpaid: {x}', 'Kindly remit, please: {x}'],
      6: ['Ledger softly asks for {x}', 'The sum you still owe us: {x}'],
    },
    paid: {
      0: ['{x}'],
      1: ['Paid: {x}'],
      2: ['We got {x}', '{x}, received'],
      3: ['{x}, all received', 'You paid us {x}'],
      4: ['You kindly paid {x}'],
      5: ['Gratefully received: {x}'],
      6: ['With thanks, we have received {x}'],
    },
  };
  const DATE_T = {
    calm: { 0: ['{x}'], 1: ['{x}. Please.', '{x}. Smile.'], 2: ['{x}. No rush.', '{x}. Breathe in.'], 3: ['{x}. All is calm.', '{x}. Sip some tea.'], 4: ['{x}. The pond is calm.', '{x}. We wait and hope.'] },
    late: { 0: ['{x}'], 1: ['{x}. Gulp.', '{x}. Pay!'], 2: ['{x}. Oh no.', '{x}, alas.'], 3: ['{x}. Tick, tock, tick.', '{x}. The clock weeps.'], 4: ['{x}. Tick, tock, tick, tock.', '{x}. Ghosts are knocking.'] },
    paid: { 0: ['{x}'], 1: ['{x}. Paid.'], 2: ['{x}. All paid.', '{x}. Now paid.'], 3: ['{x}. Paid. Such peace.', '{x}. Paid in full.'], 4: ['{x}. Paid, at last. Peace.'] },
  };

  function say(n) {
    n = Math.floor(n);
    if (n >= 1e9) return { text: 'a billion', syl: 3 };
    if (n < 20) return { text: ONES[n][0], syl: ONES[n][1] };
    const parts = []; let syl = 0;
    const add = (t, s) => { parts.push(t); syl += s; };
    const chunk = (x) => {
      if (x >= 100) { const o = ONES[Math.floor(x / 100)]; add(o[0], o[1]); add('hundred', 2); x %= 100; }
      if (!x) return;
      if (x < 20) add(ONES[x][0], ONES[x][1]);
      else { const t = TENS[Math.floor(x / 10)], o = x % 10; if (o) add(`${t[0]}-${ONES[o][0]}`, t[1] + ONES[o][1]); else add(t[0], t[1]); }
    };
    const m = Math.floor(n / 1e6), th = Math.floor(n / 1000) % 1000, r = n % 1000;
    if (m) { chunk(m); add('million', 2); }
    if (th) { chunk(th); add('thousand', 2); }
    if (r) chunk(r);
    return { text: parts.join(' '), syl };
  }
  function ord(d) {
    if (d <= 20) return { text: ORD[d][0], syl: ORD[d][1] };
    if (d === 30) return { text: 'thirtieth', syl: 3 };
    const t = d < 30 ? 'twenty' : 'thirty', o = ORD[d % 10];
    return { text: `${t}-${o[0]}`, syl: 2 + o[1] };
  }
  // Rough English syllable count, used only for client names.
  function syl(word) {
    let w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const m = w.match(/[aeiouy]{1,2}/g);
    return Math.max(1, m ? m.length : 1);
  }
  const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
  const phrase = (s) => ({ text: s, syl: words(s).reduce((n, w) => n + syl(w), 0) });

  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function fit(cands, target, templates, r) {
    for (const c of cands) {
      const need = target - c.syl;
      if (need >= 0 && templates[need]) return { text: cap(pickR(r, templates[need]).split('{x}').join(c.text)), syl: target };
    }
    const c = cands.slice().sort((a, b) => a.syl - b.syl)[0];
    return { text: cap(c.text), syl: c.syl };
  }

  const dollars = (n) => { const s = say(n); return { text: `${s.text} dollar${n === 1 ? '' : 's'}`, syl: s.syl + 2 }; };
  const about = (p) => ({ text: `about ${p.text}`, syl: p.syl + 2 });
  const sig = (n, k) => { if (n < 1) return n; const p = 10 ** (Math.floor(Math.log10(n)) - k + 1); return Math.round(n / p) * p; };

  function amountCands(amt) {
    amt = Math.max(0, Number(amt) || 0);
    const whole = Math.floor(amt), cents = Math.round((amt - whole) * 100);
    const out = [];
    if (whole >= 1) {
      if (cents) {
        const c = say(cents);
        const d = dollars(whole);
        out.push({ text: `${d.text} and ${c.text} cent${cents === 1 ? '' : 's'}`, syl: d.syl + 1 + c.syl + 1 });
        out.push(about(dollars(Math.round(amt))));
      } else out.push(dollars(whole));
      const r2 = sig(amt, 2), r1 = sig(amt, 1);
      if (r2 !== amt) out.push(about(dollars(r2)));
      if (r1 !== amt) out.push(about(dollars(r1)));
    } else if (cents) {
      const c = say(cents);
      out.push({ text: `${c.text} cent${cents === 1 ? '' : 's'}`, syl: c.syl + 1 });
    }
    out.push({ text: 'a pile of dollars', syl: 5 });
    return out;
  }

  function parse(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }

  function haiku(inv, name, roll) {
    const r = rng(hash(`${inv.id}|${roll}`));
    // Line 1: the client.
    const toks = words(name);
    const nameCands = toks.length
      ? [phrase(toks.join(' ')), phrase(toks[0]), phrase(toks[toks.length - 1])]
      : [{ text: 'our mystery client', syl: 5 }];
    const l1 = fit(nameCands, 5, NAME_T, r);
    // Line 2: the amount.
    const l2 = fit(amountCands(inv.amount), 7, AMOUNT_T[inv.paid ? 'paid' : 'open'], r);
    // Line 3: the due date.
    const d = parse(inv.due);
    const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const mood = inv.paid ? 'paid' : d && d < today ? 'late' : 'calm';
    const dateCands = [];
    if (d) {
      const [mt, ms] = MONTHS[d.getMonth()];
      const o = ord(d.getDate());
      const pre = mood === 'late' ? { text: 'was due', syl: 2 } : { text: 'due', syl: 1 };
      dateCands.push({ text: `${pre.text} ${mt} ${o.text}`, syl: pre.syl + ms + o.syl });
      dateCands.push({ text: `${mt} ${o.text}`, syl: ms + o.syl });
      dateCands.push({ text: `${pre.text} in ${mt}`, syl: pre.syl + 1 + ms });
    }
    dateCands.push({ text: 'due someday soon', syl: 4 });
    const l3 = fit(dateCands, 5, DATE_T[mood], r);
    return [l1, l2, l3];
  }

  const css = document.createElement('style');
  css.textContent = `
    .hk-box { margin: 10px 0 0; padding: 12px 14px; border-left: 3px solid #c084fc; background: #16131f; border-radius: 10px; }
    .hk-lines { margin: 0; font-family: Georgia, "Times New Roman", serif; font-style: italic; font-size: 17px; line-height: 1.6; word-break: break-word; }
    .hk-cap { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; margin-top: 8px; font-size: 12px; }`;
  document.head.append(css);

  const open = new Set();
  const rolls = new Map();

  Factory.on('invoices:card', ({ el, actions, invoice, client }) => {
    if (!el || !actions || !invoice) return;
    const h = Factory.h;
    const name = (client && client.name) || invoice.clientName || '';
    const boxId = `hk-${invoice.id}`;

    function box() {
      const lines = haiku(invoice, name, rolls.get(invoice.id) || 0);
      const text = lines.map((l) => l.text).join('\n');
      return h('figure', { class: 'hk-box', id: boxId, 'aria-label': `Haiku for the invoice of ${name || 'this client'}` },
        h('blockquote', { class: 'hk-lines' }, ...lines.map((l) => h('div', {}, l.text))),
        h('figcaption', { class: 'hk-cap' },
          h('span', { class: 'muted' }, `🌸 ${lines.map((l) => l.syl).join(' · ')} syllables`),
          h('span', { class: 'row', style: { gap: '6px' } },
            h('button', { class: 'btn line sm', type: 'button', onclick: () => {
              rolls.set(invoice.id, (rolls.get(invoice.id) || 0) + 1);
              el.replaceChildren(box());
            } }, '🔄 Another one'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => {
              const t = document.getElementById('toast');
              const say = (m) => { if (t) { t.textContent = m; t.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 2500); } };
              try {
                navigator.clipboard.writeText(text).then(() => say('Haiku copied 🌸'), () => say('Could not copy. Select the text instead.'));
              } catch { say('Could not copy. Select the text instead.'); }
            } }, 'Copy'))));
    }

    const btn = h('button', { class: 'btn line sm', type: 'button', 'aria-controls': boxId });
    const sync = () => {
      const on = open.has(invoice.id);
      btn.setAttribute('aria-expanded', String(on));
      btn.textContent = on ? '🌸 Hide haiku' : '🌸 Haiku';
      el.replaceChildren(...(on ? [box()] : []));
    };
    btn.addEventListener('click', () => {
      if (open.has(invoice.id)) open.delete(invoice.id); else open.add(invoice.id);
      sync();
    });
    actions.append(btn);
    sync();
  });
})();
