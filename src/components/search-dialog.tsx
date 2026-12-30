/**
 * @file 搜索弹窗组件（客户端组件）
 * @description 全局搜索：基于 shadcn Dialog + Command (cmdk) 实现命令面板式搜索，功能包括：
 *   - 输入关键词实时搜索文章（标题、描述、标签匹配）
 *   - 键盘导航：↑↓ 选择结果、Enter 打开、Esc 关闭
 *   - 搜索结果高亮显示匹配的分类标签
 *   - 搜索防抖（300ms），避免频繁请求
 *   - 加载态与"未找到"状态区分渲染，避免请求期间闪现"未找到相关笔记"
 *
 * 数据流：
 *   用户输入 → 防抖 300ms → GET /api/search?q=xxx → 返回匹配文章列表 → 渲染结果
 */

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FileText } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Command,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
} from '@/components/ui/command';
import type { ArticleMeta } from '@/lib/content';

interface SearchDialogProps {
  open: boolean;       // 弹窗是否打开
  onClose: () => void; // 关闭回调
}

export function SearchDialog({ open, onClose }: SearchDialogProps) {
  const router = useRouter();
  // 搜索关键词
  const [query, setQuery] = useState('');
  // 搜索结果列表
  const [results, setResults] = useState<ArticleMeta[]>([]);
  // 加载状态（输入变化后立即置为 true，避免闪现"未找到"）
  const [loading, setLoading] = useState(false);
  // 是否已完成一次搜索（防抖结束且请求返回）
  const [searched, setSearched] = useState(false);

  // 每次打开时重置状态
  useEffect(() => {
    if (open) {
      setQuery('');
      setResults([]);
      setLoading(false);
      setSearched(false);
    }
  }, [open]);

  // 防抖搜索：输入变化后 300ms 发起请求
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setLoading(false);
      setSearched(false);
      return;
    }

    // 输入变化后立即进入加载态，防止闪现"未找到相关笔记"
    setLoading(true);
    setSearched(false);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data: ArticleMeta[] = await res.json();
          setResults(data);
        }
      } catch {
        // 搜索失败时静默处理，保留上次结果
      } finally {
        setLoading(false);
        setSearched(true);
      }
    }, 300); // 300ms 防抖

    return () => clearTimeout(timer);
  }, [query]);

  // 选择搜索结果：关闭弹窗并跳转
  const handleSelect = (slug: string) => {
    onClose();
    router.push(`/docs/${slug}`);
  };

  // 从分类路径提取子分类名用于标签展示
  const getCategoryLabel = (category: string) =>
    category.split('/').pop() ?? '';

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent
        className="top-[15%] translate-y-0 p-0 gap-0 overflow-hidden"
        showCloseButton={false}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>搜索笔记</DialogTitle>
          <DialogDescription>
            搜索站内所有笔记的标题、简介和标签
          </DialogDescription>
        </DialogHeader>

        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="搜索笔记..."
          />
          <CommandList className="max-h-80">
            {/* 加载中 */}
            {loading && (
              <div className="py-8 text-center text-sm text-muted-foreground">
                搜索中...
              </div>
            )}

            {/* 未输入关键词 */}
            {!loading && !query.trim() && (
              <div className="py-8 text-center text-sm text-muted-foreground">
                输入关键词开始搜索
              </div>
            )}

            {/* 搜索完成但无结果 */}
            {!loading && searched && query.trim() && results.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">
                未找到相关笔记
              </div>
            )}

            {/* 搜索结果列表 */}
            {!loading && results.length > 0 && (
              <CommandGroup heading={`找到 ${results.length} 篇笔记`}>
                {results.map((article) => (
                  <CommandItem
                    key={article.slug}
                    value={article.slug}
                    onSelect={() => handleSelect(article.slug)}
                    className="cursor-pointer flex-col items-start gap-1 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="text-muted-foreground" size={14} />
                      <span className="text-xs font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                        {getCategoryLabel(article.category)}
                      </span>
                      <span className="font-medium text-foreground text-sm">
                        {article.title}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1 pl-5">
                      {article.description}
                    </p>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {/* 底部操作提示 */}
          <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
            ↑↓ 选择 · Enter 打开 · Esc 关闭
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
