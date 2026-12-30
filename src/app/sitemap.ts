/**
 * @file 站点地图
 * @description 生成 /sitemap.xml，供搜索引擎收录：
 *   首页、关于页、标签聚合页、全部分类页、全部文章页、全部标签详情页
 */

import type { MetadataRoute } from 'next';
import { getAllArticles, getAllTags, getCategorySlugs } from '@/lib/content';

const BASE_URL = 'https://shouxiaoju.top';

export default function sitemap(): MetadataRoute.Sitemap {
  const articles = getAllArticles();
  const categorySlugs = getCategorySlugs();
  const tags = getAllTags();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE_URL}/tags`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/about`, changeFrequency: 'monthly', priority: 0.6 },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = categorySlugs.map((slug) => ({
    url: `${BASE_URL}/docs/${slug}`,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const articleRoutes: MetadataRoute.Sitemap = articles.map((a) => ({
    url: `${BASE_URL}/docs/${a.slug}`,
    lastModified: a.date || undefined,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const tagRoutes: MetadataRoute.Sitemap = tags.map(({ tag }) => ({
    url: `${BASE_URL}/tags/${encodeURIComponent(tag)}`,
    changeFrequency: 'weekly',
    priority: 0.5,
  }));

  return [...staticRoutes, ...categoryRoutes, ...articleRoutes, ...tagRoutes];
}
