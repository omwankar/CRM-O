import type { Metadata } from 'next'
import { Inter, Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { Toaster } from '@/components/ui/sonner'
import { QueryProvider } from '@/lib/query-client'
import { WarmApi } from '@/components/WarmApi'
import { FilePreviewHost } from '@/components/files/FilePreview'
import './globals.css'

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'CRM Portal - Manage Your Business',
  description: 'Comprehensive CRM system for managing certifications, memberships, partnerships, insurance, vendors, buyers, and documents.',
  keywords: ['CRM', 'Business Management', 'Certifications', 'Insurance'],
  generator: 'v0.app',
  icons: {
    icon: '/favicon.ico',
  },
  openGraph: {
    title: 'CRM Portal - Manage Your Business',
    description: 'Comprehensive CRM system for managing certifications, memberships, partnerships, insurance, vendors, buyers, and documents.',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${inter.variable} ${spaceGrotesk.variable} light`} suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground">
        <QueryProvider>
          <WarmApi />
          {children}
          <Toaster richColors closeButton position="top-right" />
          <FilePreviewHost />
        </QueryProvider>
        <Analytics />
      </body>
    </html>
  )
}