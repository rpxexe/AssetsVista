import "./globals.css";
import "skullet/styles.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AppSkulletProvider } from "@/components/skullet-provider";
import { Toaster } from "@/components/ui/toaster";
import QueryClientProviderWrapper from "./providers/queryClientProvider";
import { Metadata } from "next";
import localFont from "next/font/local";

const sfPro = localFont({
  src: [
    {
      path: "../public/fonts/sf-pro-display_regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/sf-pro-display_medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/sf-pro-display_semibold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/sf-pro-display_bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-sf-pro",
  display: "swap",
  fallback: [
    "-apple-system",
    "BlinkMacSystemFont",
    "SF Pro Display",
    "SF Pro Text",
    "SF Pro",
    "Segoe UI",
    "Roboto",
    "Helvetica Neue",
    "sans-serif",
  ],
});

export const metadata: Metadata = {
  title: "AssetsVista",
  description: "Enterprise IT Asset Management powered by AssetsVista.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={sfPro.variable}
      suppressHydrationWarning
    >
      <body className={`${sfPro.className} font-sans antialiased`}>
        <QueryClientProviderWrapper>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <AppSkulletProvider>
              {children}
              <Toaster />
            </AppSkulletProvider>
          </ThemeProvider>
        </QueryClientProviderWrapper>
      </body>
    </html>
  );
}
