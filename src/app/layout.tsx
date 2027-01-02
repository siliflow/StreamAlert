import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StreamAlert - 치지직 라이브 알림",
  description: "치지직 라이브 방송 시작을 웹/모바일 푸시 알림으로 받아보세요.",
  manifest: "/manifest.json",
  other: {
    "google-adsense-account": "ca-pub-5095840115874398",
  },
};

export const viewport: Viewport = {
  themeColor: "#00ffa3",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5095840115874398"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
