import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import Sidebar from "@/components/Sidebar";
import { NavProgressProvider } from "@/components/NavProgress";
import { ToastProvider } from "@/components/Toast";
import { MobileNavProvider } from "@/components/MobileNav";
import MobileTopBar from "@/components/MobileTopBar";
import AppChrome from "@/components/AppChrome";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "VulnBase",
  description: "Personal vulnerability intelligence platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${jetbrainsMono.variable} antialiased`}>
        <ThemeProvider attribute="data-theme" defaultTheme="dark" enableSystem={false}>
          <NavProgressProvider>
            <ToastProvider>
              <MobileNavProvider>
                <AppChrome sidebar={<Sidebar />} mobileTopBar={<MobileTopBar />}>
                  {children}
                </AppChrome>
              </MobileNavProvider>
            </ToastProvider>
          </NavProgressProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
