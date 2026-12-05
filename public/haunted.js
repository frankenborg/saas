// Haunted spreadsheet: during the midnight hour (00:00–00:59 local time) the whole app turns spooky.
// Cells and cards flicker, and hovering/tapping them whispers "reconcile me…" (via a title tooltip and a
// small floating whisper that also works on touch screens). A 👻 button in the top bar previews it at any
// time; the preview choice is remembered per visitor (localStorage meta key). Display only: no data changes.
(() => {
  const KEY = 'saasfactory-meta.hauntPreview'; // not "saasfactory." so the dashboard doesn't count it
  const WHISPER = 'reconcile me…';
  const SEL = 'td, th, .card';
  let preview = false;
  try { preview = localStorage.getItem(KEY) === '1'; } catch { /* blocked */ }
  let active = false;
  let wasMidnight = null;

  const css = document.createElement('style');
  css.textContent = `
    .haunt-toggle { white-space: nowrap; padding: 0 10px; }
    .haunt-toggle[aria-pressed="true"] { border-color: #8fe3a5; color: #8fe3a5; background: #0d1a12; }
    .cfo-toggle + .haunt-toggle, .haunt-toggle + .cfo-toggle { margin-left: 6px; }
    .top .haunt-toggle:first-of-type { margin-left: auto; }
    .haunt-note { display: none; margin: 0 0 12px; padding: 8px 12px; border: 1px dashed #3d6b4b; border-radius: 10px; font-size: 13px; color: #8fe3a5; background: #08120c; }
    html.haunted .haunt-note { display: block; }
    html.haunted body { background: radial-gradient(ellipse at top, #0e1a14 0%, #050807 70%) fixed; }
    html.haunted .side { background: #070b09; border-color: #14241b; }
    html.haunted .card { background: #0b120e; border-color: #1c3324; box-shadow: 0 0 14px rgba(120, 255, 170, .05); }
    html.haunted th, html.haunted td { border-color: #1c3324; }
    html.haunted .top h1 { text-shadow: 0 0 8px rgba(143, 227, 165, .55); }
    html.haunted td, html.haunted th, html.haunted .card { animation: haunt-flicker 7s steps(1, end) infinite; }
    html.haunted td:nth-child(2n), html.haunted .card:nth-child(2n) { animation-duration: 5.3s; animation-delay: -1.7s; }
    html.haunted td:nth-child(3n), html.haunted .card:nth-child(3n) { animation-duration: 9.1s; animation-delay: -3.2s; }
    html.haunted tr:nth-child(odd) td:nth-child(4n+1) { animation-duration: 6.2s; animation-delay: -4.4s; }
    html.haunted tr:nth-child(3n) td { animation-duration: 11s; animation-delay: -2.5s; }
    @keyframes haunt-flicker {
      0%, 100% { opacity: 1; }
      61% { opacity: .35; }
      62% { opacity: 1; }
      64% { opacity: .55; }
      66% { opacity: 1; }
      88% { opacity: .8; filter: hue-rotate(60deg); }
      89% { opacity: 1; filter: none; }
    }
    #haunt-whisper { position: fixed; z-index: 70; pointer-events: none; padding: 4px 10px; border-radius: 99px; background: rgba(8, 18, 12, .92); border: 1px solid #3d6b4b; color: #b9f5c9; font: italic 600 13px/1.4 Georgia, "Times New Roman", serif; letter-spacing: .08em; text-shadow: 0 0 6px rgba(143, 227, 165, .8); opacity: 0; transform: translateY(4px); transition: opacity .4s, transform .4s; white-space: nowrap; }
    #haunt-whisper.on { opacity: .95; transform: none; }
    @media (prefers-reduced-motion: reduce) {
      html.haunted td, html.haunted th, html.haunted .card { animation: none; }
      #haunt-whisper { transition: none; }
    }`;
  document.head.append(css);

  const whisper = document.createElement('div');
  whisper.id = 'haunt-whisper';
  whisper.setAttribute('aria-hidden', 'true');
  whisper.textContent = WHISPER;
  document.body.append(whisper);

  // Tooltips: add a title to cells that don't already have one (and remember which ones we touched).
  function tag(root) {
    if (!root || root.nodeType !== 1) return;
    const list = root.matches && root.matches(SEL) ? [root] : [];
    if (root.querySelectorAll) list.push(...root.querySelectorAll(SEL));
    for (const el of list) {
      if (!el.hasAttribute('title')) { el.setAttribute('title', WHISPER); el.setAttribute('data-haunt-title', ''); }
    }
  }
  function untag() {
    document.querySelectorAll('[data-haunt-title]').forEach((el) => {
      if (el.getAttribute('title') === WHISPER) el.removeAttribute('title');
      el.removeAttribute('data-haunt-title');
    });
  }
  const observer = new MutationObserver((records) => {
    for (const r of records) r.addedNodes.forEach(tag);
  });

  // Floating whisper (works on touch, where title tooltips don't show).
  let hideT = null;
  function whisperAt(el) {
    if (!active || !el) return;
    const r = el.getBoundingClientRect();
    const w = 150;
    const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const y = r.top > 40 ? r.top - 32 : r.bottom + 6;
    whisper.style.left = `${x}px`;
    whisper.style.top = `${y}px`;
    whisper.classList.add('on');
    clearTimeout(hideT);
    hideT = setTimeout(() => whisper.classList.remove('on'), 1600);
  }
  let lastCell = null;
  document.addEventListener('pointerover', (e) => {
    if (!active) return;
    const cell = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if (!cell || cell === lastCell) return;
    lastCell = cell;
    if (Math.random() < 0.6) whisperAt(cell);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!active || e.pointerType === 'mouse') return;
    const cell = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if (cell) whisperAt(cell);
  });

  const isMidnight = () => new Date().getHours() === 0;

  let btn = null;
  function say(text) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = text; t.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 2500);
  }

  function apply() {
    const midnight = isMidnight();
    const want = preview || midnight;
    if (btn) {
      btn.setAttribute('aria-pressed', String(want));
      btn.title = midnight ? 'It is the haunted hour. It cannot be stopped.' : preview ? 'Stop the haunting preview' : 'Preview the haunted midnight hour';
      btn.setAttribute('aria-label', btn.title);
    }
    if (wasMidnight === false && midnight) say('🕛 It is midnight. The spreadsheet stirs…');
    wasMidnight = midnight;
    if (want === active) return;
    active = want;
    document.documentElement.classList.toggle('haunted', active);
    if (active) {
      tag(document.body);
      observer.observe(document.body, { childList: true, subtree: true });
    } else {
      observer.disconnect();
      untag();
      whisper.classList.remove('on');
      lastCell = null;
    }
  }

  function setup() {
    const top = document.querySelector('.top');
    const view = document.getElementById('view');
    if (top && !document.getElementById('haunt-toggle')) {
      btn = document.createElement('button');
      btn.id = 'haunt-toggle';
      btn.type = 'button';
      btn.className = 'btn line sm haunt-toggle';
      btn.textContent = '👻';
      btn.addEventListener('click', () => {
        if (isMidnight()) { say('👻 It is midnight. The haunting cannot be stopped.'); return; }
        preview = !preview;
        try { localStorage.setItem(KEY, preview ? '1' : '0'); } catch { /* blocked */ }
        apply();
        say(preview ? '👻 The spreadsheet is haunted… reconcile it.' : '☀️ The ghosts have been reconciled. For now.');
      });
      const cfo = document.getElementById('cfo-toggle');
      if (cfo) cfo.before(btn); else top.append(btn);
    }
    if (view && !document.querySelector('.haunt-note')) {
      const note = document.createElement('p');
      note.className = 'haunt-note';
      note.setAttribute('role', 'note');
      note.textContent = '👻 The haunted hour: the cells are restless and something keeps whispering "reconcile me…". Your data is unchanged.';
      view.parentNode.insertBefore(note, view);
    }
    apply();
    setInterval(apply, 20000);
  }

  setup();
})();
