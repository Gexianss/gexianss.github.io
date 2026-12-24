// Vite 外掛：build 時把每一頁、每種語言都輸出成真正的 HTML 檔。
//
// 為什麼需要：GitHub Pages 只認得檔案，沒有 resume.html 的話 /resume 會回 404，搜尋引擎就不收；
// 而且很多 AI 爬蟲不執行 JavaScript，沒有內文等於空白頁。
// 內文從字典產生，跟畫面同一份來源。使用者看不到這份內文：React 一啟動就換掉它（見 index.html 的 #static）。
import { readFileSync } from 'node:fs';
import { works } from '../src/data/works.js';
import { LANGS, PAGES, SITE, address, metaOf } from '../src/site/pages.js';

const GITHUB = 'https://github.com/Gexianss';
const read = (lang) => JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8'));
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const p = (s) => `<p>${esc(s)}</p>`;
const list = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const a = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;

/* ───────── 內文 ───────── */
function home(d, link) {
  const h = d.home;
  const stop = (part, title, page, label) =>
    `<section><h2>${esc(title)}</h2>${p(part.kind)}${p(part.text)}<p>${link(page, label)}</p></section>`;
  return `<h1>${esc(d.hero.name)}</h1>${p(h.role)}
<h2>${esc(h.planet.title.join(''))}</h2>${h.planet.text.map(p).join('')}
<h2>${esc(d.about.zh)}</h2>${p(d.about.text)}${list(d.about.keywords)}
${stop(h.studio, h.studio.title, '/resume', h.studio.resume)}
${stop(h.shop, d.works['noodle-pos'].title, '/works/noodle-pos', h.more)}
${stop(h.tower, d.works['project-handbook'].title, '/works/project-handbook', h.more)}
<h2>${esc(d.contact.line)}</h2>${p(h.contact)}<p>${a(`mailto:${d.contact.email}`, d.contact.email)}</p>`;
}

function resume(d, link, lang) {
  const r = d.resume;
  const job = (j) =>
    `<section><h3>${esc(j.title)}</h3><p>${esc(j.company)}，${esc(j.period)}</p>${list(j.points)}</section>`;
  const { impact } = r;
  return `<h1>${esc(r.title)}</h1>${p(r.subtitle)}
<p>${a(`mailto:${d.contact.email}`, d.contact.email)} ${a(GITHUB, d.contact.github)} ${a(`/resume-${lang}.pdf`, r.download)}</p>
${p(r.summary)}
<h2>${esc(impact.title)}</h2><table><tr>${[impact.task, impact.before, impact.after].map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${impact.rows.map((x) => `<tr><td>${esc(x.task)}</td><td>${esc(x.before)}</td><td>${esc(x.after)}</td></tr>`).join('')}</table>
<h2>${esc(r.zh)}</h2>${r.jobs.map(job).join('')}
<dl>${r.skillGroups.map((g) => `<dt>${esc(g.area)}：${esc(g.name)}</dt><dd>${esc(g.items)}${g.note ? `（${esc(g.note)}）` : ''}</dd>`).join('')}</dl>`;
}

function work(d, link, lang, { slug, tags, thumb, github }) {
  const w = d.works[slug];
  return `<h1>${esc(w.title)}</h1>${p(w.label)}<img src="${thumb}" alt="${esc(w.title)}" width="720">
${p(w.desc)}${p(w.detail)}${list(tags)}<p>${a(github, 'GitHub')}</p>`;
}

/* ───────── 結構化資料 ───────── */
function schema(d, en, page, lang, meta) {
  const id = `${SITE}/#person`;
  const person = {
    '@type': 'Person',
    '@id': id,
    name: d.resume.title,
    alternateName: lang === 'zh' ? en.resume.title : undefined,
    jobTitle: d.resume.subtitle.split(/[／/]/)[0].trim(),
    description: d.resume.summary,
    email: d.contact.email,
    url: SITE + address('/', lang),
    sameAs: [GITHUB],
    address: { '@type': 'PostalAddress', addressCountry: 'TW' },
    worksFor: { '@type': 'Organization', name: d.resume.jobs[0].company },
    // 有 note 的分組（例如由 AI 撰寫的語言）不算本人專長，不列入
    knowsAbout: [
      ...new Set(d.resume.skillGroups.filter((g) => !g.note).flatMap((g) => g.items.split(' · '))),
    ],
  };
  const base = { url: meta.url, name: meta.title, inLanguage: LANGS[lang] };
  const item = works.find((w) => page.endsWith(`/${w.slug}`));
  const graph = item
    ? [
        {
          '@type': 'SoftwareSourceCode',
          ...base,
          name: d.works[item.slug].title,
          description: d.works[item.slug].desc,
          codeRepository: item.github,
          image: SITE + item.thumb,
          keywords: item.tags.join(', '),
          author: { '@type': 'Person', '@id': id, name: d.resume.title },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            [d.resume.title, address('/', lang)],
            [d.works[item.slug].title, address(page, lang)],
          ].map(([name, path], i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name,
            item: SITE + path,
          })),
        },
      ]
    : page === '/resume'
      ? [{ '@type': 'ProfilePage', ...base, mainEntity: person }]
      : [{ '@type': 'WebSite', ...base }, person];
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
    /</g,
    '\\u003c',
  );
}

/* ───────── 一整頁 ───────── */
export function render(template, page, lang) {
  const [d, en] = [read(lang), read('en')];
  const meta = metaOf(page, lang, d);
  const link = (to, text) => a(address(to, lang), text);
  const item = works.find((w) => page === `/works/${w.slug}`);
  const main = item
    ? work(d, link, lang, item)
    : page === '/resume'
      ? resume(d, link, lang)
      : home(d, link);
  const other = lang === 'zh' ? ['en', 'English'] : ['zh', '中文'];
  const nav = [
    link('/', d.resume.title),
    link('/resume', d.nav.resume),
    ...works.map((w) => link(`/works/${w.slug}`, d.works[w.slug].title)),
    a(address(page, other[0]), other[1]),
  ].join(' ');
  const head = `<title>${esc(meta.title)}</title>
    <meta name="description" content="${esc(meta.description)}" />
    <link rel="canonical" href="${meta.url}" />
    ${meta.alternates.map(([code, href]) => `<link rel="alternate" hreflang="${code}" href="${href}" />`).join('\n    ')}
    <meta property="og:type" content="${page === '/resume' ? 'profile' : 'website'}" />
    <meta property="og:site_name" content="${esc(d.resume.title)}" />
    <meta property="og:title" content="${esc(meta.title)}" />
    <meta property="og:description" content="${esc(meta.description)}" />
    <meta property="og:url" content="${meta.url}" />
    <meta property="og:image" content="${meta.image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="${lang === 'zh' ? 'zh_TW' : 'en_US'}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">${schema(d, en, page, lang, meta)}</script>`;
  return template
    .replace(/<!-- meta -->[\s\S]*<!-- \/meta -->/, () => head)
    .replace(/<html lang="[^"]*"/, `<html lang="${LANGS[lang]}"`)
    .replace(
      '<div id="root"></div>',
      () => `<div id="root"><div id="static"><nav>${nav}</nav><main>${main}</main></div></div>`,
    );
}

/* GitHub Pages：/resume 對應 resume.html；/en/ 對應 en/index.html */
const fileOf = (page, lang) => {
  const path = address(page, lang).slice(1);
  return path === '' || path.endsWith('/') ? `${path}index.html` : `${path}.html`;
};

export default function prerender() {
  return {
    name: 'prerender',
    enforce: 'post',
    apply: 'build',
    generateBundle(_, bundle) {
      const template = String(bundle['index.html'].source);
      for (const lang of Object.keys(LANGS))
        for (const page of PAGES) {
          const [fileName, source] = [fileOf(page, lang), render(template, page, lang)];
          if (fileName === 'index.html') bundle['index.html'].source = source;
          else this.emitFile({ type: 'asset', fileName, source });
        }
      // 不存在的網址：GitHub Pages 會回 404 並顯示這頁，再由 React 帶回首頁
      this.emitFile({
        type: 'asset',
        fileName: '404.html',
        source: template.replace('<!-- meta -->', '<meta name="robots" content="noindex" />'),
      });
    },
  };
}
