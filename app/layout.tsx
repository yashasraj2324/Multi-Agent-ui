import type { Metadata } from "next";
import { Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const schibstedGrotesk = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-schibsted",
  display: "swap",
});

const sourceSerif4 = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Multi-Agent Research",
  description:
    "A live demo of a multi-agent research pipeline: a planner, parallel search agents, a summarizer, section writers and a critique agent produce a cited report.",
  openGraph: {
    title: "Multi-Agent Research",
    description:
      "A live demo of a multi-agent research pipeline: a planner, parallel search agents, a summarizer, section writers and a critique agent produce a cited report.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Multi-Agent Research",
    description:
      "A live demo of a multi-agent research pipeline: a planner, parallel search agents, a summarizer, section writers and a critique agent produce a cited report.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${schibstedGrotesk.variable} ${sourceSerif4.variable}`}
    >
      <body className="min-h-screen bg-[#F4F5F9] text-[#161A23] font-sans antialiased selection:bg-[#EEF0FD] selection:text-[#161A23]">
        {children}
      </body>
    </html>
  );
}
