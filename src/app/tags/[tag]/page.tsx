/**
 * @file 标签详情页
 * @description 展示某个标签下的全部文章列表。构建时静态化所有标签页。
 *   访问路径：/tags/[tag]（中文标签自动 URL 编码）
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileText, Tag } from 'lucide-react';
import { getAllTags, getArticlesByTag } from '@/lib/content';

/** 仅允许构建时已生成的标签页，其余直接 404 */
export const dynamicParams = false;

/** 构建时静态化所有标签页 */
export function generateStaticParams() {
  return getAllTags().map(({ tag }) => ({ tag }));
}

/** 动态生成标签页元数据 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}): Promise<Metadata> {
  const { tag } = await params;

  return {
    title: `${tag} 相关笔记`,
    description: `标签「${tag}」下的所有学习笔记`,
    alternates: { canonical: `/tags/${encodeURIComponent(tag)}` },
  };
}

export default async function TagPage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag } = await params;
  const articles = getArticlesByTag(tag);

  if (articles.length === 0) {
    notFound();
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      {/* 返回全部标签 */}
      <Link
        href="/tags"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors mb-4"
      >
        <ArrowLeft size={14} /> 全部标签
      </Link>

      {/* 标题 */}
      <h1 className="text-2xl font-bold text-foreground mb-2 flex items-center gap-2">
        <Tag size={22} className="text-primary" /> {tag}
      </h1>
      <p className="text-sm text-muted-foreground mb-8">
        标签「{tag}」下共有 {articles.length} 篇笔记
      </p>

      {/* 文章列表 */}
      <div className="space-y-3">
        {articles.map((a) => (
          <Link
            key={a.slug}
            href={`/docs/${a.slug}`}
            className="block rounded-lg border border-border p-4 hover:shadow-sm hover:bg-muted/50 transition-all"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-foreground">
                <FileText
                  className="inline-block mr-1.5 -mt-0.5"
                  size={16}
                />
                {a.title}
              </h3>
              <span className="text-xs text-muted-foreground shrink-0 ml-4">
                {a.date}
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {a.description}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
