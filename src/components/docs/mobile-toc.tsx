/**
 * @file 移动端目录组件（客户端组件）
 * @description 移动端文章页的悬浮"目录"按钮 + 底部抽屉目录：
 *   - 桌面端隐藏（lg 及以上由右侧 TOC 承担）
 *   - 点击抽屉中的条目，先收起抽屉再平滑滚动到对应标题
 */

'use client';

import { useState } from 'react';
import { ListTree } from 'lucide-react';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

interface MobileTocProps {
  toc: TocItem[];
}

export function MobileToc({ toc }: MobileTocProps) {
  const [open, setOpen] = useState(false);

  if (toc.length === 0) return null;

  // 点击目录项：先关闭抽屉，待抽屉收起后再平滑滚动到对应标题
  const handleClick = (id: string) => {
    setOpen(false);
    setTimeout(() => {
      document
        .getElementById(id)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 300);
  };

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button
          aria-label="打开目录"
          className="lg:hidden fixed bottom-6 right-4 z-40 flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground pl-3 pr-4 py-2.5 text-sm shadow-lg hover:bg-primary/90 transition-colors"
        >
          <ListTree size={16} />
          目录
        </button>
      </DrawerTrigger>
      <DrawerContent className="max-h-[70vh]">
        <DrawerHeader className="border-b border-border shrink-0">
          <DrawerTitle className="text-sm font-semibold">目录</DrawerTitle>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 py-3">
          {toc.map((item) => (
            <button
              key={item.id}
              onClick={() => handleClick(item.id)}
              className={`block w-full text-left py-2 text-sm text-muted-foreground hover:text-primary transition-colors ${
                item.level === 2 ? '' : item.level === 3 ? 'pl-4' : 'pl-8'
              }`}
            >
              {item.text}
            </button>
          ))}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
