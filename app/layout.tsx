import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PriorAuth Advocate",
  description: "Administrative advocacy for prior-authorization denials.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
