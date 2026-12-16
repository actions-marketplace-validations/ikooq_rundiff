/**
 * A small reader for the YAML that GitHub workflow files are written in. It
 * turns text into plain objects, arrays, and strings, and never evaluates
 * anything: no tags, merge keys, or `${{ }}` expressions. Unquoted scalars are
 * resolved as YAML 1.2 does (`3.10` is the number 3.1, `on` stays text), and
 * an alias is the value of its anchor. What it does not understand it refuses
 * with a YamlError, so a caller can say nothing rather than guess.
 */
export class YamlError extends Error {}

const MAX_TEXT = 1024 * 1024;
const MAX_LINES = 50000;
const MAX_DEPTH = 64;

const fail = (message, line = null) => { throw new YamlError(line === null ? message : `Line ${line}: ${message}`); };
const MAX_ALIAS_NODES = 100000;

/** The value of an unquoted scalar under the YAML 1.2 core schema. */
export function resolvePlain(text) {
  if (/^(?:null|Null|NULL|~)$/.test(text)) return null;
  if (/^(?:true|True|TRUE)$/.test(text)) return true;
  if (/^(?:false|False|FALSE)$/.test(text)) return false;
  if (/^0o[0-7]+$/.test(text)) return Number.parseInt(text.slice(2), 8);
  if (/^0x[0-9a-fA-F]+$/.test(text)) return Number.parseInt(text.slice(2), 16);
  if (/^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)(?:[eE][-+]?[0-9]+)?$/.test(text)) {
    const number = Number(text);
    if (Number.isFinite(number)) return number;
  }
  return text;
}

/** How many values a parsed value holds, to bound what aliases can repeat. */
function nodeCount(value) {
  if (value === null || typeof value !== 'object') return 1;
  return 1 + Object.values(value).reduce((sum, item) => sum + nodeCount(item), 0);
}

const isItem = text => text === '-' || text.startsWith('- ') || text.startsWith('-\t');

/** Where a comment starts in a plain line: `#` at the start or after a space. */
function commentAt(text) {
  if (text.startsWith('#')) return 0;
  const match = /[ \t]#/.exec(text);
  return match ? match.index : -1;
}

/** The end of a quoted scalar that starts at `start`, or -1 if it does not end here. */
function quoteEnd(text, start) {
  const quote = text[start];
  for (let index = start + 1; index < text.length; index++) {
    if (quote === '"' && text[index] === '\\') { index++; continue; }
    if (text[index] === quote) {
      if (quote === "'" && text[index + 1] === "'") { index++; continue; }
      return index;
    }
  }
  return -1;
}

const ESCAPES = { 0: '\0', a: '\x07', b: '\b', t: '\t', '\t': '\t', n: '\n', v: '\v', f: '\f', r: '\r', e: '\x1b', ' ': ' ', '"': '"', '/': '/', '\\': '\\', N: '\x85', _: '\xa0', L: ' ', P: ' ' };

/** The value of a quoted scalar whose line breaks were already folded. */
function unquote(body, quote, line) {
  if (quote === "'") return body.replaceAll("''", "'");
  return body.replace(/\\(x[0-9A-Fa-f]{2}|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8}|.)/gs, (all, code) => {
    if (code.length > 1) return String.fromCodePoint(Number.parseInt(code.slice(1), 16));
    if (Object.hasOwn(ESCAPES, code)) return ESCAPES[code];
    return fail(`unknown escape \\${code}`, line);
  });
}

/** A mapping key at the start of a line, with the text after its colon. */
function keyOf(text, line) {
  const first = text[0];
  if (first === '"' || first === "'") {
    const end = quoteEnd(text, 0);
    if (end < 0) return null;
    const after = text.slice(end + 1);
    const colon = /^[ \t]*:(?=[ \t]|$)/.exec(after);
    if (!colon) return null;
    return { key: unquote(text.slice(1, end), first, line), rest: after.slice(colon[0].length).trim() };
  }
  if (isItem(text) || '[{|>&*!#%@`?'.includes(first)) return null;
  const colon = /:(?=[ \t]|$)/.exec(text);
  if (!colon) return null;
  const comment = commentAt(text);
  if (comment >= 0 && comment < colon.index) return null;
  const key = text.slice(0, colon.index).trimEnd();
  return key ? { key, rest: text.slice(colon.index + 1).trim() } : null;
}

/** Read a flow collection or scalar, such as `[a, 'b', {c: d}]`, from one string. */
function readFlow(source, line) {
  let at = 0;
  const space = () => { while (at < source.length && /[ \t]/.test(source[at])) at++; };
  const value = (depth, isKey = false) => {
    if (depth > MAX_DEPTH) fail('nesting is too deep', line);
    space();
    const char = source[at];
    if (char === '[') {
      at++;
      const out = [];
      for (;;) {
        space();
        if (source[at] === ']') { at++; return out; }
        out.push(value(depth + 1));
        space();
        if (source[at] === ',') { at++; continue; }
        if (source[at] === ']') { at++; return out; }
        return fail('a flow sequence is not closed', line);
      }
    }
    if (char === '{') {
      at++;
      const out = Object.create(null);
      for (;;) {
        space();
        if (source[at] === '}') { at++; return out; }
        const key = value(depth + 1, true);
        if (typeof key !== 'string') fail('a flow mapping key must be text', line);
        if (Object.hasOwn(out, key)) fail(`duplicate key "${key}"`, line);
        space();
        if (source[at] === ':') {
          at++;
          space();
          out[key] = source[at] === ',' || source[at] === '}' ? null : value(depth + 1);
        } else out[key] = null;
        space();
        if (source[at] === ',') { at++; continue; }
        if (source[at] === '}') { at++; return out; }
        return fail('a flow mapping is not closed', line);
      }
    }
    if (char === '"' || char === "'") {
      const end = quoteEnd(source, at);
      if (end < 0) fail('a quoted value is not closed', line);
      const text = unquote(source.slice(at + 1, end), char, line);
      at = end + 1;
      return text;
    }
    if (char === undefined || '&*!|>%@`'.includes(char)) return fail('this flow value is not supported', line);
    const start = at;
    while (at < source.length && !',[]{}'.includes(source[at]) &&
      !(source[at] === ':' && /^[ \t,\]}]?$|^[ \t,\]}]/.test(source.slice(at + 1, at + 2))) &&
      !(source[at] === '#' && /[ \t]/.test(source[at - 1] ?? ''))) at++;
    const text = source.slice(start, at).trim();
    if (!text) fail('an empty flow value', line);
    if ('[{'.includes(source[at] ?? '')) fail('a flow indicator inside a plain value', line);
    return isKey ? text : resolvePlain(text);
  };
  const result = value(0);
  space();
  if (at < source.length && source[at] !== '#') fail('text after a flow value', line);
  return result;
}

/** A line of a flow collection without its comment; quotes are respected. */
function flowLine(text) {
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"' || char === "'") {
      const end = quoteEnd(text, index);
      if (end < 0) return text;
      index = end;
    } else if (char === '#' && (index === 0 || /[ \t]/.test(text[index - 1]))) return text.slice(0, index).trimEnd();
  }
  return text;
}

/** Whether the brackets outside quotes are balanced. */
function flowClosed(text) {
  let depth = 0;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"' || char === "'") {
      const end = quoteEnd(text, index);
      if (end < 0) return false;
      index = end;
    } else if (char === '[' || char === '{') depth++;
    else if (char === ']' || char === '}') depth--;
  }
  return depth <= 0;
}

class Reader {
  constructor(lines) {
    this.lines = lines;
    this.at = 0;
    this.anchors = new Map();
    this.aliasNodes = 0;
  }

  /** The next line that holds structure: blank and comment lines are skipped. */
  peek() {
    while (this.at < this.lines.length) {
      const line = this.lines[this.at];
      if (line.blank || line.comment) { this.at++; continue; }
      if (line.tab) fail('a tab in the indentation', line.number);
      return line.marker ? null : line;
    }
    return null;
  }

  block(minIndent, depth) {
    if (depth > MAX_DEPTH) fail('nesting is too deep');
    const line = this.peek();
    if (!line || line.indent < minIndent) return null;
    if (isItem(line.text)) return this.sequence(line.indent, depth);
    if (keyOf(line.text, line.number)) return this.mapping(line.indent, depth);
    if (line.text.startsWith('? ') || line.text === '?') fail('complex keys are not supported', line.number);
    this.at++;
    return this.inline(line.text, minIndent - 1, line, depth);
  }

  mapping(indent, depth) {
    const out = Object.create(null);
    for (;;) {
      const line = this.peek();
      if (!line || line.indent < indent) return out;
      if (line.indent > indent) fail('unexpected indentation', line.number);
      if (isItem(line.text)) fail('a list item where a key was expected', line.number);
      const entry = keyOf(line.text, line.number);
      if (!entry) fail('a key was expected', line.number);
      if (entry.key === '<<') fail('merge keys are not supported', line.number);
      if (Object.hasOwn(out, entry.key)) fail(`duplicate key "${entry.key}"`, line.number);
      this.at++;
      out[entry.key] = this.afterKey(entry.rest, indent, line, depth + 1);
    }
  }

  afterKey(rest, indent, line, depth) {
    if (rest === '' || rest.startsWith('#')) {
      const next = this.peek();
      if (!next) return null;
      if (next.indent > indent) return this.block(indent + 1, depth);
      if (next.indent === indent && isItem(next.text)) return this.sequence(indent, depth);
      return null;
    }
    return this.inline(rest, indent, line, depth);
  }

  sequence(indent, depth) {
    const out = [];
    for (;;) {
      const line = this.peek();
      if (!line || line.indent < indent || (line.indent === indent && !isItem(line.text))) return out;
      if (line.indent > indent) fail('unexpected indentation', line.number);
      const rest = line.text.slice(1).replace(/^[ \t]+/, '');
      if (rest === '' || rest.startsWith('#')) {
        this.at++;
        const next = this.peek();
        out.push(next && next.indent > indent ? this.block(indent + 1, depth + 1) : null);
      } else if (isItem(rest) || keyOf(rest, line.number)) {
        // A compact item such as `- name: x`: read the rest of the line as a node at its own column.
        const column = line.indent + line.text.length - rest.length;
        this.lines[this.at] = { ...line, indent: column, text: rest };
        out.push(this.block(column, depth + 1));
      } else {
        this.at++;
        out.push(this.inline(rest, indent, line, depth + 1));
      }
    }
  }

  /** A value that starts on a line already read, after `key:` or `- `. */
  inline(text, parentIndent, line, depth) {
    if (depth > MAX_DEPTH) fail('nesting is too deep', line.number);
    const first = text[0];
    if (first === '!') fail('tags are not supported', line.number);
    if (first === '*') {
      const alias = /^\*([^\s,[\]{}]+)[ \t]*(?:#.*)?$/.exec(text);
      if (!alias || !this.anchors.has(alias[1])) fail('an alias without its anchor', line.number);
      const { value, nodes } = this.anchors.get(alias[1]);
      this.aliasNodes += nodes;
      if (this.aliasNodes > MAX_ALIAS_NODES) fail('aliases repeat too many values', line.number);
      return structuredClone(value);
    }
    if (first === '&') {
      const anchor = /^&([^\s,[\]{}]+)(?:[ \t]+|$)/.exec(text);
      if (!anchor) fail('an anchor without a name', line.number);
      const rest = text.slice(anchor[0].length);
      if (keyOf(rest, line.number)) fail('an anchor before a key is not supported', line.number);
      const value = rest === '' || rest.startsWith('#')
        ? this.afterKey('', parentIndent, line, depth + 1)
        : this.inline(rest, parentIndent, line, depth + 1);
      this.anchors.set(anchor[1], { value, nodes: nodeCount(value) });
      return value;
    }
    if (first === '|' || first === '>') return this.blockScalar(text, parentIndent, line);
    if (first === '[' || first === '{') return readFlow(this.joinFlow(text, parentIndent), line.number);
    if (first === '"' || first === "'") return this.quoted(text, parentIndent, line);
    return this.plain(text, parentIndent);
  }

  joinFlow(text, parentIndent) {
    let source = flowLine(text);
    while (!flowClosed(source)) {
      const line = this.lines[this.at];
      if (!line || (!line.blank && line.indent <= parentIndent && !/^[\]}]/.test(line.text))) fail('a flow collection is not closed');
      this.at++;
      if (!line.blank && !line.comment) source += ` ${flowLine(line.text)}`;
    }
    return source;
  }

  quoted(text, parentIndent, line) {
    let source = text;
    let end = quoteEnd(source, 0);
    while (end < 0) {
      const next = this.lines[this.at];
      if (!next) fail('a quoted value is not closed', line.number);
      this.at++;
      source += next.blank ? '\n' : (source.endsWith('\n') ? '' : ' ') + next.raw.trim();
      end = quoteEnd(source, 0);
    }
    const after = source.slice(end + 1).trim();
    if (after && !after.startsWith('#')) fail('text after a quoted value', line.number);
    return unquote(source.slice(1, end), source[0], line.number);
  }

  plain(text, parentIndent) {
    const comment = commentAt(text);
    let value = (comment >= 0 ? text.slice(0, comment) : text).trim();
    if (comment >= 0) return resolvePlain(value);
    // Continuation lines are more indented than the key and fold into one line.
    let breaks = 0;
    for (let index = this.at; index < this.lines.length; index++) {
      const line = this.lines[index];
      if (line.blank) { breaks++; continue; }
      if (line.comment || line.tab || line.indent <= parentIndent || keyOf(line.text, line.number) || isItem(line.text)) break;
      const cut = commentAt(line.text);
      value += breaks ? '\n'.repeat(breaks) : ' ';
      value += (cut >= 0 ? line.text.slice(0, cut) : line.text).trim();
      breaks = 0;
      this.at = index + 1;
      if (cut >= 0) break;
    }
    return resolvePlain(value);
  }

  blockScalar(header, parentIndent, line) {
    const indicators = /^([|>])([+-]?)([1-9]?)([+-]?)(?:[ \t]+#.*)?[ \t]*$/.exec(header);
    if (!indicators || (indicators[2] && indicators[4])) fail('an unsupported block scalar header', line.number);
    const [, style, chompA, width, chompB] = indicators;
    const chomp = chompA || chompB;
    const body = [];
    let contentIndent = width ? parentIndent + 1 + Number(width) - 1 : null;
    while (this.at < this.lines.length) {
      const next = this.lines[this.at];
      if (!next.blank && next.rawIndent <= parentIndent) break;
      if (!next.blank) {
        contentIndent ??= next.rawIndent;
        if (next.rawIndent < contentIndent) fail('a block scalar line is less indented than the first', next.number);
      }
      body.push(next);
      this.at++;
    }
    // Trailing blank lines belong to the scalar only for chomping; the rest of the file starts after them.
    const lines = body.map(next => (next.blank ? '' : next.raw.slice(contentIndent ?? 0)));
    let end = lines.length;
    while (end > 0 && lines[end - 1] === '') end--;
    const kept = lines.slice(0, end);
    let text;
    if (style === '|') text = kept.join('\n');
    else {
      // Folded: a single line break becomes a space; blank lines become the breaks.
      const indented = line => /^[ \t]/.test(line);
      text = kept[0] ?? '';
      let previous = text;
      let blanks = 0;
      for (const current of kept.slice(1)) {
        if (current === '') { blanks++; continue; }
        if (blanks) text += '\n'.repeat(blanks + (indented(previous) || indented(current) ? 1 : 0));
        else text += indented(previous) || indented(current) ? '\n' : ' ';
        text += current;
        previous = current;
        blanks = 0;
      }
    }
    if (chomp === '-' || end === 0) return chomp === '+' ? '\n'.repeat(lines.length - end) : text;
    return chomp === '+' ? `${text}\n${'\n'.repeat(lines.length - end)}` : `${text}\n`;
  }
}

/** Read a workflow file. Throws YamlError for anything it does not support. */
export function readYaml(text) {
  if (typeof text !== 'string') fail('the file is not text');
  if (text.length > MAX_TEXT) fail('the file is larger than 1 MiB');
  const raw = text.replace(/^﻿/, '').split(/\r\n|\n|\r/);
  if (raw.length > MAX_LINES) fail('the file has too many lines');
  const lines = raw.map((value, index) => {
    const rawIndent = /^ */.exec(value)[0].length;
    const rest = value.slice(rawIndent);
    const blank = /^[ \t]*$/.test(value);
    const text = rest.trimEnd();
    return {
      number: index + 1, raw: value, rawIndent, indent: rawIndent, text, blank,
      comment: !blank && /^[ \t]*#/.test(value), tab: !blank && rest.startsWith('\t'),
      // A document marker at the start of a line ends whatever node is open.
      marker: rawIndent === 0 && (text === '---' || text.startsWith('--- ') || text === '...' || text.startsWith('... ')),
    };
  });
  const reader = new Reader(lines);
  const next = () => {
    while (reader.at < lines.length && (lines[reader.at].blank || lines[reader.at].comment)) reader.at++;
    return lines[reader.at] ?? null;
  };
  const first = next();
  if (first?.text.startsWith('%')) fail('directives are not supported', first.number);
  if (first?.marker && first.text.startsWith('---')) {
    if (first.text !== '---') fail('content after the document marker', first.number);
    reader.at++;
  }
  const value = reader.block(0, 0);
  const after = next();
  if (after && !(after.marker && after.text === '...' && !lines.slice(reader.at + 1).some(line => !line.blank && !line.comment))) {
    fail('unexpected content, such as a second document', after.number);
  }
  return value;
}
