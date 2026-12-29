import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { setting } from "@/lib/settings";
import { Logo } from "./Logo";

export async function Footer() {
  const m = await getMessages();
  return (
    <footer className="footer">
      <div className="wrap footer-in">
        <Logo className="logo" />
        <nav aria-label={m.footer.watch}>
          <Link href="/diziler">{m.nav.series}</Link><Link href="/filmler">{m.nav.films}</Link><Link href="/mini-diziler">{m.nav.minis}</Link>
          <Link href="/ureticiler">{m.nav.creators}</Link><Link href="/studyo">{m.nav.studio}</Link>{setting("access") === "plans" && <Link href="/abonelik">{m.nav.plans}</Link>}
        </nav>
        <p>{m.footer.note}</p>
      </div>
    </footer>
  );
}
