import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LEGAL, legalTr, type LegalSlug } from "@/i18n/yasal.tr";
import { setting } from "@/lib/settings";

type P = { params: Promise<{ sayfa: string }> };
const load = async (params: P["params"]) => {
  const { sayfa } = await params;
  const pages = legalTr({ name: setting("company_name"), address: setting("company_address"), email: setting("contact_email") });
  return { pages, slug: LEGAL.find((s) => s === sayfa) as LegalSlug | undefined };
};
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { pages, slug } = await load(params);
  return slug ? { title: pages[slug].title, robots: setting("legal") === "draft" ? { index: false } : undefined } : {};
}
export default async function Legal({ params }: P) {
  const { pages, slug } = await load(params);
  if (!slug) notFound();
  return (
    <div className="wrap page legal">
      <nav className="tabs" aria-label="Yasal">{LEGAL.map((s) => <Link key={s} href={`/yasal/${s}`} aria-current={s === slug ? "page" : undefined}>{pages[s].title}</Link>)}</nav>
      <h1>{pages[slug].title}</h1>
      {setting("legal") === "draft" && <p className="notice">Bu metin taslaktır, henüz yürürlükte değildir.</p>}
      {pages[slug].body.map(([h, text]) => <section key={h}><h2>{h}</h2>{text.map((x) => <p key={x}>{x}</p>)}</section>)}
    </div>
  );
}
