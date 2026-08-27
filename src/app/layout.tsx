import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PriorAuth Advocate | Google I/O Hackathon",
  description: "A replayable evidence ledger for administrative prior-authorization appeals. Every claim has a source.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
