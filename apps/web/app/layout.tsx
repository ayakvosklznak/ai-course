import type { Metadata } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';
import Topbar from '@/components/Topbar';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'AI-агент в инженерной работе',
    template: '%s — AI-агент в инженерной работе',
  },
  description: 'Практический курс по работе с AI-агентами в инженерной практике.',
};

const themeScript = `
try {
  var saved = localStorage.getItem('theme');
  var theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = theme;
} catch (error) {
  document.documentElement.dataset.theme = 'light';
}
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- правило для pages/_document, здесь App Router */}
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <Script id="theme-init" strategy="beforeInteractive">
          {themeScript}
        </Script>
      </head>
      <body>
        <Topbar brand="AI-агент в инженерной работе" homeHref="/" />
        {children}
      </body>
    </html>
  );
}
