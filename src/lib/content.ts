/**
 * @file 内容管理核心模块（仅限服务端使用）
 * @description 负责从 content/ 目录读取 MDX/Markdown 文件，解析 frontmatter 元数据，
 *              提供文章列表、分类统计、搜索、TOC 提取等数据接口。
 *
 * ⚠️ 本文件使用了 Node.js 的 fs 和 path 模块，只能在服务端组件和 API Route 中导入，
 *    不可在客户端组件中直接导入（会导致构建错误）。
 *    客户端需要的分类展示数据请使用 categories.ts 中的 categoryConfig。
 *
 * 数据流：
 *   content/*.mdx 文件 → gray-matter 解析 frontmatter → ArticleMeta → 页面组件消费
 *
 * MDX frontmatter 格式约定：
 *   ---
 *   title: 文章标题
 *   description: 文章简介
 *   date: 2026-06-01
 *   tags: [标签1, 标签2]
 *   category: frontend/html       ← 必须匹配 "顶级分类/子分类" 格式
 *   order: 1                       ← 同分类内的排序序号
 *   ---
 */

import fs from 'fs';
import path from 'path';
import { cache } from 'react';
import matter from 'gray-matter';
import GithubSlugger from 'github-slugger';
import { categoryConfig } from './categories';
import type { CategoryInfo } from './categories';

/** content/ 目录的绝对路径，所有 MDX 笔记文件存放于此 */
const contentDir = path.join(process.cwd(), 'content');

/**
 * 文章元数据接口
 * 由 MDX frontmatter 解析而来，贯穿整个站点用于展示和路由
 */
export interface ArticleMeta {
  title: string;       // 文章标题
  description: string; // 文章简介（用于列表页和搜索结果展示）
  date: string;        // 发布日期，格式 "YYYY-MM-DD"（已序列化为字符串，避免 React 渲染 Date 对象报错）
  tags: string[];      // 标签数组（用于搜索匹配和展示）
  category: string;    // 分类路径，如 "frontend/javascript"（需与 categories.ts 中的配置匹配）
  order: number;       // 同分类内的排序序号（用于"上一篇/下一篇"导航和列表排序）
  slug: string;        // URL 友好的唯一标识，如 "frontend/javascript/basics"（由文件路径自动生成）
}

/**
 * 从 MDX 文件中解析元数据
 * @param filePath - 文件绝对路径
 * @param relativePath - 相对于 content/ 目录的路径（用于生成 slug）
 * @returns 文章元数据，解析失败返回 null
 */
function getArticleMeta(filePath: string, relativePath: string): ArticleMeta | null {
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const { data } = matter(fileContent);
    // 移除文件扩展名作为 slug，如 "frontend/html/basics.mdx" → "frontend/html/basics"
    const slug = relativePath.replace(/\.mdx?$/, '');

    return {
      title: data.title || slug,
      description: data.description || '',
      // 处理 gray-matter 可能返回 Date 对象的情况，统一转为字符串
      date: typeof data.date === 'string' ? data.date : data.date?.toISOString?.()?.split('T')[0] || '',
      tags: data.tags || [],
      category: data.category || '',
      order: data.order ?? 0,
      slug,
    };
  } catch {
    return null;
  }
}

/**
 * 递归遍历目录，收集所有 MDX/MD 文件的相对路径
 * @param dir - 要遍历的目录绝对路径
 * @param baseDir - 当前相对路径前缀（递归拼接用）
 * @returns 相对路径数组，如 ["frontend/html/basics.mdx", "ai/llm/architecture.mdx"]
 */
function walkDir(dir: string, baseDir: string = ''): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = baseDir ? `${baseDir}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      files.push(...walkDir(fullPath, relPath));
    } else if (entry.name.endsWith('.mdx') || entry.name.endsWith('.md')) {
      files.push(relPath);
    }
  }

  return files;
}

/**
 * 获取所有文章元数据，按日期倒序排列（最新的在前）
 * 用于首页"最近更新"列表和搜索
 *
 * 使用 React.cache 做请求级缓存：同一次请求/渲染内多次调用只读盘一次
 */
export const getAllArticles = cache((): ArticleMeta[] => {
  if (!fs.existsSync(contentDir)) return [];

  const files = walkDir(contentDir);
  const articles = files
    .map((file) => {
      const fullPath = path.join(contentDir, file);
      return getArticleMeta(fullPath, file);
    })
    .filter((a): a is ArticleMeta => a !== null);

  return articles.sort((a, b) => (a.date > b.date ? -1 : 1));
});

/**
 * 获取指定分类下的所有文章，按 order 字段排序
 * @param category - 分类路径，如 "frontend/javascript"
 * @returns 该分类下的文章列表
 */
export function getArticlesByCategory(category: string): ArticleMeta[] {
  return getAllArticles()
    .filter((a) => a.category === category)
    .sort((a, b) => a.order - b.order);
}

/**
 * 根据 slug 获取单篇文章的完整内容
 * @param slug - 文章 slug，如 "frontend/javascript/basics"
 * @returns 文章元数据 + MDX 正文内容，未找到返回 null
 */
export function getArticleBySlug(slug: string): { meta: ArticleMeta; content: string } | null {
  // 优先查找 .mdx 文件，其次 .md 文件
  const mdxPath = path.join(contentDir, `${slug}.mdx`);
  const mdPath = path.join(contentDir, `${slug}.md`);
  const filePath = fs.existsSync(mdxPath) ? mdxPath : fs.existsSync(mdPath) ? mdPath : null;

  if (!filePath) return null;

  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const { data, content } = matter(fileContent);

  return {
    meta: {
      title: data.title || slug,
      description: data.description || '',
      date: typeof data.date === 'string' ? data.date : data.date?.toISOString?.()?.split('T')[0] || '',
      tags: data.tags || [],
      category: data.category || '',
      order: data.order ?? 0,
      slug,
    },
    content, // MDX 正文（已去除 frontmatter），交给 ArticleContent 组件渲染
  };
}

/**
 * 构建完整的分类树，包含每个分类和子分类的文章计数
 * 用于侧边栏和首页分类卡片的数据源
 */
export function getCategories(): CategoryInfo[] {
  const allArticles = getAllArticles();

  return Object.entries(categoryConfig).map(([key, config]) => {
    const children = Object.entries(config.children).map(
      ([childSlug, childName]) => {
        const childArticles = allArticles.filter(
          (a) => a.category === `${key}/${childSlug}`
        );
        const articleCount = childArticles.length;
        const articles = childArticles
          .sort((a, b) => a.order - b.order)
          .map((a) => ({ title: a.title, slug: a.slug }));
        return { name: childName, slug: `${key}/${childSlug}`, articleCount, articles };
      }
    );

    const articleCount = allArticles.filter((a) =>
      a.category.startsWith(`${key}/`)
    ).length;

    return {
      name: config.name,
      slug: key,
      icon: config.icon,
      description: config.description,
      children,
      articleCount,
    };
  });
}

/**
 * 获取当前文章的前一篇和后一篇文章（同分类内按 order 排序）
 * 用于文章详情页底部的"上一篇/下一篇"导航
 * @param category - 当前文章的分类路径
 * @param currentSlug - 当前文章的 slug
 */
export function getPrevNextArticles(
  category: string,
  currentSlug: string
): { prev: ArticleMeta | null; next: ArticleMeta | null } {
  const articles = getArticlesByCategory(category).sort(
    (a, b) => a.order - b.order
  );
  const currentIndex = articles.findIndex((a) => a.slug === currentSlug);

  return {
    prev: currentIndex > 0 ? articles[currentIndex - 1] : null,
    next:
      currentIndex < articles.length - 1 ? articles[currentIndex + 1] : null,
  };
}

/**
 * 全文搜索：在文章标题、描述、标签中搜索匹配关键词
 * 用于 /api/search 接口和搜索弹窗
 * @param query - 搜索关键词
 * @returns 匹配的文章列表
 */
export function searchArticles(query: string): ArticleMeta[] {
  const lowerQuery = query.toLowerCase();
  return getAllArticles().filter(
    (a) =>
      a.title.toLowerCase().includes(lowerQuery) ||
      a.description.toLowerCase().includes(lowerQuery) ||
      a.tags.some((t) => t.toLowerCase().includes(lowerQuery))
  );
}

/**
 * 从 MDX 正文内容中提取标题结构，生成目录 (TOC) 数据
 * 仅提取 h2-h4 级别标题，h1 用于文章主标题不纳入 TOC
 *
 * @param content - 已去除 frontmatter 的 MDX 正文
 * @returns TOC 条目数组，每项包含 id（锚点）、text（标题文本）、level（层级 2-4）
 *
 * 示例输出：
 *   [{ id: "1-什么是异步编程", text: "1. 什么是异步编程", level: 2 }, ...]
 */
export function getTocFromContent(content: string): { id: string; text: string; level: number }[] {
  const toc: { id: string; text: string; level: number }[] = [];
  const slugger = new GithubSlugger();
  // 逐行扫描：跳过 ``` / ~~~ 代码围栏内的内容，避免把代码注释（如 Python 的 # 注释）误识别为标题
  // 注意用 /\r?\n/ 兼容 Windows CRLF 换行，行尾残留 \r 会导致下方标题正则的 $ 锚点匹配失败
  let inCodeBlock = false;
  let fenceChar = '';

  for (const line of content.split(/\r?\n/)) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        fenceChar = fenceMatch[1][0];
      } else if (fenceMatch[1][0] === fenceChar) {
        inCodeBlock = false;
        fenceChar = '';
      }
      continue;
    }
    if (inCodeBlock) continue;

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      // 使用 github-slugger 生成与 rehype-slug 完全一致的锚点 ID（含去重逻辑）
      const id = slugger.slug(text);
      toc.push({ id, text, level });
    }
  }

  return toc;
}

/**
 * 统计所有标签及其出现次数，按出现频率倒序排列
 * 用于首页"热门标签"和 /tags 聚合页
 */
export function getAllTags(): { tag: string; count: number }[] {
  const tagCount: Record<string, number> = {};
  getAllArticles().forEach((a) =>
    a.tags.forEach((t) => {
      tagCount[t] = (tagCount[t] || 0) + 1;
    })
  );
  return Object.entries(tagCount)
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/**
 * 获取包含指定标签的所有文章，按日期倒序
 * 用于 /tags/[tag] 标签详情页
 */
export function getArticlesByTag(tag: string): ArticleMeta[] {
  return getAllArticles().filter((a) => a.tags.includes(tag));
}

/**
 * 获取所有分类路径（顶级分类 + 子分类）
 * 用于 sitemap 与 generateStaticParams 静态化
 */
export function getCategorySlugs(): string[] {
  const slugs: string[] = [];
  for (const category of getCategories()) {
    slugs.push(category.slug);
    for (const child of category.children) {
      slugs.push(child.slug);
    }
  }
  return slugs;
}

/**
 * 获取相关文章推荐：优先同标签、其次同分类
 * @param currentSlug - 当前文章 slug（排除自身）
 * @param category - 当前文章分类
 * @param tags - 当前文章标签
 * @param limit - 最多返回条数
 */
export function getRelatedArticles(
  currentSlug: string,
  category: string,
  tags: string[],
  limit = 3
): ArticleMeta[] {
  const scored = getAllArticles()
    .filter((a) => a.slug !== currentSlug)
    .map((a) => {
      const sharedTags = a.tags.filter((t) => tags.includes(t)).length;
      const sameCategory = a.category === category ? 1 : 0;
      return { article: a, score: sharedTags * 2 + sameCategory };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ article }) => article);
}

/**
 * 估算文章阅读时长（分钟）
 * 中文按 400 字/分钟、英文按 200 词/分钟，去掉代码块和 Markdown 符号
 */
export function getReadingTime(content: string): number {
  const plain = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_\[\]()!|~-]/g, ' ');
  const cjkCount = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
  const wordCount = (
    plain.replace(/[\u4e00-\u9fff]/g, ' ').match(/[a-zA-Z0-9]+/g) || []
  ).length;
  return Math.max(1, Math.round(cjkCount / 400 + wordCount / 200));
}
