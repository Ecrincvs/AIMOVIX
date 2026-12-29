import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { LEGAL, legalTr } from "@/i18n/yasal.tr";
import { setting } from "@/lib/settings";
import { Logo } from "./Logo";

export async function Footer() {
  const m = await getMessages(), pages = legalTr({ name: "", address: "", email: "" });
  return (
    <footer className="footer">
      <div className="wrap footer-in">
        <Logo className="logo" />
        <nav aria-label={m.footer.watch}>
          <Link href="/diziler">{m.nav.series}</Link><Link href="/filmler">{m.nav.films}</Link><Link href="/mini-diziler">{m.nav.minis}</Link>
          <Link href="/ureticiler">{m.nav.creators}</Link><Link href="/studyo">{m.nav.studio}</Link><Link href="/yardim">{m.help.title}</Link>{setting("access") === "plans" && <Link href="/abonelik">{m.nav.plans}</Link>}
        </nav>
        <nav className="legal-links" aria-label={m.footer.legal}>{LEGAL.map((s) => <Link key={s} href={`/yasal/${s}`}>{pages[s].title}</Link>)}</nav>
        <p>{m.footer.note}</p>
      </div>
    </footer>
  );
}
