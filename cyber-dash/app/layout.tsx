import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CYBER DASH — Neon Ninja Runner',
  description: 'A fast, juicy cyber-ninja endless dasher. Dodge lasers, collect RAM orbs, build combos.',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-cyber scanlines overflow-hidden">
        {children}
      </body>
    </html>
  );
}
