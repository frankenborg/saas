// Notes: the first tiny module. Add, edit and delete notes.
Factory.register({
  id: 'notes', name: 'Notes', icon: '📝', order: 10,
  render(el, { h, store, toast }) {
    const notes = store('notes');
    const title = h('input', { placeholder: 'Title', maxlength: 120 });
    const body = h('textarea', { placeholder: 'Write something…' });
    const list = h('div', { class: 'list' });
    const draw = () => list.replaceChildren(...notes.all().slice().reverse().map((n) => h('div', { class: 'card' },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, n.title || 'Untitled'),
        h('button', { class: 'btn line sm', onclick: () => { notes.remove(n.id); draw(); } }, 'Delete')),
      h('p', { style: { whiteSpace: 'pre-wrap', margin: '8px 0 0' } }, n.body || ''),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, new Date(n.created).toLocaleString()))));
    el.append(h('div', { class: 'card' }, h('label', {}, 'New note'), title, h('div', { style: { height: '8px' } }), body,
      h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', onclick: () => {
        if (!title.value.trim() && !body.value.trim()) return;
        notes.add({ title: title.value.trim(), body: body.value.trim() }); title.value = ''; body.value = ''; toast('Note saved'); draw();
      } }, 'Save note'))), list);
    draw();
  },
});
