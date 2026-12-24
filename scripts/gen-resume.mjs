import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const zh = JSON.parse(readFileSync('src/i18n/zh.json', 'utf8'));
const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8'));
const { works } = await import('../src/data/works.js');
const { SITE, PAGES, address, metaOf } = await import('../src/site/pages.js');

// 「2026.07 — 至今」→ 在職中不輸出 endDate（JSON Resume 規範）
const toDate = (s) => (/^\d{4}\.\d{2}$/.test(s) ? s.replace('.', '-') : undefined);

const resume = {
  $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/master/schema.json',
  basics: {
    name: zh.resume.title,
    label: zh.resume.subtitle,
    email: zh.contact.email,
    url: SITE,
    summary: zh.resume.summary,
    location: { countryCode: 'TW' },
    profiles: [{ network: 'GitHub', username: 'Gexianss', url: 'https://github.com/Gexianss' }],
  },
  work: zh.resume.jobs.map((j, i) => ({
    name: j.company,
    position: j.title,
    startDate: toDate(j.period.split(' — ')[0]),
    endDate: toDate(j.period.split(' — ')[1]),
    highlights: j.points,
    summary: en.resume.jobs[i].points.join(' / '),
  })),
  skills: zh.resume.skillGroups.map((g) => ({
    name: g.note ? `${g.name}（${g.note}）` : g.name,
    keywords: g.items.split(' · '),
  })),
  projects: works.map((w) => ({
    name: zh.works[w.slug].title,
    description: zh.works[w.slug].desc,
    keywords: w.tags,
    url: w.github || `${SITE}/works/${w.slug}`,
  })),
  languages: [
    { language: '中文（繁體）', fluency: 'Native' },
    { language: 'English', fluency: 'Professional' },
  ],
  meta: { canonical: `${SITE}/resume.json`, lastModified: new Date().toISOString().slice(0, 10) },
};

const llms = `# ${zh.resume.title}（Chang Wei-Shan）— ${zh.resume.subtitle.split('／')[0].trim()}

> 這是張溦珊的個人求職網站。本檔案供 AI 工具快速理解網站結構與內容。

## 我是誰
${zh.resume.summary}

## 網站結構
- ${SITE}/ — 首頁（自介、作品、聯絡）
- ${SITE}/resume — 完整履歷（經歷時間軸＋技能表）
- ${works.map((w) => `${SITE}/works/${w.slug} — ${zh.works[w.slug].title}：${zh.works[w.slug].desc}`).join('\n- ')}

英文版在 ${SITE}/en/ 底下，網址其餘部分相同。

## 機器可讀資料
- ${SITE}/resume.json — JSON Resume 標準格式的完整履歷

## 聯絡
- Email: ${zh.contact.email}
- GitHub: https://github.com/Gexianss
`;

// robots.txt + sitemap.xml（頁面清單來自 src/site/pages.js）
const robots = `User-agent: *
Allow: /

# 機器可讀履歷與 AI 導覽
# ${SITE}/resume.json
# ${SITE}/llms.txt

Sitemap: ${SITE}/sitemap.xml
`;
const urls = Object.entries({ zh, en }).flatMap(([lang, dict]) =>
  PAGES.map((page) => {
    const links = metaOf(page, lang, dict).alternates.map(
      ([code, href]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${href}"/>`,
    );
    return `  <url>\n    <loc>${SITE}${address(page, lang)}</loc>\n${links.join('\n')}\n  </url>`;
  }),
);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;

mkdirSync('public', { recursive: true });
writeFileSync('public/resume.json', JSON.stringify(resume, null, 2));
writeFileSync('public/llms.txt', llms);
writeFileSync('public/robots.txt', robots);
writeFileSync('public/sitemap.xml', sitemap);
console.log('public/resume.json + llms.txt + robots.txt + sitemap.xml generated');
