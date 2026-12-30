/**
 * @file 文档动态路由页面
 * @description 处理 /docs/[...slug] 路径，支持两种页面模式：
 *
 *   模式 1 - 分类列表页：slug 为分类路径，如 /docs/frontend/javascript
 *            显示该分类下所有文章的列表
 *
 *   模式 2 - 文章详情页：slug 为完整文章路径，如 /docs/frontend/javascript/basics
 *            显示文章内容、TOC 目录、上一篇/下一篇导航
 *
 * 路由匹配逻辑：
 *   尝试将 slug 作为文章 slug 查找 → 找到则渲染详情页
 *   找不到则将 slug 作为分类路径 → 渲染列表页
 *   都找不到 → 返回 404
 */

import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Calendar, Clock, FileText, Lightbulb, PenLine } from 'lucide-react';
import { DynamicIcon } from '@/components/ui/dynamic-icon';
import {
  getAllArticles,
  getArticleBySlug,
  getArticlesByCategory,
  getCategories,
  getCategorySlugs,
  getPrevNextArticles,
  getReadingTime,
  getRelatedArticles,
  getTocFromContent,
} from '@/lib/content';
import { ArticleContent } from '@/components/docs/article-content';
import { TableOfContents } from '@/components/docs/toc';
import { PrevNextNav } from '@/components/docs/prev-next';
import { ReadingProgress } from '@/components/docs/reading-progress';
import { MobileToc } from '@/components/docs/mobile-toc';

/** 站点主域名（用于 canonical / JSON-LD 等绝对地址） */
const BASE_URL = 'https://shouxiaoju.top';

/**
 * 构建时静态化所有文章页与分类页
 * 未列出的 /docs/... 路径由 dynamicParams = false 直接 404
 */
export async function generateStaticParams() {
  const articleParams = getAllArticles().map((a) => ({
    slug: a.slug.split('/'),
  }));
  const categoryParams = getCategorySlugs().map((s) => ({
    slug: s.split('/'),
  }));
  return [...categoryParams, ...articleParams];
}

export const dynamicParams = false;

/** 为文章详情页 / 分类页生成动态元数据（SEO 优化） */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const slugStr = slug.join('/');
  const article = getArticleBySlug(slugStr);

  if (article) {
    const url = `/docs/${article.meta.slug}`;
    return {
      title: article.meta.title,
      description: article.meta.description,
      alternates: { canonical: url },
      openGraph: {
        type: 'article',
        url,
        title: article.meta.title,
        description: article.meta.description,
        publishedTime: article.meta.date || undefined,
        tags: article.meta.tags,
      },
      twitter: {
        card: 'summary',
        title: article.meta.title,
        description: article.meta.description,
      },
    };
  }

  // 分类列表页的元数据
  const categories = getCategories();
  const parts = slugStr.split('/');
  const topSlug = parts[0];
  const cat = categories.find((c) => c.slug === topSlug);
  const title = cat ? cat.name : '文档';

  return {
    title,
    description: cat?.description,
    alternates: { canonical: `/docs/${slugStr}` },
    openGraph: {
      type: 'website',
      url: `/docs/${slugStr}`,
      title,
      description: cat?.description,
    },
  };
}

/**
 * 页面主组件
 * 根据 slug 判断渲染分类列表页还是文章详情页
 */
export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const slugStr = slug.join('/');

  // ========== 模式 1：尝试匹配文章详情页 ==========
  const article = getArticleBySlug(slugStr);

  if (article) {
    // 获取同分类下的上一篇/下一篇文章
    const { prev, next } = getPrevNextArticles(
      article.meta.category,
      article.meta.slug
    );
    // 从文章正文提取目录结构
    const toc = getTocFromContent(article.content);
    // 估算阅读时长（分钟）
    const readingTime = getReadingTime(article.content);
    // 相关文章推荐（同标签 / 同分类）
    const related = getRelatedArticles(
      article.meta.slug,
      article.meta.category,
      article.meta.tags,
      3
    );
    // 文章结构化数据（JSON-LD，供搜索引擎收录）
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: article.meta.title,
      description: article.meta.description,
      datePublished: article.meta.date || undefined,
      dateModified: article.meta.date || undefined,
      author: { '@type': 'Person', name: '瘦小橘', url: BASE_URL },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `${BASE_URL}/docs/${article.meta.slug}`,
      },
      keywords: article.meta.tags.join(','),
      inLanguage: 'zh-CN',
    };

    return (
      <div className="flex">
        {/* 阅读进度条（顶部，随滚动更新） */}
        <ReadingProgress />
        {/* 移动端悬浮目录按钮 + 底部抽屉 */}
        {toc.length > 0 && <MobileToc toc={toc} />}
        {/* 文章结构化数据 */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
        {/* 文章主内容区 */}
        <div className="flex-1 min-w-0 px-6 py-8 max-w-4xl">
          {/* 文章元信息：标题、日期、阅读时长、标签 */}
          <header className="mb-8 border-b border-border pb-6">
            <h1 className="text-3xl font-bold text-foreground mb-3">
              {article.meta.title}
            </h1>
            <div className="flex items-center gap-4 flex-wrap text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Calendar size={14} /> {article.meta.date}</span>
              <span className="inline-flex items-center gap-1"><Clock size={14} /> 约 {readingTime} 分钟</span>
              {article.meta.tags.length > 0 && (
                <div className="flex gap-1.5">
                  {article.meta.tags.map((tag) => (
                    <span
                      key={tag}
                      className="bg-muted px-2 py-0.5 rounded text-xs"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </header>

          {/* MDX 文章正文渲染（客户端组件，使用 next-mdx-remote） */}
          <ArticleContent content={article.content} />

          {/* 上一篇 / 下一篇 导航 */}
          <PrevNextNav prev={prev} next={next} />

          {/* 相关文章推荐 */}
          {related.length > 0 && (
            <section className="mt-12">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Lightbulb size={18} /> 相关推荐
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/docs/${r.slug}`}
                    className="group rounded-lg border border-border p-4 hover:shadow-sm hover:bg-muted/50 transition-all"
                  >
                    <div className="text-xs text-muted-foreground mb-1.5">
                      {r.category.split('/').pop()}
                    </div>
                    <div className="font-medium text-foreground text-sm group-hover:text-primary transition-colors line-clamp-1">
                      {r.title}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">
                      {r.description}
                    </p>
                    {r.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {r.tags.slice(0, 2).map((t) => (
                          <span
                            key={t}
                            className="text-[11px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* 右侧目录（TOC）：仅桌面端显示 */}
        {toc.length > 0 && (
          <aside className="hidden lg:block w-56 shrink-0 sticky top-20 self-start max-h-[calc(100vh-6rem)] overflow-y-auto py-8">
            <TableOfContents toc={toc} />
          </aside>
        )}
      </div>
    );
  }

  // ========== 模式 2：分类列表页 ==========
  const categories = getCategories();
  const parts = slugStr.split('/');
  const topSlug = parts[0];
  const category = categories.find((c) => c.slug === topSlug);

  if (!category) {
    notFound();
  }

  // 如果是多级 slug（如 "frontend/javascript"），取对应子分类
  let articles = getArticlesByCategory(slugStr);
  let subCategoryName = '';

  if (parts.length > 1) {
    const subSlug = parts[parts.length - 1];
    const subCategory = category.children.find(
      (c) => c.slug === slugStr || c.slug.endsWith(`/${subSlug}`)
    );
    if (subCategory) {
      subCategoryName = subCategory.name;
    }
    // 如果没有精确匹配到子分类的文章，则显示顶级分类下所有文章
    if (articles.length === 0) {
      articles = getArticlesByCategory(slugStr);
    }
  }

  // 面包屑导航
  const breadcrumb = subCategoryName
    ? `${category.name} / ${subCategoryName}`
    : category.name;

  return (
    <div className="px-6 py-8 max-w-4xl">
      {/* 面包屑 */}
      <div className="text-sm text-muted-foreground mb-2">{breadcrumb}</div>
      {/* 分类标题 */}
      <h1 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
        <DynamicIcon name={category.icon} size={24} />
        {subCategoryName || category.name}
      </h1>

      {/* 文章列表 */}
      {articles.length > 0 ? (
        <div className="space-y-3">
          {articles.map((a) => (
            <a
              key={a.slug}
              href={`/docs/${a.slug}`}
              className="block rounded-lg border border-border p-4 hover:shadow-sm hover:bg-muted/50 transition-all"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-foreground"><FileText className="inline-block mr-1.5 -mt-0.5" size={16} />{a.title}</h3>
                <span className="text-xs text-muted-foreground shrink-0 ml-4">
                  {a.date}
                </span>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {a.description}
              </p>
            </a>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-muted-foreground">
          <PenLine className="mx-auto mb-4 text-muted-foreground" size={48} />
          <p>该分类下暂无笔记，持续更新中...</p>
        </div>
      )}
    </div>
  );
}
