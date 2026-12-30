/**
 * @file 文章正文渲染组件（服务端组件）
 * @description 将 MDX 正文内容渲染为 HTML，功能包括：
 *   - 使用 next-mdx-remote/rsc 在服务端编译并渲染 MDX 内容
 *   - 自定义 MDX 组件映射（覆盖默认 HTML 标签的样式）
 *   - 代码块语法高亮（通过 rehype-highlight 插件 + highlight.js CSS）
 *   - 表格、引用块、列表等元素的样式优化
 *
 * MDX 组件映射说明：
 *   h2-h4 → 带锚点的标题（id 用于 TOC 跳转）
 *   table → 带边框和条纹的表格
 *   blockquote → 左侧蓝色竖线引用块
 *   a → 带 hover 效果的链接
 *
 * 代码样式说明：
 *   pre → 通过 PreBlock 组件覆写（见 pre-block.tsx / copy-button.tsx），
 *         添加复制按钮 + 代码块容器样式
 *   code → 不在 mdxComponents 中覆写，通过外层 .article-content
 *         容器的 CSS 级联规则统一控制（见 globals.css）：
 *     - .article-content code        → 行内代码：浅背景 + 圆角 + 等宽
 *     - .article-content pre code    → 代码块内代码：bg-transparent（无背景）
 *
 * 注意：本组件为服务端组件，MDX 在服务端完成编译并直接输出 HTML：
 *   - 文章正文进入首屏 HTML，无骨架屏闪烁，SEO 友好
 *   - MDX 编译器不打进客户端 bundle
 *   - TOC 挂载时标题 DOM 已存在，滚动高亮可正常工作
 */

import { MDXRemote } from 'next-mdx-remote/rsc';
import rehypeHighlight from 'rehype-highlight';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import SseDemoPage from '@/app/demo/sse/page';
import { PreBlock } from '@/components/docs/pre-block';

interface ArticleContentProps {
  content: string; // 已去除 frontmatter 的 MDX 正文
}

/**
 * 自定义 MDX 组件映射
 * 覆盖 MDX 渲染时使用的默认 HTML 标签，添加 Tailwind 样式
 */
const mdxComponents = {
  // 各级标题：添加锚点 id（由 rehype-slug 自动生成）和底部边框
  h1: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h1
      {...props}
      className="text-3xl font-bold text-foreground mt-10 mb-4 pb-2 border-b border-border"
    />
  ),
  h2: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h2
      {...props}
      className="text-2xl font-bold text-foreground mt-10 mb-4 pb-2 border-b border-border"
    />
  ),
  h3: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h3
      {...props}
      className="text-xl font-semibold text-foreground mt-8 mb-3"
    />
  ),
  h4: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h4
      {...props}
      className="text-lg font-semibold text-foreground mt-6 mb-2"
    />
  ),
  // 段落
  p: (props: React.HTMLAttributes<HTMLParagraphElement>) => (
    <p {...props} className="text-foreground leading-7 mb-4" />
  ),
  // 代码块容器：自动换行 + 复制按钮
  pre: PreBlock,
  // 超链接：新窗口打开 + hover 效果
  a: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      {...props}
      className="text-primary hover:underline"
      target="_blank"
      rel="noopener noreferrer"
    />
  ),
  // 无序列表
  ul: (props: React.HTMLAttributes<HTMLUListElement>) => (
    <ul {...props} className="list-disc list-inside mb-4 space-y-1 text-foreground" />
  ),
  // 有序列表
  ol: (props: React.HTMLAttributes<HTMLOListElement>) => (
    <ol {...props} className="list-decimal list-inside mb-4 space-y-1 text-foreground" />
  ),
  // 引用块：左侧蓝色竖线
  blockquote: (props: React.HTMLAttributes<HTMLQuoteElement>) => (
    <blockquote
      {...props}
      className="border-l-4 border-primary pl-4 py-2 my-4 bg-primary/5 rounded-r-lg text-foreground italic"
    />
  ),
  // 表格：带边框和条纹
  table: (props: React.HTMLAttributes<HTMLTableElement>) => (
    <div className="overflow-x-auto my-4">
      <table
        {...props}
        className="w-full border-collapse border border-border text-sm"
      />
    </div>
  ),
  thead: (props: React.HTMLAttributes<HTMLTableSectionElement>) => (
    <thead {...props} className="bg-muted" />
  ),
  th: (props: React.HTMLAttributes<HTMLTableCellElement>) => (
    <th
      {...props}
      className="border border-border px-3 py-2 text-left font-semibold text-foreground"
    />
  ),
  td: (props: React.HTMLAttributes<HTMLTableCellElement>) => (
    <td {...props} className="border border-border px-3 py-2 text-foreground" />
  ),
  // 水平分割线
  hr: () => <hr className="border-border my-8" />,
  // 图片：圆角 + 阴影
  img: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img
      {...props}
      className="max-w-full rounded-lg shadow-sm my-4"
      alt={props.alt || ''}
    />
  ),
  // shadcn/ui Tabs 组件 — 在 MDX 中可直接使用 <Tabs> <TabsList> <TabsTrigger> <TabsContent>
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  SseDemoPage
};

export async function ArticleContent({ content }: ArticleContentProps) {
  return (
    <div className="article-content">
      <MDXRemote
        source={content}
        components={mdxComponents}
        options={{
          mdxOptions: {
            remarkPlugins: [remarkGfm], // 支持 GFM 语法（表格、删除线等）
            rehypePlugins: [rehypeSlug, rehypeHighlight], // 自动生成锚点 id + 代码高亮
          },
        }}
      />
    </div>
  );
}
