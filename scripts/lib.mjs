import { readFile } from 'node:fs/promises';
import { highlightCode } from '../src/syntax.js';

export const root = new URL('../', import.meta.url);
export const read = (path) => readFile(new URL(path, root), 'utf8');
export const json = async (path) => JSON.parse(await read(path));
export const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const svg = (icon, named = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ${named ? 'role="img"' : 'aria-hidden="true" focusable="false"'}>${named ? `<title>${escape(icon.label)} / ${escape(icon.labelEn)}</title>` : ''}${icon.body}</svg>`;
export const contrast = (a, b) => {
  const luminance = (hex) => {
    const channels = hex.slice(1).match(/../g).map((v) => parseInt(v, 16) / 255).map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  };
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
};

// This intentionally small renderer accepts the authored subset only: headings,
// paragraphs, unordered lists (with 2-space nesting), pipe tables, fenced code,
// inline code, emphasis and links. Raw HTML is escaped. Links are restricted to
// HTTPS and local standard files.
export function markdown(source, locale = 'zh-CN') {
  const inline = (line) => {
    const protectedText = [];
    const protect = (html) => `\u0000${protectedText.push(html) - 1}\u0000`;
    const encoded = line
      .replace(/`([^`]+)`/g, (_, code) => protect(`<code>${escape(code)}</code>`))
      .replace(/\[([^\]]+)\]\(([^\s)]+)\)/g, (_, label, url) => {
        const local = url.match(/^([a-z0-9-]+)(?:\.zh-CN)?\.md$/);
        if (!local && !/^https:\/\//.test(url)) throw new Error(`Unsupported Markdown link: ${url}`);
        return protect(`<a href="${escape(local ? `#/standards/${local[1]}` : url)}">${escape(label)}</a>`);
      })
      .replace(/\*\*([^*\n]+)\*\*/g, (_, text) => protect(`<strong>${escape(text)}</strong>`))
      .replace(/(^|[\s（(「【])\*([^*\s][^*\n]*?[^*\s]|[^*\s])\*(?=$|[\s，。、；：）)」】.,!?])/g, (_, pre, text) => `${pre}${protect(`<em>${escape(text)}</em>`)}`);
    let output = escape(encoded);
    while (/\u0000\d+\u0000/.test(output)) {
      output = output.replace(/\u0000(\d+)\u0000/g, (_, n) => protectedText[Number(n)]);
    }
    return output;
  };
  const lines = source.replace(/\r/g, '').split('\n');
  const result = [];
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((v) => v.trim());
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const code = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      if (i === lines.length) throw new Error('Unclosed Markdown fence');
      i++;
      const langLabel = lang ? lang.toUpperCase() : (locale === 'en' ? 'CODE' : '代码');
      const copyLabel = locale === 'en' ? 'Copy' : '复制';
      const copyAria = locale === 'en' ? 'Copy code' : '复制代码';
      result.push(`<div class="xu-code-block"><div class="xu-code-header"><span class="xu-code-lang">${escape(langLabel)}</span><button type="button" class="xu-button ghost xu-code-copy" data-size="sm" data-copy-code aria-label="${copyAria}">${copyLabel}</button></div><pre tabindex="0"><code>${highlightCode(code.join('\n'), lang)}</code></pre></div>`);
    } else if (/^#{1,4} /.test(line)) {
      const [, marks, title] = line.match(/^(#{1,4}) (.+)$/);
      result.push(`<h${marks.length}>${inline(title)}</h${marks.length}>`);
      i++;
    } else if (line.startsWith('|') && /^\|[\s:|-]+\|$/.test(lines[i + 1] || '')) {
      const headers = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(cells(lines[i++]));
      result.push(`<div class="table-scroll" role="region" aria-label="${locale === 'en' ? 'Specification table' : '规范参数表'}" tabindex="0"><table><thead><tr>${headers.map((v) => `<th scope="col">${inline(v)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((v) => `<td>${inline(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (line.startsWith('- ')) {
      const items = [];
      while (i < lines.length && lines[i].startsWith('- ')) {
        const itemText = inline(lines[i++].slice(2));
        const nested = [];
        while (i < lines.length && /^  +- /.test(lines[i])) {
          nested.push(`<li>${inline(lines[i++].replace(/^  +- /, ''))}</li>`);
        }
        items.push(nested.length ? `<li>${itemText}<ul>${nested.join('')}</ul></li>` : `<li>${itemText}</li>`);
      }
      result.push(`<ul>${items.join('')}</ul>`);
    } else {
      const paragraph = [];
      while (i < lines.length && lines[i].trim() && !/^(#|\|| {0,4}- |```)/.test(lines[i])) paragraph.push(lines[i++]);
      if (!paragraph.length) throw new Error(`Unsupported Markdown: ${line}`);
      result.push(`<p>${inline(paragraph.join(' '))}</p>`);
    }
  }
  return result.join('\n');
}
