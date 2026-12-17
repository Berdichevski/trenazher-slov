import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RenMember — учите слова с умом',
  description: 'Уроки, карточки и интервальные повторения для слов и фраз.',
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
