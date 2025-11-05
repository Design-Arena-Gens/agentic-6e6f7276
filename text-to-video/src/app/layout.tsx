import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Text ? Video Generator',
  description: 'Generate kinetic-typography videos from text in your browser.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
