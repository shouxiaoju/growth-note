/**
 * @file 标签聚合页
 * @description 展示全站所有标签及对应文章数量，点击进入标签详情页。
 *   访问路径：/tags
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { Tag } from 'lucide-react';
import { getAllTags } from '@/lib/content';

export const metadata: Metadata = {
  title: '全部标签',
  description: '按标签浏览乐码手记的全部学习笔记',
  alternates: { canonical: '/tags' },
};

export default function TagsPage() {
  const tags = getAllTags();

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      {/* 页面标题 */}
      <h1 className="text-2xl font-bold text-foreground mb-2 flex items-center gap-2">
        <Tag size={22} className="text-primary" /> 全部标签
      </h1>
      <p className="text-sm text-muted-foreground mb-8">
        共 {tags.length} 个标签，点击查看相关笔记
      </p>

      {/* 标签列表 */}
      {tags.length > 0 ? (
        <div className="flex flex-wrap gap-2.5">
          {tags.map(({ tag, count }) => (
            <Link
              key={tag}
              href={`/tags/${encodeURIComponent(tag)}`}
              className="text-sm px-3.5 py-1.5 rounded-full bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
            >
              {tag}{' '}
              <span className="text-xs opacity-60">({count})</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-center py-16 text-muted-foreground">
          暂无标签，持续更新中...
        </p>
      )}
    </div>
  );
}
