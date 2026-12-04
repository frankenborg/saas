// Dashboard: an overview of every module and how much data each collection holds.
Factory.register({
  id: 'dashboard', name: 'Dashboard', icon: '📊', order: 0,
  render(el, ctx) {
    const { h, modules, go, emit } = ctx;
    const widgets = h('div', { style: { marginBottom: '16px' } });
    const collections = Object.keys(localStorage).filter((k) => k.startsWith('saasfactory.')).map((k) => {
      let n = 0; try { n = JSON.parse(localStorage.getItem(k)).length || 0; } catch { /* skip */ }
      return [k.slice('saasfactory.'.length), n];
    });
    el.append(
      h('p', { class: 'muted' }, 'This business app is being built by the crowd, one module at a time. Every module below was proposed in plain words and built by AI.'),
      widgets,
      h('div', { class: 'grid' },
        h('div', { class: 'card' }, h('h3', {}, 'Modules'), h('div', { class: 'big' }, modules().length)),
        ...collections.map(([name, n]) => h('div', { class: 'card' }, h('h3', {}, name), h('div', { class: 'big' }, n)))),
      h('h2', { style: { fontSize: '17px', margin: '24px 0 10px' } }, 'Modules'),
      h('div', { class: 'grid' }, ...modules().filter((m) => m.id !== 'dashboard').map((m) =>
        h('button', { class: 'card', style: { textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit' }, onclick: () => go(m.id) },
          h('div', { class: 'big' }, m.icon), h('div', {}, m.name)))),
    );
    // Other modules can add widgets to the dashboard by listening to this event.
    emit('dashboard:widgets', { el: widgets, ctx });
  },
});
