// SaaS Factory core: module registry, hash router, localStorage-backed stores, DOM helper, event bus.
const Factory = (() => {
  const modules = [];
  const listeners = {};
  const stores = {};

  /** Safe DOM builder: h('button', { class: 'btn', onclick: fn }, 'Save'). Strings become text nodes (never HTML). */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
    return el;
  }

  /** A named collection of records saved in localStorage ("saasfactory.<name>"). */
  function store(name) {
    if (stores[name]) return stores[name];
    const key = `saasfactory.${name}`; const subs = [];
    let items = [];
    try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch { items = []; }
    const persist = () => { try { localStorage.setItem(key, JSON.stringify(items)); } catch { /* full */ } subs.forEach((f) => f(items)); emit(`store:${name}`, items); };
    const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    return (stores[name] = {
      all: () => items.slice(),
      get: (i) => items.find((x) => x.id === i) || null,
      add: (obj) => { const rec = { id: id(), created: Date.now(), ...obj }; items.push(rec); persist(); return rec; },
      update: (i, patch) => { items = items.map((x) => (x.id === i ? { ...x, ...patch, updated: Date.now() } : x)); persist(); },
      remove: (i) => { items = items.filter((x) => x.id !== i); persist(); },
      on: (f) => subs.push(f),
    });
  }

  function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  function emit(ev, data) { (listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); }

  function toast(text) { const t = document.getElementById('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2500); }
  const go = (id) => { location.hash = `#/${id}`; };
  const ctx = { h, store, toast, go, on, emit, modules: () => modules.slice() };

  function register(mod) {
    if (!mod || !mod.id || typeof mod.render !== 'function') return console.warn('Factory.register: needs id and render()', mod);
    if (modules.some((m) => m.id === mod.id)) return console.warn(`Factory.register: duplicate module "${mod.id}"`);
    modules.push({ order: 100, icon: '▫️', ...mod });
    modules.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }

  function route() {
    const id = location.hash.replace(/^#\/?/, '') || (modules[0] && modules[0].id);
    const mod = modules.find((m) => m.id === id) || modules[0];
    const nav = document.getElementById('nav'); nav.replaceChildren(...modules.map((m) => h('a', { href: `#/${m.id}`, class: m === mod ? 'on' : '' }, h('span', {}, m.icon), m.name)));
    document.getElementById('title').textContent = mod ? mod.name : 'SaaS Factory';
    document.querySelector('.side').classList.remove('open');
    const view = document.getElementById('view'); view.replaceChildren();
    if (mod) { try { mod.render(view, ctx); } catch (e) { console.error(e); view.append(h('p', { class: 'muted' }, `The module "${mod.name}" crashed. Someone should mutate a fix!`)); } }
  }

  function start() {
    document.getElementById('menu').addEventListener('click', () => document.querySelector('.side').classList.toggle('open'));
    addEventListener('hashchange', route);
    route();
    emit('ready');
  }

  return { register, start, on, emit, store, h };
})();
