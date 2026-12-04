// Recipes: a recipe manager inside the SaaS (the board is confused but supportive).
// Data lives in the "recipes" store (local only):
//   { title, servings, minutes, tags: [text], ingredients: [text], steps: [text], notes }
// Ingredients and steps are entered one per line. Opening a recipe lets you tick off ingredients
// and scale servings (leading quantities are scaled; ticks and scaling are not saved).
// Emits "recipes:saved" and "recipes:deleted".
(() => {
  const BOARD = [
    '"We are not sure why a SaaS needs recipes, but we love the energy." — The Board',
    '"Is this a pivot? Should we tell the investors? Let\'s discuss over lunch." — The Board',
    '"Synergy between B2B and B2Breakfast. Bold." — The Board',
    '"We asked the CEO (a cat). The CEO wants tuna recipes." — The Board',
    '"Confused, but supportive. Mostly hungry." — The Board',
    '"Please add a recipe for success. And one for lasagna." — The Board',
  ];
  const DEMO = [
    { title: 'Synergy Pancakes', servings: 4, minutes: 25, tags: ['breakfast', 'team-building'],
      ingredients: ['200 g flour', '2 eggs', '300 ml milk', '1 tbsp sugar', '1 pinch of salt', '2 tbsp butter, melted'],
      steps: ['Whisk flour, sugar and salt in a bowl.', 'Add eggs and milk; whisk until smooth (align all stakeholders).', 'Stir in the melted butter.', 'Fry ladlefuls in a hot pan until golden on both sides.', 'Serve stacked, like a quarterly report.'],
      notes: 'Best eaten during a stand-up meeting.' },
    { title: 'Deadline Chili', servings: 6, minutes: 60, tags: ['dinner', 'crunch time'],
      ingredients: ['1 onion, chopped', '2 cloves garlic', '500 g minced beef or lentils', '1 can kidney beans', '1 can chopped tomatoes', '2 tsp chili powder', '1 tsp cumin'],
      steps: ['Fry the onion and garlic until soft.', 'Add the mince or lentils and brown them.', 'Add spices, tomatoes and beans.', 'Simmer for 40 minutes, or until the deadline passes.', 'Season and serve with rice.'],
      notes: '' },
    { title: 'Low-Hanging Fruit Salad', servings: 2, minutes: 10, tags: ['quick win', 'dessert'],
      ingredients: ['1 apple', '1 banana', '1 handful of grapes', '1/2 lemon, juiced', '1 tbsp honey'],
      steps: ['Chop all the fruit (start with the easiest).', 'Toss with lemon juice and honey.', 'Present it as a strategic initiative.'],
      notes: 'Takes 10 minutes, report it as 3 sprints.' },
  ];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clip = (s, n) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, n);
  const lines = (s, max, n) => String(s || '').split('\n').map((x) => clip(x, max)).filter(Boolean).slice(0, n);
  const arr = (v) => (Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : []);
  const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo ? Math.min(hi, n) : d; };
  const fmtNum = (n) => String(Math.round(n * 100) / 100);

  // Scale a leading quantity like "200 g", "1/2 lemon", "1.5 cups".
  function scale(line, f) {
    if (f === 1) return line;
    const m = /^(\d+)\s*\/\s*(\d+)|^(\d+(?:[.,]\d+)?)/.exec(line);
    if (!m) return line;
    const v = m[1] ? Number(m[1]) / Math.max(1, Number(m[2])) : Number(m[3].replace(',', '.'));
    if (!Number.isFinite(v)) return line;
    return fmtNum(v * f) + line.slice(m[0].length);
  }

  const css = document.createElement('style');
  css.textContent = `
    .rc-ing { list-style: none; padding: 0; margin: 6px 0 0; display: grid; gap: 4px; }
    .rc-ing label { display: flex; gap: 8px; align-items: flex-start; margin: 0; font-size: 15px; color: #e9e9ee; cursor: pointer; word-break: break-word; }
    .rc-ing input { width: auto; margin-top: 4px; flex: none; }
    .rc-ing .rc-done { text-decoration: line-through; color: #8b8d9a; }
    .rc-steps { margin: 6px 0 0; padding-left: 22px; display: grid; gap: 6px; }
    .rc-steps li { word-break: break-word; }
    .rc-scale { display: flex; align-items: center; gap: 8px; }
    .rc-scale .btn { min-width: 36px; padding: 0; }`;
  document.head.append(css);

  Factory.register({
    id: 'recipes', name: 'Recipes', icon: '🍳', order: 64,
    render(el, { h, store, toast, emit }) {
      const recipes = store('recipes');
      let editing = null;
      const open = new Set();
      const servingsFor = new Map();
      const checked = new Map();

      const title = h('input', { id: 'rc-title', maxlength: 120, placeholder: 'e.g. Quarterly Lasagna' });
      const servings = h('input', { id: 'rc-servings', type: 'number', min: 1, max: 100, step: 1, inputmode: 'numeric', value: 4 });
      const minutes = h('input', { id: 'rc-minutes', type: 'number', min: 0, max: 10000, step: 1, inputmode: 'numeric', placeholder: 'e.g. 45' });
      const tags = h('input', { id: 'rc-tags', maxlength: 160, placeholder: 'e.g. dinner, vegetarian' });
      const ingredients = h('textarea', { id: 'rc-ing', maxlength: 5000, placeholder: 'One ingredient per line, e.g.\n200 g flour\n2 eggs' });
      const steps = h('textarea', { id: 'rc-steps', maxlength: 5000, placeholder: 'One step per line, e.g.\nWhisk everything together.\nBake for 20 minutes.' });
      const notes = h('textarea', { id: 'rc-notes', maxlength: 1000, placeholder: 'Optional notes', style: { minHeight: '60px' } });
      const formTitle = h('h3', {}, '🍳 New recipe');
      const saveBtn = h('button', { class: 'btn', type: 'button', onclick: save }, 'Save recipe');
      const cancelBtn = h('button', { class: 'btn line sm', type: 'button', style: { display: 'none' }, onclick: () => resetForm() }, 'Cancel edit');
      const formCard = h('div', { class: 'card' });

      function resetForm() {
        editing = null;
        title.value = ''; servings.value = 4; minutes.value = ''; tags.value = '';
        ingredients.value = ''; steps.value = ''; notes.value = '';
        formTitle.textContent = '🍳 New recipe';
        saveBtn.textContent = 'Save recipe';
        cancelBtn.style.display = 'none';
      }

      function save() {
        const t = clip(title.value, 120);
        if (!t) { toast('Give the recipe a name'); title.focus(); return; }
        const ing = lines(ingredients.value, 200, 100);
        const st = lines(steps.value, 1000, 100);
        if (!ing.length && !st.length) { toast('Add at least one ingredient or step'); ingredients.focus(); return; }
        const rec = {
          title: t,
          servings: int(servings.value, 1, 100, 4),
          minutes: minutes.value === '' ? null : int(minutes.value, 0, 10000, null),
          tags: String(tags.value || '').split(',').map((x) => clip(x, 30)).filter(Boolean).slice(0, 10),
          ingredients: ing, steps: st, notes: String(notes.value || '').trim().slice(0, 1000),
        };
        let saved;
        if (editing && recipes.get(editing)) {
          recipes.update(editing, rec); saved = recipes.get(editing);
          servingsFor.delete(editing); checked.delete(editing);
          toast('🍳 Recipe updated');
        } else {
          saved = recipes.add(rec);
          toast(`🍳 Recipe saved. ${pick(['The board nods slowly.', 'The board applauds, confused.', 'The board asks for a tasting.'])}`);
        }
        open.add(saved.id);
        emit('recipes:saved', saved);
        resetForm(); draw();
      }

      function edit(r) {
        editing = r.id;
        title.value = r.title || '';
        servings.value = int(r.servings, 1, 100, 4);
        minutes.value = Number.isFinite(Number(r.minutes)) && r.minutes !== null ? String(r.minutes) : '';
        tags.value = arr(r.tags).join(', ');
        ingredients.value = arr(r.ingredients).join('\n');
        steps.value = arr(r.steps).join('\n');
        notes.value = r.notes || '';
        formTitle.textContent = '✏️ Edit recipe';
        saveBtn.textContent = 'Update recipe';
        cancelBtn.style.display = '';
        formCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        title.focus({ preventScroll: true });
      }

      function text(r) {
        return [
          r.title || 'Recipe',
          `Serves ${int(r.servings, 1, 100, 4)}${r.minutes ? ` · ${r.minutes} min` : ''}`,
          '', 'Ingredients:', ...arr(r.ingredients).map((x) => `- ${x}`),
          '', 'Steps:', ...arr(r.steps).map((x, i) => `${i + 1}. ${x}`),
          ...(r.notes ? ['', `Notes: ${r.notes}`] : []),
        ].join('\n');
      }
      function copy(r) {
        try {
          navigator.clipboard.writeText(text(r)).then(() => toast('Recipe copied 📋'), () => toast('Could not copy. Select the text instead.'));
        } catch { toast('Could not copy. Select the text instead.'); }
      }

      const search = h('input', { type: 'search', placeholder: 'Search recipes, ingredients or tags…', 'aria-label': 'Search recipes' });
      search.addEventListener('input', () => draw());
      const countEl = h('div', { class: 'big' });
      const ingCountEl = h('div', { class: 'big' });
      const list = h('div', { class: 'list' });

      function detail(r) {
        const base = int(r.servings, 1, 100, 4);
        const n = servingsFor.get(r.id) || base;
        const f = n / base;
        const done = checked.get(r.id) || new Set();
        const setServ = (v) => { servingsFor.set(r.id, Math.min(100, Math.max(1, v))); draw(); };
        const ing = arr(r.ingredients);
        const st = arr(r.steps);
        return h('div', { style: { marginTop: '12px' } },
          h('div', { class: 'rc-scale' },
            h('span', { class: 'muted', style: { fontSize: '13px' } }, 'Servings'),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'Fewer servings', disabled: n <= 1, onclick: () => setServ(n - 1) }, '−'),
            h('b', { 'aria-live': 'polite', style: { minWidth: '24px', textAlign: 'center' } }, String(n)),
            h('button', { class: 'btn line sm', type: 'button', 'aria-label': 'More servings', disabled: n >= 100, onclick: () => setServ(n + 1) }, '+'),
            n !== base ? h('button', { class: 'btn line sm', type: 'button', style: { padding: '0 10px' }, onclick: () => setServ(base) }, 'Reset') : null),
          ing.length ? h('div', {},
            h('h3', { style: { marginTop: '12px' } }, `🧺 Ingredients (${done.size}/${ing.length})`),
            h('ul', { class: 'rc-ing' }, ...ing.map((x, i) => {
              const id = `rc-${r.id}-i${i}`;
              const box = h('input', { type: 'checkbox', id, checked: done.has(i) });
              box.addEventListener('change', () => {
                const s = checked.get(r.id) || new Set();
                if (box.checked) s.add(i); else s.delete(i);
                checked.set(r.id, s); draw();
              });
              return h('li', {}, h('label', { for: id }, box, h('span', { class: done.has(i) ? 'rc-done' : '' }, scale(x, f))));
            }))) : null,
          st.length ? h('div', {},
            h('h3', { style: { marginTop: '12px' } }, '👩‍🍳 Steps'),
            h('ol', { class: 'rc-steps' }, ...st.map((x) => h('li', {}, x)))) : null,
          r.notes ? h('p', { class: 'muted', style: { margin: '10px 0 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontStyle: 'italic' } }, `📝 ${r.notes}`) : null);
      }

      function draw() {
        const all = recipes.all();
        countEl.textContent = String(all.length);
        ingCountEl.textContent = String(all.reduce((s, r) => s + arr(r.ingredients).length, 0));
        const q = search.value.trim().toLowerCase();
        const rows = all
          .filter((r) => !q || [r.title, r.notes, ...arr(r.tags), ...arr(r.ingredients)].some((x) => String(x || '').toLowerCase().includes(q)))
          .sort((a, b) => (a.title || '').localeCompare(b.title || ''));
        if (!rows.length) {
          list.replaceChildren(h('p', { class: 'muted' }, all.length ? 'No recipes match your search.' : 'No recipes yet. Add one above, or add demo recipes.'));
          return;
        }
        list.replaceChildren(...rows.map((r) => {
          const isOpen = open.has(r.id);
          const tg = arr(r.tags);
          return h('div', { class: 'card' },
            h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('b', { style: { wordBreak: 'break-word', minWidth: '0', flex: '1', fontSize: '17px' } }, `🍽️ ${r.title || 'Untitled recipe'}`),
              r.demo ? h('span', { class: 'pill demo' }, 'Demo') : null),
            h('div', { class: 'row', style: { marginTop: '6px' } },
              h('span', { class: 'pill' }, `👥 ${int(r.servings, 1, 100, 4)}`),
              r.minutes ? h('span', { class: 'pill' }, `⏱️ ${r.minutes} min`) : null,
              h('span', { class: 'pill' }, `🧺 ${arr(r.ingredients).length}`),
              h('span', { class: 'pill' }, `👣 ${arr(r.steps).length}`),
              ...tg.map((t) => h('span', { class: 'pill', style: { color: '#FFB06D', borderColor: '#FFB06D' } }, `#${t}`))),
            isOpen ? detail(r) : null,
            h('div', { class: 'row', style: { marginTop: '10px' } },
              h('button', { class: 'btn line sm', type: 'button', 'aria-expanded': String(isOpen), onclick: () => { if (isOpen) open.delete(r.id); else open.add(r.id); draw(); } }, isOpen ? 'Hide' : 'View'),
              h('button', { class: 'btn line sm', type: 'button', onclick: () => edit(r) }, 'Edit'),
              h('button', { class: 'btn line sm', type: 'button', onclick: () => copy(r) }, 'Copy'),
              h('button', { class: 'btn line sm', type: 'button', 'aria-label': `Delete recipe ${r.title || ''}`, onclick: () => {
                if (!confirm('Delete this recipe?')) return;
                recipes.remove(r.id); open.delete(r.id); servingsFor.delete(r.id); checked.delete(r.id);
                if (editing === r.id) resetForm();
                emit('recipes:deleted', { id: r.id });
                toast('Recipe deleted. The board mourns briefly.'); draw();
              } }, 'Delete')));
        }));
      }

      const demoBtn = h('button', { class: 'btn line sm', type: 'button', onclick: () => {
        DEMO.forEach((d) => recipes.add({ ...d, tags: d.tags.slice(), ingredients: d.ingredients.slice(), steps: d.steps.slice(), demo: true }));
        toast('Demo recipes added. Bon appétit!'); draw();
      } }, 'Add demo recipes');

      formCard.append(
        formTitle,
        h('label', { for: 'rc-title' }, 'Recipe name'), title,
        h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' } },
          h('div', {}, h('label', { for: 'rc-servings' }, 'Servings'), servings),
          h('div', {}, h('label', { for: 'rc-minutes' }, 'Time (minutes)'), minutes),
          h('div', {}, h('label', { for: 'rc-tags' }, 'Tags (comma separated)'), tags)),
        h('label', { for: 'rc-ing' }, 'Ingredients (one per line)'), ingredients,
        h('label', { for: 'rc-steps' }, 'Steps (one per line)'), steps,
        h('label', { for: 'rc-notes' }, 'Notes'), notes,
        h('div', { class: 'row', style: { marginTop: '12px' } }, saveBtn, cancelBtn, demoBtn));

      el.append(
        h('p', { class: 'muted' }, 'Store your recipes with ingredients and steps. Saved only in this browser.'),
        h('div', { class: 'card', style: { marginBottom: '12px', borderStyle: 'dashed' } },
          h('div', { style: { fontStyle: 'italic', color: '#FFB06D' } }, pick(BOARD))),
        formCard,
        h('div', { class: 'grid', style: { marginTop: '16px' } },
          h('div', { class: 'card' }, h('h3', {}, '🍽️ Recipes'), countEl),
          h('div', { class: 'card' }, h('h3', {}, '🧺 Ingredients listed'), ingCountEl)),
        h('h2', { style: { fontSize: '17px', margin: '24px 0 8px' } }, 'Cookbook'),
        search,
        list,
      );
      draw();
    },
  });
})();
