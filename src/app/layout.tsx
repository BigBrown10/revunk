import type { Metadata } from "next";
import "./globals.css";
import "./midnight-styles.css";

export const metadata: Metadata = {
  title: "Revunk | Brand Content Engine",
  
  description:
    "Generate TikTok-ready slide images automatically. Enter your brand profile, type a keyword, and get a batch of downloadable slides in minutes.",
  robots: "noindex, nofollow", // Internal tool
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
