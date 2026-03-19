# FluxChat Design System

A portable dark-glass UI kit for LLM / dashboard applications.

---

## File map

```
tokens.css      ← THE reusable file. Copy this to any project.
components.css  ← Reusable components. Requires tokens.css.
layout.css      ← App-specific shell. Copy only if building a sidebar layout.
index.html      ← App entry point.
app.js          ← App logic.
```

---

## Using the design system in a new project

### Minimum setup (just the look)
```html
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="components.css">
```
That's it. You get buttons, inputs, cards, badges, toasts, modals,
table styling, and all the CSS variables — ready to use.

### To rebrand the accent color
Open `tokens.css` and change the six lines under `BRAND COLOR`:
```css
--accent:        #f07228;   ← your primary color
--accent-hover:  #f58b45;   ← lighter version for hover
--accent-glass:  rgba(240,114,40, 0.14);
--accent-glow:   rgba(240,114,40, 0.28);
--accent-ring:   rgba(240,114,40, 0.30);
--accent-border: rgba(240,114,40, 0.32);
```
Every button, badge, glow, focus ring, and active state updates automatically.

### To change the font
Replace the `@import` line in `tokens.css`:
```css
@import url('https://fonts.googleapis.com/css2?family=YOUR+FONT');
```
Then update:
```css
--font:      'Your Font', sans-serif;
--font-mono: 'Your Mono Font', monospace;
```

---

## Component quick-reference

### Button
```html
<button class="btn btn-primary">Save</button>
<button class="btn btn-ghost">Cancel</button>
<button class="btn btn-icon">↑</button>
<button class="btn btn-ghost btn-sm">Export</button>
```

### Card row (settings layout)
```html
<div class="card">
  <div class="card-title">Section</div>
  <div class="card-row">
    <div>
      <p class="row-label">Label</p>
      <p class="row-desc">Description</p>
    </div>
    <input class="input" type="text">
  </div>
</div>
```

### Toggle switch
```html
<label class="toggle">
  <input type="checkbox" checked>
  <span class="toggle-track"><span class="toggle-thumb"></span></span>
</label>
```

### Badge
```html
<span class="badge badge-active">active</span>
<span class="badge badge-inactive">inactive</span>
<span class="badge badge-error">error</span>
<span class="badge badge-accent">label</span>
```

### Toast (via JS)
```js
toast('Message saved', 'success', '✓');
toast('Connection failed', 'error', '✕');
toast('Loading…', 'info', '◷');
```

### Modal (via JS)
```js
openModal({
  title:   'Confirm action',
  sub:     'This cannot be undone.',
  fields:  [{ label: 'Name', type: 'input', value: '' }],
  onSave: (values) => console.log(values[0]),
});
```

---

## Connecting a real LLM backend

In `app.js`, find `callAPI()` (Section 9).

1. Delete the `MOCK` block at the bottom.
2. Uncomment the `fetch()` block above it.
3. Your server must accept:

```
POST /v1/chat/completions
Content-Type: application/json
Authorization: Bearer <key>

{
  "model": "gpt-4o",
  "temperature": 0.7,
  "max_tokens": 2048,
  "messages": [
    { "role": "system",    "content": "…" },
    { "role": "user",      "content": "…" },
    { "role": "assistant", "content": "…" }
  ]
}
```

Response must return `choices[0].message.content` (OpenAI format).

---

## Connecting a real database

In `app.js`, replace `MOCK_DB` (bottom of Section 1) with a
`fetch()` call that returns the same shape:

```js
const MOCK_DB = {
  tableName: {
    cols: ['ID', 'Name', 'Status', 'Actions'],
    rows: [
      ['001', 'Example', 'active'],
    ],
  },
};
```

The `'Actions'` column is special — it renders edit/delete buttons
instead of text. Keep it as the last column.
