# SaaS Factory — seed genome

An application that evolves into an application builder. The crowd adds business features, workflows, integrations,
dashboards and automations as **modules**. Over time the useful modules become reusable building blocks.

## Architecture
- Static app, data in the visitor's browser (localStorage). No server or real integrations yet; simulate them clearly
  (e.g. "demo data") when an idea needs one.
- `public/factory.js` — the core: module registry, router, storage and small UI helpers. Change it only when needed.
  - `Factory.register({ id, name, icon, order, render(el, ctx) })` adds a module to the sidebar.
  - `ctx.store(name)` returns a collection: `all()`, `get(id)`, `add(obj)`, `update(id, patch)`, `remove(id)`, `on(fn)`.
    Data is stored under localStorage key `saasfactory.<collection>`. Collections are shared between modules
    (e.g. an Invoices module can read `ctx.store('clients')`).
  - `ctx.h(tag, attrs, ...children)` builds DOM safely; `ctx.toast(text)`; `ctx.go(moduleId)`.
  - `Factory.on(event, fn)` / `Factory.emit(event, data)` — a tiny event bus for automations between modules.
- `public/modules/<id>.js` — **one file per module**. Add the `<script>` tag in `index.html` after `factory.js`.
- `public/style.css` — shared look (cards, tables, forms, buttons); reuse its classes in modules.
- `public/franken.css` — the Franken footer (keep it).

## House rules
- Prefer a new module over growing an existing one. Keep modules independent; talk through stores and events.
- Never use innerHTML with user data: use `ctx.h()` or textContent.
- Every module must work on a phone.
- Keep the Franken footer.
