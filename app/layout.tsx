import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "생성형 AI 교재교구 제작",
  description: "오케스트레이션 에이전트 기반 유아 교재교구 생성 실습 인터페이스"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
