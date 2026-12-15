/** Small DOM helpers shared by the views. Text is always set with textContent. */

function appendNodes(node, child) {
  if (child == null || child === false) return;
  if (Array.isArray(child)) {
    for (const item of child) appendNodes(node, item);
    return;
  }
  node.append(child);
}

export function h(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.id) node.id = props.id;
  if (props.type) {
    node.type = props.type;
    node.setAttribute("type", props.type);
  }
  if (props.value != null) node.value = props.value;
  if (props.disabled) node.disabled = true;
  if (props.hidden) node.hidden = true;
  if (props.attrs) {
    for (const [name, value] of Object.entries(props.attrs)) {
      if (value == null || value === false) continue;
      node.setAttribute(name, value === true ? "" : String(value));
    }
  }
  if (props.text != null) node.textContent = String(props.text);
  appendNodes(node, children);
  if (props.on) {
    for (const [type, fn] of Object.entries(props.on)) node.addEventListener(type, fn);
  }
  return node;
}

export function chip(described, text) {
  return h("span", { className: `badge tone-${described.tone}` }, [
    h("span", { className: "mark", attrs: { "aria-hidden": "true" }, text: described.mark }),
    h("span", { className: "badge-text", text }),
  ]);
}
