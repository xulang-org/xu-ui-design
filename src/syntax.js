// Single-pass VI v2.6.0 syntax highlighter. Preserves exact source characters so copy actions stay lossless.
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const span = (cls, text) => `<span class="xu-syn-${cls}">${esc(text)}</span>`;

const XU_PATTERN = /^([ \t]*)(#)([A-Za-z0-9_./-]+|"[^"]*")|(\/\/[^\n]*)|("(?:\\.|[^"\\])*"|`[^`]*`)|(@[A-Za-z0-9_./-]+|![A-Za-z_][A-Za-z0-9_-]*)|(>>>|<<|>>|:=)|(\$&|\$(?=[A-Za-z_])|\b(?:pub|fn|struct|enum|if|else|for|while|match|return|defer|xu|const|let|true|false|nil|module|version)\b)|(\b(?:int|i8|i16|i32|i64|uint|u8|u16|u32|u64|f32|f64|bool|str|string|byte|any|[A-Z][A-Za-z0-9_]*)\b)|(\b\d+(?:\.\d+)?(?:ms|s|px|dp)?\b)/gm;
const XUN_PATTERN = /^([ \t]*)(#)([A-Za-z0-9_./-]+|"[^"]*")|(\/\/[^\n]*|^[ \t]*#[ \t][^\n]*)|("(?:\\.|[^"\\])*"|`[^`]*`)|(@[A-Za-z0-9_./-]+|![A-Za-z_][A-Za-z0-9_-]*)|(>>>|<<|>>|:=)|(\$&|\$(?=[A-Za-z_])|\b(?:pub|fn|struct|enum|if|else|for|while|match|return|defer|xu|const|let|true|false|nil|module|version)\b)|(\b(?:int|i8|i16|i32|i64|uint|u8|u16|u32|u64|f32|f64|bool|str|string|byte|any|[A-Z][A-Za-z0-9_]*)\b)|(\b\d+(?:\.\d+)?(?:ms|s|px|dp)?\b)/gm;
const HTML_PATTERN = /(<!--[\s\S]*?-->)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(<\/?[A-Za-z][A-Za-z0-9-]*|\/?>)|(\b[A-Za-z_:][A-Za-z0-9_.:-]*(?=\s*=))/g;
const CSS_PATTERN = /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(--[A-Za-z0-9_-]+)|(@(?:media|keyframes|supports|layer)\b|:root\b)|(#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|ms|s|%|dvh|vw|vh|ch)?\b)/g;
const JS_PATTERN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`)|(\b(?:import|from|export|const|let|var|function|return|async|await|new|if|else|for|of|in|try|catch|throw|true|false|null)\b)|(\b\d+(?:\.\d+)?(?:ms|s|px)?\b)/g;
const SH_PATTERN = /((?:^|\s)#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b(?:npm|git|cd|node|docker|shasum|sha256sum|export|true|false)\b)|(\b\d+(?:\.\d+)?\b)/gm;
const JSON_PATTERN = /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?\b)/g;

function run(source, pattern, render) {
  pattern.lastIndex = 0;
  let out = '';
  let last = 0;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > last) out += esc(source.slice(last, match.index));
    out += render(match);
    last = match.index + match[0].length;
    if (match[0].length === 0) pattern.lastIndex++;
  }
  if (last < source.length) out += esc(source.slice(last));
  return out;
}

export function highlightCode(rawCode, lang = '') {
  const source = String(rawCode ?? '');
  const key = String(lang || '').trim().toLowerCase();
  if (key === 'xu' || key === 'xun') {
    const pattern = key === 'xun' ? XUN_PATTERN : XU_PATTERN;
    return run(source, pattern, (m) => {
      if (m[2]) return `${esc(m[1])}${span('hash', m[2])}${span('mod', m[3])}`;
      if (m[4]) return span('cmt', m[4]);
      if (m[5]) return span('str', m[5]);
      if (m[6]) return span('attr', m[6]);
      if (m[7]) return span('flow', m[7]);
      if (m[8]) return span('kw', m[8]);
      if (m[9]) return span('type', m[9]);
      return span('num', m[10]);
    });
  }
  if (key === 'html' || key === 'svg' || key === 'xml') {
    return run(source, HTML_PATTERN, (m) => {
      if (m[1]) return span('cmt', m[1]);
      if (m[2]) return span('str', m[2]);
      if (m[3]) return span('kw', m[3]);
      return span('type', m[4]);
    });
  }
  if (key === 'css') {
    return run(source, CSS_PATTERN, (m) => {
      if (m[1]) return span('cmt', m[1]);
      if (m[2]) return span('str', m[2]);
      if (m[3]) return span('type', m[3]);
      if (m[4]) return span('kw', m[4]);
      return span('num', m[5]);
    });
  }
  if (key === 'js' || key === 'javascript' || key === 'mjs' || key === 'ts') {
    return run(source, JS_PATTERN, (m) => {
      if (m[1]) return span('cmt', m[1]);
      if (m[2]) return span('str', m[2]);
      if (m[3]) return span('kw', m[3]);
      return span('num', m[4]);
    });
  }
  if (key === 'sh' || key === 'bash' || key === 'shell' || key === 'zsh') {
    return run(source, SH_PATTERN, (m) => {
      if (m[1]) {
        const leading = m[1].match(/^\s*/)[0];
        return `${esc(leading)}${span('cmt', m[1].slice(leading.length))}`;
      }
      if (m[2]) return span('str', m[2]);
      if (m[3]) return span('kw', m[3]);
      return span('num', m[4]);
    });
  }
  if (key === 'json') {
    return run(source, JSON_PATTERN, (m) => {
      if (m[1]) return span('type', m[1]);
      if (m[2]) return span('str', m[2]);
      if (m[3]) return span('kw', m[3]);
      return span('num', m[4]);
    });
  }
  return esc(source);
}
