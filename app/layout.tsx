import { Libre_Baskerville, Merriweather } from "next/font/google";

import "./globals.scss";
import Navbar from "@/components/navbar";
import MainBox from "@/components/layout/mainBox";
import Footer from "@/components/layout/footer";
import AlphaNotice from "@/components/layout/alphaNotice";
import { needsAlphaNotice } from "@/lib/alphaNotice";
import { Toaster } from "sonner";
import { LangProvider } from "@/lib/i18n/client";
import { getAppearance, getLang } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/metadata";

const libreBaskerville = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-libre-baskerville",
});

const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-merriweather",
});

// Every page without its own metadata
export const generateMetadata = () => pageMetadata();

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [lang, showAlphaNotice, { mode, theme }] = await Promise.all([
    getLang(),
    needsAlphaNotice(),
    getAppearance(),
  ]);
  return (
    <html
      lang={lang}
      data-mode={mode}
      data-theme={theme}
      className={`h-full antialiased scroll-smooth ${libreBaskerville.variable} ${merriweather.variable}`}
    >
      <body className="min-h-full">
        {/* The blurred, tinted picture behind everything (globals.scss) */}
        <div className="app-backdrop print:hidden" aria-hidden />
        {/* Toasts are small dark cards; styles: .app-toast in globals.scss */}
        <Toaster
          gap={10}
          toastOptions={{
            unstyled: true,
            classNames: {
              toast: "app-toast",
              error: "app-toast-error",
              content: "flex flex-1 flex-col gap-0.5",
              title: "font-medium",
              description: "text-xs text-zinc-400",
              icon: "shrink-0",
            },
          }}
        />
        <LangProvider lang={lang}>
          {/* The menu at the side (on phones, a bar on top), the page beside it */}
          <div className="flex min-h-screen flex-col md:flex-row">
            <Navbar />
            <div className="flex min-w-0 flex-1 flex-col">
              <MainBox>{children}</MainBox>
              <Footer />
            </div>
          </div>
          {showAlphaNotice && <AlphaNotice />}
        </LangProvider>
      </body>
    </html>
  );
}
