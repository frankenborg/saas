// Contracts: generate a playful contract for a client, with absurd fine print in tiny text.
// Data lives in the "contracts" store (local only):
//   { number, clientId, clientName, vendor, service, fee, start, months, finePrint: [text], signed, signedAt }
// Emits "contracts:created" and "contracts:signed". Not legal advice, obviously.
(() => {
  const CLAUSES = [
    'Vendor reserves the right to bring a llama to meetings. The llama may not vote but will be listened to.',
    'All deadlines are measured in "business moons".',
    '{client} agrees that a "quick call" lasts no more than 47 minutes.',
    'Gerald the office goat may eat up to one (1) copy of this contract without voiding it.',
    'Disputes shall be settled by a single round of rock-paper-scissors, best of one, no rematches.',
    'The word "synergy" may be used no more than three times per invoice.',
    'Vendor is not liable for delays caused by Mercury in retrograde, Mercury in direct, or Mercury generally.',
    '{client} acknowledges that "the Cloud" is a metaphor and contains no actual weather.',
    'All emails sent after 6 p.m. are legally considered poetry.',
    'This contract is void if read aloud in a pirate voice. Arrr.',
    'Each party shall bring snacks to every third meeting. Raisins do not count as snacks.',
    'The CEO (a cat) may walk across the keyboard at any time; any resulting text is binding.',
    '{client} may request "just one small change" exactly once per quarter.',
    'Any pivot must be announced with a drumroll.',
    '{vendor} reserves the right to name a server after {client}. It will be moody.',
    'Both parties agree that the office plant is a stakeholder and must be cc\'d.',
    'Clause 14b does not exist. Asking about clause 14b triggers clause 14c.',
    'Faxed copies of this agreement are valid even if they arrive upside down.',
    'Meetings that could have been an email will be billed at email rates.',
    'If this contract is printed, the printer must be thanked politely.',
    '{vendor} may sing during deployments. {client} may not request encores.',
    'Force majeure includes acts of God, acts of goat, and the Wi-Fi password changing.',
    'This agreement is governed by the laws of physics and, where those fail, vibes.',
    'Both parties waive the right to write "per my last email".',
    'Signing in blue ink grants a small, unquantifiable bonus to good karma.',
    'Unused hours roll over into a jar labelled "Someday".',
    '{client} agrees not to say "can you see my screen?" more than twice per call.',
    'In the event of a tie, the llama decides.',
    'Deliverables may be delivered by carrier pigeon. The pigeon must be tipped.',
    'This contract self-destructs never. Sorry, we checked.',
  ];
  const SERVICES = ['Synergy consulting retainer', 'Website rebrand (round 8)', 'Bespoke spreadsheet artistry', 'Cloud migration (to a fluffier cloud)', 'Emergency PowerPoint polish', 'Quarterly vibe audit'];
  const DAY = 24 * 60 * 60 * 1000;
  const money = (n) => (Number(n) || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const fill = (t, c) => t.split('{client}').join(c.clientName || 'Client').split('{vendor}').join(c.vendor || 'Vendor');
  const endOf = (c) => { const d = parse(c.start); return d ? new Date(d.getFullYear(), d.getMonth() + (Number(c.months) || 0), d.getDate()) : null; };
  const fmtDate = (d) => (d ? d.toLocaleDateString() : '—');

  const css = document.createElement('style');
  css.textContent = `
    .ct-paper { background: #f6f1e3; color: #222; font-family: Georgia, "Times New Roman", serif; border-radius: 6px; padding: 18px; margin-top: 12px; line-height: 1.5; overflow-wrap: anywhere; box-shadow: inset 0 0 30px rgba(120,100,60,.15); }
    .ct-paper .ct-title { text-align: center; font-size: clamp(18px, 5vw, 24px); font-weight: 900; margin: 0; letter-spacing: .02em; }
    .ct-paper .ct-sub { text-align: center; font-size: 12px; color: #555; margin: 2px 0 10px; }
    .ct-paper h4 { margin: 14px 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .08em; color: #333; }
    .ct-paper p { margin: 0 0 6px; font-size: 15px; }
    .ct-sigs { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px; margin-top: 18px; }
    .ct-sig { border-top: 1px solid #333; padding-top: 4px; font-size: 12px; color: #444; min-height: 40px; }
    .ct-sig .ct-ink { font-family: "Brush Script MT", "Segoe Script", cursive; font-size: 22px; color: #1d3f9a; display: block; }
    .ct-fine { margin: 18px 0 0; padding: 8px 0 0 16px; border-top: 1px solid #bbb; font-size: 7.5px; line-height: 1.35; color: #555; }
    .ct-fine li { margin: 0 0 2px; }
    .ct-big .ct-fine { font-size: 13px; color: #333; }
    .ct-mag[aria-pressed="true"] { background: #1f2130; color: #fff; border-color: #FFB06D; }`;
  document.head.append(css);

  Factory.register({
    id: 'contracts', name: 'Contracts', icon: '📜', order: 29,
    render(el, { h, store, toast, emit, go }) {
      const contracts = store('contracts');
      const clients = store('clients');
      let draft = null;
      let big = false;
      const open = new Set();
      el.classList.toggle('ct-big', big);

      const clientSel = h('select', { id: 'ct-client' });
      const customName = h('input', { id: 'ct-custom', maxlength: 80, placeholder: 'e.g. Ziggy Moonwhistle' });
      const customWrap = h('div', {}, h('label', { for: 'ct-custom' }, 'Client name'), customName);
      const vendor = h('input', { id: 'ct-vendor', maxlength: 80, value: 'SaaS Factory Inc.' });
      const service = h('input', { id: 'ct-service', maxlength: 160, placeholder: `e.g. ${pick(SERVICES)}` });
      const fee = h('input', { id: 'ct-fee', type: 'number', min: 0, max: 100000000, step: '0.01', inputmode: 'decimal', placeholder: 'e.g. 4999' });
      const start = h('input', { id: 'ct-start', type: 'date', value: iso(new Date(Date.now() + 7 * DAY)) });
      const months = h('select', { id: 'ct-months' }, ...[1, 3, 6, 12, 24, 99].map((n) => h('option', { value: String(n) }, n === 99 ? '99 months (basically forever)' : `${n} month${n === 1 ? '' : 's'}`)));
      months.value = '12';
      const count = h('select', { id: 'ct-count' }, ...[3, 5, 8, 12].map((n) => h('option', { value: String(n) }, `${n} clauses`)));
      count.value = '5';

      function drawClients() {
        const list = clients.all().slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        const keep = clientSel.value;
        clientSel.replaceChildren(...list.map((c) => h('option', { value: c.id }, c.name || 'Unnamed client')), h('option', { value: '__custom' }, '✍️ Someone else (type a name)'));
        clientSel.value = [...clientSel.options].some((o) => o.value === keep) ? keep : (list[0] ? list[0].id : '__custom');
        customWrap.style.display = clientSel.value === '__custom' ? 'block' : 'none';
      }
      clientSel.addEventListener('change', () => { customWrap.style.display = clientSel.value === '__custom' ? 'block' : 'none'; });

      const finePrint = () => shuffle(CLAUSES).slice(0, Math.min(CLAUSES.length, Number(count.value) || 5));

      function generate() {
        let clientId = null, clientName;
        if (clientSel.value === '__custom') {
          clientName = clip(customName.value, 80);
          if (!clientName) { toast('Who is the contract for?'); customName.focus(); return; }
        } else {
          const c = clients.get(clientSel.value);
          if (!c) { toast('That client is gone. Pick another.'); drawClients(); return; }
          clientId = c.id; clientName = c.name || 'Unnamed client';
        }
        const svc = clip(service.value, 160) || clip(service.placeholder.replace(/^e\.g\. /, ''), 160);
        const amt = Math.round(Number(fee.value) * 100) / 100;
        if (!Number.isFinite(amt) || amt <= 0) { toast('Enter a fee above zero'); fee.focus(); return; }
        if (!parse(start.value)) { toast('Pick a start date'); return; }
        draft = {
          number: `SF-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
          clientId, clientName, vendor: clip(vendor.value, 80) || 'SaaS Factory Inc.', service: svc, fee: amt,
          start: start.value, months: Number(months.value) || 12, finePrint: finePrint(), signed: false,
        };
        drawDraft();
        toast('📜 Contract drafted. Read the fine print. (Nobody does.)');
      }

      function doc(c) {
        const end = endOf(c);
        const fine = Array.isArray(c.finePrint) ? c.finePrint : [];
        return h('article', { class: 'ct-paper', 'aria-label': `Contract ${c.number || ''} with ${c.clientName || 'client'}` },
          h('p', { class: 'ct-title' }, 'Master Services Agreement'),
          h('p', { class: 'ct-sub' }, `No. ${c.number || '—'} · Made in good faith and mild caffeination`),
          h('h4', {}, '1. Parties'),
          h('p', {}, `This agreement is made between ${c.vendor || 'Vendor'} ("Vendor") and ${c.clientName || 'Client'} ("Client"), together "the Parties", who are both very excited about this.`),
          h('h4', {}, '2. Services'),
          h('p', {}, `Vendor will provide: ${c.service || 'unspecified wonders'}. Vendor will do so with diligence, enthusiasm and at least one slide deck.*`),
          h('h4', {}, '3. Fees'),
          h('p', {}, `Client agrees to pay ${money(c.fee)} for the services, invoiced in a calm and friendly manner. Late invoices may become anxious.*`),
          h('h4', {}, '4. Term'),
          h('p', {}, `This agreement starts on ${fmtDate(parse(c.start))} and runs for ${c.months} month${c.months === 1 ? '' : 's'}, until ${fmtDate(end)}, unless both Parties agree to extend it over cake.*`),
          h('h4', {}, '5. Entire agreement'),
          h('p', {}, 'This document, including the fine print below, is the entire agreement. Especially the fine print.*'),
          h('div', { class: 'ct-sigs' },
            h('div', { class: 'ct-sig' }, c.signed ? h('span', { class: 'ct-ink' }, c.vendor || 'Vendor') : null, `For Vendor: ${c.vendor || 'Vendor'}`),
            h('div', { class: 'ct-sig' }, c.signed ? h('span', { class: 'ct-ink' }, c.clientName || 'Client') : null, `For Client: ${c.clientName || 'Client'}`)),
          fine.length ? h('ol', { class: 'ct-fine', 'aria-label': 'Fine print' }, ...fine.map((t) => h('li', {}, `* ${fill(String(t), c)}`))) : null);
      }

      function text(c) {
        const end = endOf(c);
        return [
          `MASTER SERVICES AGREEMENT No. ${c.number}`,
          '',
          `1. Parties: ${c.vendor} ("Vendor") and ${c.clientName} ("Client").`,
          `2. Services: ${c.service}.`,
          `3. Fees: ${money(c.fee)}.`,
          `4. Term: ${fmtDate(parse(c.start))} to ${fmtDate(end)} (${c.months} months).`,
          '5. Entire agreement: this document, especially the fine print.',
          '',
          c.signed ? `Signed by both Parties on ${new Date(c.signedAt || Date.now()).toLocaleDateString()}.` : 'Unsigned draft.',
          '',
          'Fine print:',
          ...(c.finePrint || []).map((t, i) => `${i + 1}. ${fill(String(t), c)}`),
          '',
          '(A playful demo contract from SaaS Factory. Not legal advice.)',
        ].join('\n');
      }

      function copy(c) {
        try {
          navigator.clipboard.writeText(text(c)).then(() => toast('Contract copied 📋'), () => toast('Could not copy. Select the text instead.'));
        } catch { toast('Could not copy. Select the text instead.'); }
      }

      const magBtn = h('button', { class: 'btn line sm ct-mag', type: 'button', 'aria-pressed': 'false', onclick: () => {
        big = !big;
        el.classList.toggle('ct-big', big);
        magBtn.setAttribute('aria-pressed', String(big));
        toast(big ? '🔍 Fine print magnified. Now you know.' : 'Fine print shrunk back to legally tiny');
      } }, '🔍 Magnify fine print');

      const draftBox = h('div', { 'aria-live': 'polite' });
      function drawDraft() {
        if (!draft) { draftBox.replaceChildren(); return; }
        draftBox.replaceChildren(h('div', { class: 'card', style: { marginTop: '16px', borderColor: '#FFB06D' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            h('h3', { style: { margin: '0' } }, '📝 Draft'), h('span', { class: 'pill demo' }, 'Not legal advice')),
          doc(draft),
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: () => {
              const rec = contracts.add({ ...draft });
              emit('contracts:created', rec);
              open.add(rec.id);
              draft = null; drawDraft(); drawList();
              toast('📜 Contract saved');
            } }, 'Save contract'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { draft.finePrint = finePrint(); drawDraft(); toast('🎲 Fresh fine print'); } }, '🎲 New fine print'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => copy(draft) }, 'Copy'),
            h('button', { class: 'btn line sm', type: 'button', onclick: () => { draft = null; drawDraft(); } }, 'Discard'))));
      }

      const stats = h('div', { class: 'grid', style: { marginTop: '16px' } });
      const list = h('div', { class: 'list' });

      function drawList() {
        const all = contracts.all().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
        const signed = all.filter((c) => c.signed);
        stats.replaceChildren(
          h('div', { class: 'card' }, h('h3', {}, '📜 Contracts'), h('div', { class: 'big' }, String(all.length))),
          h('div', { class: 'card' }, h('h3', {}, '✍️ Signed'), h('div', { class: 'big' }, String(signed.length))),
          h('div', { class: 'card' }, h('h3', {}, '💰 Signed value'), h('div', { class: 'big' }, money(signed.reduce((s, c) => s + (Number(c.fee) || 0), 0)))),
          h('div', { class: 'card' }, h('h3', {}, '🦙 Clauses agreed to'), h('div', { class: 'big' }, String(signed.reduce((s, c) => s + (Array.isArray(c.finePrint) ? c.finePrint.length : 0), 0)))));
        if (!all.length) { list.replaceChildren(h('p', { class: 'muted' }, 'No contracts yet. Generate one above.')); return; }
        list.replaceChildren(...all.map((c) => {
          const isOpen = open.has(c.id);
          const client = c.clientId ? clients.get(c.clientId) : null;
          const deleted = c.clientId && !client;
          return h('div', { class: 'card' },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { minWidth: '0', flex: '1' } },
                h('b', { style: { wordBreak: 'break-word' } }, `📜 ${c.clientName || 'Client'}${deleted ? ' (deleted)' : ''}`),
                h('div', { class: 'muted', style: { fontSize: '13px', wordBreak: 'break-word' } }, `${c.number || '—'} · ${c.service || ''}`)),
              h('div', { style: { textAlign: 'right' } },
                h('span', { class: 'pill', style: c.signed ? { color: '#5fd38d', borderColor: '#5fd38d' } : { color: '#FFB06D', borderColor: '#FFB06D' } }, c.signed ? '✍️ Signed' : 'Unsigned'),
                h('div', { style: { fontWeight: '800', marginTop: '4px', fontVariantNumeric: 'tabular-nums' } }, money(c.fee)))),
            h('div', { class: 'row', style: { marginTop: '10px' } },
              h('button', { class: 'btn line sm', type: 'button', 'aria-expanded': String(isOpen), onclick: () => { if (isOpen) open.delete(c.id); else open.add(c.id); drawList(); } }, isOpen ? 'Hide' : 'View'),
              !c.signed ? h('button', { class: 'btn sm', type: 'button', onclick: () => {
                if (!confirm('Sign this contract, fine print and all? The llama is watching.')) return;
                contracts.update(c.id, { signed: true, signedAt: Date.now() });
                emit('contracts:signed', contracts.get(c.id));
                open.add(c.id);
                toast('✍️ Signed! The llama has been notified 🦙');
                drawList();
              } }, '✍️ Sign') : null,
              h('button', { class: 'btn line sm', type: 'button', onclick: () => copy(c) }, 'Copy'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete contract ${c.number || ''}`, onclick: () => {
                if (!confirm('Shred this contract?')) return;
                contracts.remove(c.id); open.delete(c.id); toast('Contract shredded (Gerald helped)'); drawList();
              } }, 'Delete')),
            isOpen ? doc(c) : null,
            h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '8px' } },
              `Created ${new Date(c.created).toLocaleString()}${c.signed && c.signedAt ? ` · Signed ${new Date(c.signedAt).toLocaleString()}` : ''}`));
        }));
      }

      drawClients();
      el.append(
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '12px' } },
          h('span', { class: 'muted' }, 'Generate a playful contract for a client. Always read the fine print.'),
          h('span', { class: 'pill demo' }, 'Just for fun · not legal advice')),
        h('div', { class: 'card' },
          h('h3', {}, '📜 New contract'),
          h('label', { for: 'ct-client' }, 'Client'), clientSel,
          customWrap,
          h('label', { for: 'ct-service' }, 'Services'), service,
          h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' } },
            h('div', {}, h('label', { for: 'ct-fee' }, 'Fee ($)'), fee),
            h('div', {}, h('label', { for: 'ct-start' }, 'Start date'), start),
            h('div', {}, h('label', { for: 'ct-months' }, 'Term'), months),
            h('div', {}, h('label', { for: 'ct-count' }, 'Fine print'), count)),
          h('label', { for: 'ct-vendor' }, 'Vendor (that\'s you)'), vendor,
          h('div', { class: 'row', style: { marginTop: '12px' } },
            h('button', { class: 'btn', type: 'button', onclick: generate }, 'Generate contract'),
            magBtn,
            h('button', { class: 'btn line sm', type: 'button', onclick: () => go('clients') }, '👥 Open Clients'))),
        draftBox,
        stats,
        h('h2', { style: { fontSize: '17px', margin: '24px 0 0' } }, 'Contracts'),
        list,
      );
      drawList();
    },
  });
})();
