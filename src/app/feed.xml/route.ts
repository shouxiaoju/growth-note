/**
 * @file RSS 订阅源
 * @description 生成 /feed.xml（RSS 2.0），收录全部文章，便于读者用阅读器订阅更新。
 *   访问路径：/feed.xml
 */

import { getAllArticles } from '@/lib/content';

const BASE_URL = 'https://shouxiaoju.top';

export const dynamic = 'force-static';

/** 转义 XML 特殊字符 */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function GET() {
  const articles = getAllArticles();

  const items = articles
    .map((a) => {
      const link = `${BASE_URL}/docs/${a.slug}`;
      const pubDate = a.date ? new Date(a.date).toUTCString() : '';
      return [
        '    <item>',
        `      <title>${escapeXml(a.title)}</title>`,
        `      <link>${link}</link>`,
        `      <guid isPermaLink="true">${link}</guid>`,
        `      <description>${escapeXml(a.description)}</description>`,
        pubDate ? `      <pubDate>${pubDate}</pubDate>` : '',
        ...a.tags.map((t) => `      <category>${escapeXml(t)}</category>`),
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>乐码手记</title>
    <link>${BASE_URL}</link>
    <description>记录所学，分析所思，沉淀所悟 —— 个人技术学习笔记</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
