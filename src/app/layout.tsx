import type { Metadata, Viewport } from "next";
import { Cinzel, Josefin_Sans, Oswald, Red_Hat_Display, Red_Hat_Text } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SourceTracker } from "@/components/Share";
import { LocaleProvider } from "@/i18n/client";
import { getLocale, getMessages } from "@/i18n/server";
import { currentUser } from "@/lib/auth";
import { notices } from "@/lib/queries";
import { setting } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const display = Red_Hat_Display({ subsets: ["latin", "latin-ext"], variable: "--f-display" });
const text = Red_Hat_Text({ subsets: ["latin", "latin-ext"], variable: "--f-text" });
// Yapım adlarının afiş yazıları
const thin = Josefin_Sans({ subsets: ["latin", "latin-ext"], weight: "300", variable: "--f-thin", preload: false });
const serif = Cinzel({ subsets: ["latin", "latin-ext"], weight: "500", variable: "--f-serif", preload: false });
const cond = Oswald({ subsets: ["latin", "latin-ext"], weight: "500", variable: "--f-cond", preload: false });

export async function generateMetadata(): Promise<Metadata> {
  const m = await getMessages();
  return { title: { default: m.metaTitle, template: `%s | ${m.brand}` }, description: m.metaDesc, metadataBase: new URL(siteUrl), openGraph: { siteName: m.brand, type: "website", locale: "tr_TR", images: ["/kart/son-sinyal"] }, twitter: { card: "summary_large_image" } };
}
export const viewport: Viewport = { themeColor: "#060a13", colorScheme: "dark" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const [locale, m, user] = await Promise.all([getLocale(), getMessages(), currentUser()]);
  return (
    <html lang={locale} className={[display, text, thin, serif, cond].map((f) => f.variable).join(" ")}>
      <body className={user?.kids ? "kids" : undefined}>
        <a href="#icerik" className="skip">{m.skip}</a>
        <LocaleProvider locale={locale}>
          <Header user={user && { name: user.profile, color: user.color, kids: !!user.kids, admin: !!user.admin, unread: user.kids ? 0 : notices(user.id).filter((n) => n.unread).length }} showPlans={setting("access") === "plans"} />
          <main id="icerik" tabIndex={-1}>{children}</main>
          <Footer />
          <SourceTracker />
        </LocaleProvider>
      </body>
    </html>
  );
}
