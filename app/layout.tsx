import type { Metadata } from "next";
import { ThemeProvider } from "@/components/scene/ThemeProvider";
import { buildRootMetadata, resolveSiteUrl } from "@/lib/site-meta";
import { sceneFontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = buildRootMetadata(
  resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
);

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sceneFontVariables} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><ThemeProvider>{children}</ThemeProvider></body>
    </html>
  );
}
