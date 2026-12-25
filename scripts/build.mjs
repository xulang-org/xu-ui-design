import { mkdir, cp, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { read, json, root, escape, svg, markdown, contrast } from './lib.mjs';
import { nativeTokens } from './native-tokens.mjs';
import { packageResources } from './package.mjs';
import { localize, locales, localized } from './localize.mjs';

const [tokens, icons, standards, pkg, contracts] = await Promise.all([
  json('tokens/tokens.json'), json('icons/catalog.json'), json('standards/index.json'), json('package.json'), json('components/index.json')
]);
const out = new URL('dist/', root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await Promise.all(['assets', 'icons', 'tokens', 'standards', 'components', 'xu/xuui_tokens'].map((p) => mkdir(new URL(`${p}/`, out), { recursive: true })));
const declarations = (map) => Object.entries(map).map(([key, value]) => `  --xu-${key}: ${value};`).join('\n');
const css = `/* Generated from tokens/tokens.json. Do not edit. */\n:root {\n${declarations(tokens.base)}\n${declarations(tokens.themes.dark)}\n  color-scheme: dark;\n}\n[data-theme="light"] {\n${declarations(tokens.themes.light)}\n  color-scheme: light;\n}\n`;
await writeFile(new URL('assets/tokens.css', out), css);
await writeFile(new URL('assets/icons.svg', out), `<svg xmlns="http://www.w3.org/2000/svg"><defs>${icons.map((v) => `<symbol id="${v.name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${v.body}</symbol>`).join('')}</defs></svg>`);
await Promise.all(icons.map((v) => writeFile(new URL(`icons/${v.name}.svg`, out), svg(v, true))));
await cp(new URL('src/brand/', root), new URL('assets/brand/', out), { recursive: true });
await Promise.all(['components.css', 'site.css', 'app.js', 'interactions.js', 'component-pages.js','component-lab.css','boot.js','motion.js','motion-page.js','motion.css','syntax.js'].map((file) => cp(new URL(`src/${file}`, root), new URL(`assets/${file}`, out))));
await cp(new URL('tokens/tokens.json', root), new URL('tokens/tokens.json', out));
await cp(new URL('icons/catalog.json', root), new URL('icons/catalog.json', out));
const documents = async (items, directory, locale) => Promise.all(items.map(async item => {
  const suffix = locale === 'en' ? '' : '.zh-CN';
  const path = `${directory}/${item.id}${suffix}.md`;
  const source = await read(path);
  await writeFile(new URL(path,out),source);
  return {...Object.fromEntries(Object.entries(item).map(([key,value])=>[key,localized(value,locale)])),
    source:path, search:Object.values(item).flatMap(value=>typeof value === 'object' ? Object.values(value) : [value]).join(' '),
    html:markdown(source,locale)};
}));
await writeFile(new URL('xu/xuui_tokens/mod.xu', out), nativeTokens(tokens));
const ratios = Object.fromEntries(Object.entries(tokens.themes).map(([mode, theme]) => [mode,
  Object.fromEntries(['text', 'muted', 'brand', 'success', 'warning', 'danger', 'info'].map((key) => [key, contrast(theme[key], theme.surface).toFixed(2)]))
]));
for (const locale of locales) {
  await mkdir(new URL(`assets/${locale}/`,out),{recursive:true});
  for (const file of ['app.js','interactions.js','component-pages.js','motion.js','motion-page.js','syntax.js']) {
    await writeFile(new URL(`assets/${locale}/${file}`,out),localize(await read(`src/${file}`),locale));
  }
  const docs = await documents(standards,'standards',locale);
  const components = await documents(contracts,'components',locale);
  const localizedIcons = icons.map(item=>({...item,search:`${item.name} ${item.label} ${item.labelEn} ${item.category} ${item.categoryEn}`,
    label:locale === 'en' ? item.labelEn : item.label,category:locale === 'en' ? item.categoryEn : item.category}));
  const data = JSON.stringify({version:pkg.version,locale,tokens,icons:localizedIcons,docs,ratios,components});
  await writeFile(new URL(`assets/data.${locale}.json`,out),data);
  if (locale === 'zh-CN') await writeFile(new URL('assets/data.json',out),data);
}
let index = await read('src/index.html');
index = index.replaceAll('{{VERSION}}', escape(pkg.version));
await writeFile(new URL('index.html', out), index);
await packageResources(pkg);
await emitEcosystemIntegration(out, pkg, tokens, icons, standards, contracts);
console.log(`Built dist/: ${standards.length} standards, ${icons.length} icons, ${contracts.length} component contracts, 2 languages, 2 themes (${pkg.version}).`);

async function emitEcosystemIntegration(outDir, pkgMeta, tok, iconList, stdList, compList) {
  const domain = 'https://ui.xulang.org';
  const manifest = {
    schema: 'xulang.site-manifest/v1',
    id: 'ui',
    name: 'XUUI',
    domain,
    repo: 'https://github.com/xulang-org/xu-ui-design',
    version: pkgMeta.version,
    xu_sdk: '0.20.6',
    status: 'active',
    category: 'standard',
    locales: ['en', 'zh'],
    tagline: {
      en: 'Design standards, semantic tokens, 60 SVG icons & 18 component contracts',
      zh: '设计规范、语义 Token、60 枚 SVG 图标与 18 项组件交互契约',
    },
    metrics: [
      { value: `${stdList.length} Docs`, label: { en: 'Bilingual Standards', zh: '双语设计规范' } },
      { value: `${compList.length} Contracts`, label: { en: 'WCAG AA Interactive Lab', zh: '组件契约展厅' } },
    ],
    sitemap: `${domain}/sitemap.xml`,
    llms_txt: `${domain}/llms.txt`,
    search_index: {
      en: `${domain}/search-index-en.json`,
      zh: `${domain}/search-index-zh.json`,
    },
  };
  await writeFile(new URL('manifest.json', outDir), JSON.stringify(manifest, null, 2) + '\n');

  for (const [lang, loc] of [['en', 'en'], ['zh', 'zh-CN']]) {
    const isEn = lang === 'en';
    const q = `?lang=${loc}`;
    const rows = [
      { title: isEn ? 'XUUI Overview' : 'XUUI 设计系统总览', category: 'doc', desc: manifest.tagline[lang], href: `/${q}#/overview` },
      { title: isEn ? 'Foundations & Tokens' : '基础与语义 Token', category: 'doc', desc: isEn ? 'Obsidian & Paper palette, typography, spacing' : '曜石宣纸双模色板、排版与间距规范', href: `/${q}#/foundations` },
      { title: isEn ? 'Icon Library (60 SVGs)' : 'ICON 图标库 (60 枚 SVG)', category: 'doc', desc: isEn ? 'Bilingual searchable SVG icon catalog' : '双语检索矢量图标库与源码下载', href: `/${q}#/icons` },
      { title: isEn ? 'Motion & Feedback' : '动效与反馈规范', category: 'doc', desc: isEn ? 'Stamp receipts, continuous tabs & reduced motion' : '印章回执、连续页签与减弱动效规范', href: `/${q}#/motion` },
      { title: isEn ? 'Page Patterns' : '页面模式参考', category: 'doc', desc: isEn ? 'Settings, tables, filters & empty states' : '设置页、列表筛选、空状态与新建流', href: `/${q}#/patterns` },
    ];
    for (const s of stdList) {
      rows.push({ title: s.title[loc], category: 'doc', desc: s.summary[loc], href: `/${q}#/standards/${s.id}` });
    }
    for (const c of compList) {
      rows.push({ title: c.title[loc], category: 'doc', desc: c.summary[loc], href: `/${q}#/components/${c.id}` });
    }
    await writeFile(new URL(`search-index-${lang}.json`, outDir), JSON.stringify(rows));
  }

  // Generate 1200x630 PNG OG card aligned with site-kit/og_gen.py
  const ogBadges = ['14 Standards', 'Semantic Tokens', '60 SVG Icons', '18 Contracts'];
  let ogBadgeX = 88;
  const ogBadgeSvg = ogBadges.map((label) => {
    const w = Math.max(120, label.length * 10.5 + 34);
    const svgPart = `<rect x="${ogBadgeX}" y="438" width="${w}" height="40" rx="10" fill="#18181b" stroke="#27272a" stroke-width="1.5"/><text x="${(ogBadgeX + w / 2).toFixed(1)}" y="464" text-anchor="middle" fill="#f4f4f5" font-family="ui-monospace, Menlo, monospace" font-size="18" font-weight="600">${escape(label)}</text>`;
    ogBadgeX += w + 14;
    return svgPart;
  }).join('');
  const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="g" cx="72%" cy="18%" r="65%">
      <stop offset="0%" stop-color="#e11d48" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#be123c"/>
      <stop offset="55%" stop-color="#fb7185"/>
      <stop offset="100%" stop-color="#fb7185" stop-opacity="0.2"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#09090b"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <rect width="1200" height="8" fill="url(#bar)"/>
  <g opacity="0.06" stroke="#ffffff" stroke-width="1">
    <path d="M0 120H1200M0 240H1200M0 360H1200M0 480H1200M240 0V630M480 0V630M720 0V630M960 0V630"/>
  </g>
  <g transform="translate(88 88)">
    <rect width="68" height="68" rx="16" fill="#111114" stroke="#27272a" stroke-width="2"/>
    <path d="M16 16H52V38C52 46 46 52 38 52H30C22 52 16 46 16 38V16Z" fill="none" stroke="#f4f4f5" stroke-width="4.2"/>
    <path d="M25 26L33 34L25 42M43 26L35 34L43 42" fill="none" stroke="#fb7185" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="88" y="34" fill="#a1a1aa" font-family="Inter, PingFang SC, sans-serif" font-size="22" font-weight="600">XU ECOSYSTEM</text>
    <text x="88" y="62" fill="#fb7185" font-family="ui-monospace, Menlo, monospace" font-size="20" font-weight="700">ui.xulang.org</text>
  </g>
  <text x="88" y="295" fill="#fafafa" font-family="Inter, PingFang SC, sans-serif" font-size="74" font-weight="800" letter-spacing="-2">XUUI Design System</text>
  <text x="88" y="365" fill="#a1a1aa" font-family="Inter, PingFang SC, sans-serif" font-size="28" font-weight="400">Official standards, Obsidian/Paper tokens, icons &amp; interactive contracts.</text>
  ${ogBadgeSvg}
  <text x="88" y="574" fill="#71717a" font-family="Inter, PingFang SC, sans-serif" font-size="20">v${escape(pkgMeta.version)} · Xu Commercial License 1.0 · xulang.org</text>
</svg>`;
  const ogSvgUrl = new URL('assets/_og.svg', outDir);
  const ogPngUrl = new URL('assets/og-card.png', outDir);
  await writeFile(ogSvgUrl, ogSvg);
  const rsvg = spawnSync('rsvg-convert', ['-w', '1200', '-h', '630', '-o', fileURLToPathLocal(ogPngUrl), fileURLToPathLocal(ogSvgUrl)]);
  await rm(ogSvgUrl, { force: true });
  if (rsvg.status !== 0) {
    await writeFile(ogPngUrl, buildFallbackPng(1200, 630));
  }

  await writeFile(new URL('sitemap.xml', outDir),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`
    + `  <url>\n    <loc>${domain}/</loc>\n    <priority>1.0</priority>\n    <xhtml:link rel="alternate" hreflang="en" href="${domain}/?lang=en"/>\n    <xhtml:link rel="alternate" hreflang="zh-CN" href="${domain}/?lang=zh-CN"/>\n    <xhtml:link rel="alternate" hreflang="x-default" href="${domain}/"/>\n  </url>\n`
    + `</urlset>\n`
  );
  await writeFile(new URL('robots.txt', outDir),
    `# robots.txt for ${domain}\n`
    + `# Under Xu Commercial License 1.0, unauthorized AI/ML training, scraping for\n`
    + `# dataset creation, and automated data mining are prohibited without prior\n`
    + `# written commercial authorization (EU Directive 2019/790 Art. 4(3) opt-out).\n`
    + `User-agent: *\nAllow: /\n\n`
    + `# Disallow unauthorized AI/ML training and automated data-mining crawlers\n`
    + `# (Xu Commercial License 1.0 Section 3)\n`
    + `User-agent: GPTBot\nDisallow: /\n\n`
    + `User-agent: ClaudeBot\nDisallow: /\n\n`
    + `User-agent: Claude-Web\nDisallow: /\n\n`
    + `User-agent: Claude-User\nDisallow: /\n\n`
    + `User-agent: Claude-SearchBot\nDisallow: /\n\n`
    + `User-agent: anthropic-ai\nDisallow: /\n\n`
    + `User-agent: Google-Extended\nDisallow: /\n\n`
    + `User-agent: CCBot\nDisallow: /\n\n`
    + `User-agent: Bytespider\nDisallow: /\n\n`
    + `User-agent: Applebot-Extended\nDisallow: /\n\n`
    + `User-agent: meta-externalagent\nDisallow: /\n\n`
    + `User-agent: Amazonbot\nDisallow: /\n\n`
    + `Sitemap: ${domain}/sitemap.xml\n# llms.txt: ${domain}/llms.txt\n`
  );
  await writeFile(new URL('llms.txt', outDir),
    `# XUUI Design System\n\n> Official interface design standards, semantic tokens, 60 SVG icons, and 18 interactive WCAG AA component contracts for the Xu ecosystem.\n\n- Showcase: ${domain}/\n- English Showcase: ${domain}/?lang=en\n- Chinese Showcase: ${domain}/?lang=zh-CN\n- Repository: https://github.com/xulang-org/xu-ui-design\n- Version: ${pkgMeta.version}\n- Tokens JSON: ${domain}/tokens/tokens.json\n- Native Xu Tokens: ${domain}/xu/xuui_tokens/mod.xu\n- Parent Ecosystem: https://xulang.org/ (LLM index: https://xulang.org/llms.txt)\n`
  );
  await writeFile(new URL('_headers', outDir),
    `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n\n/manifest.json\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=300\n\n/search-index-*.json\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=300\n\n/tokens/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=3600\n`
  );
  await writeFile(new URL('_redirects', outDir), `/zh /?lang=zh-CN 302\n/en /?lang=en 302\n`);
  for (const [dir, q] of [['zh', 'zh-CN'], ['en', 'en']]) {
    await mkdir(new URL(`${dir}/`, outDir), { recursive: true });
    await writeFile(new URL(`${dir}/index.html`, outDir),
      `<!doctype html><html lang="${q}"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=/?lang=${q}"><script>location.replace('/?lang=${q}'+location.hash);</script></head><body><a href="/?lang=${q}">Continue to XUUI</a></body></html>`
    );
  }
}

function fileURLToPathLocal(url) {
  return decodeURIComponent(url.pathname);
}

function buildFallbackPng(w, h) {
  const row = Buffer.alloc(1 + w * 4);
  for (let x = 0; x < w; x++) { const o = 1 + x * 4; row[o] = 9; row[o + 1] = 9; row[o + 2] = 11; row[o + 3] = 255; }
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); crcTable[n] = c >>> 0; }
  const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const t = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
