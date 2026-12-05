// Spreadsheet: a small grid of cells with a sum per row and per column, plus a grand total.
// No formulas beyond sums. Text is allowed in cells; only numbers are added up.
// The sheet is saved locally under a meta key: { rows, cols, cells: [[string]] }.
(() => {
  const KEY = 'saasfactory-meta.spreadsheet'; // not "saasfactory." so the dashboard doesn't count it as a collection
  const MAX_ROWS = 100, MAX_COLS = 26, MAX_LEN = 200;
  const DEF_ROWS = 8, DEF_COLS = 5;
  const colName = (c) => String.fromCharCode(65 + c);

  const blank = (r, c) => Array.from({ length: r }, () => Array(c).fill(''));
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.cells)) {
        const rows = Math.min(MAX_ROWS, Math.max(1, Math.round(Number(s.rows)) || DEF_ROWS));
        const cols = Math.min(MAX_COLS, Math.max(1, Math.round(Number(s.cols)) || DEF_COLS));
        const cells = blank(rows, cols);
        for (let r = 0; r < rows; r++) {
          const row = Array.isArray(s.cells[r]) ? s.cells[r] : [];
          for (let c = 0; c < cols; c++) cells[r][c] = row[c] == null ? '' : String(row[c]).slice(0, MAX_LEN);
        }
        return { rows, cols, cells };
      }
    } catch { /* corrupt */ }
    return { rows: DEF_ROWS, cols: DEF_COLS, cells: blank(DEF_ROWS, DEF_COLS) };
  }
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } };

  // A cell counts as a number if, ignoring spaces, thousands commas and a leading currency sign, it parses fully.
  function num(v) {
    const t = String(v || '').trim().replace(/[\s,]/g, '').replace(/^([-+]?)[$€£¥]/, '$1').replace(/\u2212/g, '-');
    if (!t || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  const fmt = (n) => (Math.round(n * 1e9) / 1e9).toLocaleString(undefined, { maximumFractionDigits: 6 });

  const css = document.createElement('style');
  css.textContent = `
    .ss-table { border-collapse: separate; border-spacing: 0; width: auto; min-width: 100%; }
    .ss-table th, .ss-table td { padding: 2px; border-bottom: 0; text-align: center; }
    .ss-table thead th { color: #9a9cab; font-size: 12px; font-weight: 700; padding: 4px; }
    .ss-table tbody th { color: #9a9cab; font-size: 12px; font-weight: 700; padding: 0 6px; min-width: 28px; }
    .ss-table input { min-width: 84px; width: 100%; padding: 6px 8px; border-radius: 6px; font-size: 14px; }
    .ss-table input.ss-num { text-align: right; font-variant-numeric: tabular-nums; }
    .ss-table input:focus { outline: 2px solid #FFB06D; outline-offset: -1px; }
    .ss-sum { background: #101118; font-weight: 800; font-variant-numeric: tabular-nums; text-align: right !important; padding: 6px 8px !important; border-radius: 6px; white-space: nowrap; min-width: 70px; }
    .ss-grand { color: #FFB06D; }`;
  document.head.append(css);

  Factory.register({
    id: 'spreadsheet', name: 'Spreadsheet', icon: '🧮', order: 27,
    render(el, { h, toast }) {
      let s = load();
      const table = h('table', { class: 'ss-table' });
      const info = h('span', { class: 'muted', style: { fontSize: '13px' } });
      let rowSums = [], colSums = [], grand = null, inputs = [];

      function update() {
        const rs = Array(s.rows).fill(0), cs = Array(s.cols).fill(0);
        let total = 0, filled = 0;
        for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
          const n = num(s.cells[r][c]);
          if (inputs[r] && inputs[r][c]) inputs[r][c].classList.toggle('ss-num', n !== null);
          if (n === null) continue;
          rs[r] += n; cs[c] += n; total += n; filled++;
        }
        rs.forEach((v, r) => { if (rowSums[r]) rowSums[r].textContent = fmt(v); });
        cs.forEach((v, c) => { if (colSums[c]) colSums[c].textContent = fmt(v); });
        if (grand) grand.textContent = fmt(total);
        info.textContent = `${s.rows} × ${s.cols} cells · ${filled} number${filled === 1 ? '' : 's'}`;
      }

      function draw() {
        inputs = []; rowSums = []; colSums = [];
        const head = h('tr', {}, h('th', {}, h('span', { class: 'sr-only' }, 'Row')),
          ...Array.from({ length: s.cols }, (_, c) => h('th', { scope: 'col' }, colName(c))),
          h('th', { scope: 'col' }, 'Σ Row'));
        const body = Array.from({ length: s.rows }, (_, r) => {
          inputs[r] = [];
          const sum = h('td', { class: 'ss-sum', 'aria-label': `Sum of row ${r + 1}` });
          rowSums[r] = sum;
          return h('tr', {}, h('th', { scope: 'row' }, String(r + 1)),
            ...Array.from({ length: s.cols }, (_, c) => {
              const inp = h('input', { type: 'text', value: s.cells[r][c], maxlength: MAX_LEN, 'aria-label': `Cell ${colName(c)}${r + 1}`, autocomplete: 'off' });
              inp.addEventListener('input', () => { s.cells[r][c] = inp.value.slice(0, MAX_LEN); save(s); update(); });
              inp.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); const next = inputs[e.shiftKey ? r - 1 : r + 1]; if (next && next[c]) next[c].focus(); }
              });
              inputs[r][c] = inp;
              return h('td', {}, inp);
            }),
            sum);
        });
        colSums = Array.from({ length: s.cols }, (_, c) => h('td', { class: 'ss-sum', 'aria-label': `Sum of column ${colName(c)}` }));
        grand = h('td', { class: 'ss-sum ss-grand', 'aria-label': 'Grand total' });
        const foot = h('tr', {}, h('th', { scope: 'row' }, 'Σ'), ...colSums, grand);
        table.replaceChildren(h('thead', {}, head), h('tbody', {}, ...body), h('tfoot', {}, foot));
        update();
      }

      const hasData = (cells) => cells.some((v) => String(v || '').trim());
      const addRow = () => {
        if (s.rows >= MAX_ROWS) { toast(`Max ${MAX_ROWS} rows`); return; }
        s.cells.push(Array(s.cols).fill('')); s.rows++; save(s); draw();
      };
      const delRow = () => {
        if (s.rows <= 1) { toast('Keep at least one row'); return; }
        if (hasData(s.cells[s.rows - 1]) && !confirm(`Row ${s.rows} has data. Remove it?`)) return;
        s.cells.pop(); s.rows--; save(s); draw();
      };
      const addCol = () => {
        if (s.cols >= MAX_COLS) { toast(`Max ${MAX_COLS} columns (A–Z)`); return; }
        s.cells.forEach((row) => row.push('')); s.cols++; save(s); draw();
      };
      const delCol = () => {
        if (s.cols <= 1) { toast('Keep at least one column'); return; }
        if (hasData(s.cells.map((row) => row[s.cols - 1])) && !confirm(`Column ${colName(s.cols - 1)} has data. Remove it?`)) return;
        s.cells.forEach((row) => row.pop()); s.cols--; save(s); draw();
      };
      const clear = () => {
        if (!hasData(s.cells.flat())) { toast('Already empty'); return; }
        if (!confirm('Clear every cell?')) return;
        s.cells = blank(s.rows, s.cols); save(s); draw(); toast('Sheet cleared');
      };

      el.append(
        h('p', { class: 'muted' }, 'A small spreadsheet. Type numbers (or notes) in the cells: every row and column is summed automatically. Only sums, no formulas. Saved in this browser.'),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '10px' } },
            info,
            h('div', { class: 'row' },
              h('button', { class: 'btn line sm', type: 'button', onclick: addRow }, '+ Row'),
              h('button', { class: 'btn line sm', type: 'button', onclick: delRow }, '− Row'),
              h('button', { class: 'btn line sm', type: 'button', onclick: addCol }, '+ Column'),
              h('button', { class: 'btn line sm', type: 'button', onclick: delCol }, '− Column'),
              h('button', { class: 'btn line sm', type: 'button', onclick: clear }, 'Clear'))),
          h('div', { class: 'table-wrap' }, table),
          h('p', { class: 'muted', style: { fontSize: '12px', margin: '10px 0 0' } }, 'Tip: Enter moves down, Shift+Enter moves up. Commas and a leading $ € £ ¥ are fine; other text is ignored in sums.')),
      );
      draw();
    },
  });
})();
