import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '智能出库单导入系统',
  description: '支持 Excel/Word/PDF 格式的智能批量下单系统',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
