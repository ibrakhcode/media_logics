import './globals.css';
import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';

const outfit = Outfit({ subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: 'LOGICS_MEDIA ENTERPRISES – Hotspot Management',
  description: 'MikroTik Wi-Fi Hotspot Management System',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${outfit.className} min-h-screen bg-bg`}>{children}</body>
    </html>
  );
}
