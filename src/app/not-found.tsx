/**
 * @file 自定义 404 页面
 * @description 未找到页面时的中文引导页：说明文案 + 返回首页 / 浏览标签入口
 */

import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16 text-center">
      <FileQuestion className="text-muted-foreground/50 mb-4" size={64} />
      <h1 className="text-5xl font-bold text-foreground mb-3">404</h1>
      <p className="text-muted-foreground max-w-md mb-8">
        页面不存在，可能已被移动或尚未编写。
        你可以使用搜索（Ctrl / ⌘ + K）查找内容，或从下方入口继续浏览。
      </p>
      <div className="flex items-center gap-3">
        <Link href="/" className={buttonVariants()}>
          返回首页
        </Link>
        <Link href="/tags" className={buttonVariants({ variant: 'outline' })}>
          浏览标签
        </Link>
      </div>
    </div>
  );
}
