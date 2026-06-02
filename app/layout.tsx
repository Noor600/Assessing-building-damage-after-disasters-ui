import type { Metadata } from 'next'
import { Lateef } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const lateef = Lateef({ 
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-lateef"
});

export const metadata: Metadata = {
  title: 'منصة تقييم الأضرار',
  description: 'منصة متقدمة لتقييم أضرار الكوارث باستخدام الذكاء الاصطناعي',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${lateef.variable} bg-[#0a0f1a]`}>
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
