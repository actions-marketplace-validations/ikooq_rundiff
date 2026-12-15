// A small DOM for view tests: enough to build nodes with ./src/ui/dom.js, find them by
// tag and class, bubble events, and track focus. Not a test file itself.

let focused = null;

/** The node that last received focus(). */
export const focusedNode = () => focused;

export function element(tag) {
  const attributes = new Map();
  const classes = new Set();
  const listeners = new Map();
  const node = {
    nodeType: 1, tagName: tag.toUpperCase(), id: '', type: '', value: '', textContent: '',
    disabled: false, hidden: false, children: [], parentNode: null, style: {},
    classList: {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => { const on = force ?? !classes.has(name); if (on) classes.add(name); else classes.delete(name); return on; },
    },
    set className(value) { classes.clear(); value.split(/\s+/).filter(Boolean).forEach((name) => classes.add(name)); },
    get className() { return [...classes].join(' '); },
    setAttribute: (name, value) => attributes.set(name, String(value)),
    getAttribute: (name) => attributes.get(name) ?? null,
    hasAttribute: (name) => attributes.has(name),
    removeAttribute: (name) => attributes.delete(name),
    append: (...items) => items.forEach((item) => { if (item && typeof item === 'object') { item.parentNode = node; node.children.push(item); } }),
    replaceChildren: (...items) => { node.children = []; node.append(...items); },
    addEventListener: (name, callback) => {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(callback);
    },
    dispatchEvent: (event) => {
      for (let at = node; at; at = at.parentNode) (at.listeners?.get(event.type) ?? []).forEach((callback) => callback(event));
    },
    listeners,
    click: () => node.dispatchEvent({ type: 'click', target: node, preventDefault() {} }),
    matches: (selector) => matches(node, selector),
    closest: (selector) => { for (let at = node; at; at = at.parentNode) if (at.matches?.(selector)) return at; return null; },
    contains: (other) => { for (let at = other; at; at = at.parentNode) if (at === node) return true; return false; },
    querySelectorAll: (selector) => all(node, (item) => item !== node && matches(item, selector)),
    querySelector: (selector) => node.querySelectorAll(selector)[0] ?? null,
    focus: () => { focused = node; },
  };
  return node;
}

/** `tag`, `.class`, or `tag.class.other`; nothing more is needed by the views. */
function matches(node, selector) {
  const simple = /^([a-z0-9]+)?((?:\.[\w-]+)*)$/i.exec(selector.trim());
  if (!simple || (!simple[1] && !simple[2])) return false;
  if (simple[1] && node.tagName !== simple[1].toUpperCase()) return false;
  return simple[2].split('.').filter(Boolean).every((name) => node.classList.contains(name));
}

function all(root, predicate, output = []) {
  for (const child of root.children ?? []) {
    if (predicate(child)) output.push(child);
    all(child, predicate, output);
  }
  return output;
}

/** Runs `run` with this DOM as `globalThis.document`, then restores the previous one. */
export function withDocument(run) {
  const oldDocument = globalThis.document;
  focused = null;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ nodeType: 3, textContent: text }), get activeElement() { return focused; } };
  try { return run(); } finally { globalThis.document = oldDocument; }
}
