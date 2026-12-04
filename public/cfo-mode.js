// CFO mode: an extra-dark theme, remembered per visitor (localStorage).
// While on, negative numbers on screen are covered with 🙈 "for the CFO's wellbeing" (display only:
// saved data is never changed). A small note explains it. Turning it off re-renders the current module.
(() => {
  const KEY = 'saasfactory-meta.cfoDark'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const RE = /(^|[\s(:=\[])([-\u2212][$€£¥]?\d[\d,.]*(?:\s?%)?)/g;
  let on = false;
  try { on = localStorage.getItem(KEY) === '1'; } catch { /* blocked */ }

  const css = document.createElement('style');
  css.textContent = `
    .cfo-toggle { margin-left: auto; white-space: nowrap; }
    .cfo-toggle[aria-pressed="true"] { background: #1f2130; color: #fff; border-color: #FFB06D; }
    .cfo-note { display: none; margin: 0 0 12px; padding: 8px 12px; border: 1px dashed #2b2e3a; border-radius: 10px; font-size: 13px; color: #9a9cab; }
    html.cfo-dark .cfo-note { display: block; }
    html.cfo-dark, html.cfo-dark body { background: #000; }
    html.cfo-dark .side { background: #030304; border-color: #101116; }
    html.cfo-dark #nav a:hover { background: #0c0d12; }
    html.cfo-dark #nav a.on { background: #11121a; }
    html.cfo-dark .card { background: #07080b; border-color: #14151b; }
    html.cfo-dark input, html.cfo-dark textarea, html.cfo-dark select { background: #000; border-color: #1c1e27; }
    html.cfo-dark th, html.cfo-dark td { border-color: #14151b; }
    .cfo-neg { cursor: help; }`;
  document.head.append(css);

  const skip = (el) => !el || !el.closest || !!el.closest('.cfo-neg, script, style, textarea, option, select, svg, input, #cfo-toggle');

  function fix(t) {
    const parent = t.parentNode;
    if (!parent || parent.nodeType !== 1 || skip(parent)) return;
    const s = t.nodeValue || '';
    RE.lastIndex = 0;
    if (!RE.test(s)) return;
    RE.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0, m;
    while ((m = RE.exec(s))) {
      const start = m.index + m[1].length;
      if (start > last) frag.append(document.createTextNode(s.slice(last, start)));
      const span = document.createElement('span');
      span.className = 'cfo-neg';
      span.setAttribute('role', 'img');
      span.setAttribute('aria-label', 'Negative number hidden in CFO mode');
      span.title = "Hidden for the CFO's wellbeing";
      span.textContent = '🙈';
      frag.append(span);
      last = start + m[2].length;
    }
    if (last < s.length) frag.append(document.createTextNode(s.slice(last)));
    parent.replaceChild(frag, t);
  }

  function scan(node) {
    if (!node) return;
    if (node.nodeType === 3) { fix(node); return; }
    if (node.nodeType !== 1 || skip(node)) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    texts.forEach(fix);
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') fix(r.target);
      else r.addedNodes.forEach(scan);
    }
  });

  let btn = null;
  function apply(rerender) {
    document.documentElement.classList.toggle('cfo-dark', on);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', on ? '#000000' : '#0b0c10');
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? '☀️ Normal mode' : '🌙 CFO mode';
    }
    if (on) {
      scan(document.body);
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    } else {
      observer.disconnect();
      if (rerender) dispatchEvent(new HashChangeEvent('hashchange'));
    }
  }

  function setup() {
    const top = document.querySelector('.top');
    const view = document.getElementById('view');
    if (top && !document.getElementById('cfo-toggle')) {
      btn = document.createElement('button');
      btn.id = 'cfo-toggle';
      btn.type = 'button';
      btn.className = 'btn line sm cfo-toggle';
      btn.title = 'Extra-dark theme that hides negative numbers';
      btn.addEventListener('click', () => {
        on = !on;
        try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* blocked */ }
        apply(true);
        const t = document.getElementById('toast');
        if (t) { t.textContent = on ? '🌙 CFO mode on. Only good news from here.' : '☀️ CFO mode off. Brace yourself.'; t.classList.add('on'); clearTimeout(setup.t); setup.t = setTimeout(() => t.classList.remove('on'), 2500); }
      });
      top.append(btn);
    }
    if (view && !document.querySelector('.cfo-note')) {
      const note = document.createElement('p');
      note.className = 'cfo-note';
      note.setAttribute('role', 'note');
      note.textContent = "🙈 CFO mode: negative numbers are hidden for the CFO's wellbeing. Your data is unchanged; switch to normal mode to see them.";
      view.parentNode.insertBefore(note, view);
    }
    apply(false);
  }

  setup();
})();
