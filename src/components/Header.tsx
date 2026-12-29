"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/client";
import { logout } from "@/lib/actions";
import { COLORS } from "@/lib/types";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { initial } from "./Profiles";

export function Header({ user, showPlans }: { user: { name: string; color: number; kids: boolean; admin: boolean; unread: number } | null; showPlans: boolean }) {
  const m = useMessages().nav;
  const path = usePathname();
  const router = useRouter();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const accBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const f = () => setSolid(window.scrollY > 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => { setOpen(false); setAccount(false); }, [path]);
  useEffect(() => {
    if (!open && !account) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (open) menuBtn.current?.focus();
      if (account) accBox.current?.querySelector("button")?.focus();
      setOpen(false); setAccount(false);
    };
    const out = (e: PointerEvent) => { if (!accBox.current?.contains(e.target as Node)) setAccount(false); };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", out);
    document.body.classList.toggle("locked", open);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", out); document.body.classList.remove("locked"); };
  }, [open, account]);

  if (path.startsWith("/izle/")) return null;
  const links = [["/", m.home], ["/diziler", m.series], ["/filmler", m.films], ["/mini-diziler", m.minis], ["/ureticiler", m.creators]] as const;
  const nav = links.map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined}>{l}</Link>);
  const accountLinks = <>
    <Link href="/profil">{m.profile}</Link><Link href="/profiller">{m.switch}</Link>{!user?.kids && <Link href="/studyo">{m.studio}</Link>}{showPlans && !user?.kids && <Link href="/abonelik">{m.plans}</Link>}{user?.admin && <Link href="/yonetim">{m.admin}</Link>}
    <form action={logout}><button>{m.logout}</button></form>
  </>;
  return (
    <header className={`header ${solid || open ? "solid" : ""}`}>
      <div className="wrap header-in">
        <Link href="/" className="logo-link"><Logo className="logo" /></Link>
        <nav className="nav" aria-label={m.main}>{nav}</nav>
        <form className="hsearch" role="search" action="/ara" onSubmit={(e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          router.push(q ? `/ara?q=${encodeURIComponent(q)}` : "/ara");
        }}>
          <button aria-label={m.search}><Icon name="search" size={18} /></button>
          <input name="q" type="search" placeholder={m.searchPlaceholder} aria-label={m.searchPlaceholder} autoComplete="off" />
        </form>
        <Link href="/ara" className="round only-small" aria-label={m.search}><Icon name="search" /></Link>
        {user && !user.kids && <Link href="/bildirimler" className="round bell" aria-label={user.unread ? m.noticesNew(user.unread) : m.notices}><Icon name="bell" />{user.unread > 0 && <b aria-hidden="true">{user.unread > 9 ? "9+" : user.unread}</b>}</Link>}
        {user ? (
          <div className="account" ref={accBox}>
            <button type="button" className="avatar" style={{ background: COLORS[user.color] }} aria-expanded={account} aria-label={m.account} onClick={() => setAccount(!account)}>{initial(user.name)}</button>
            {account && <div className="menu"><p>{user.name}</p>{accountLinks}</div>}
          </div>
        ) : <Link href="/giris" className="btn blue sm login">{m.login}</Link>}
        <button type="button" ref={menuBtn} className="round burger" aria-expanded={open} aria-controls="mobil-menu" aria-label={open ? m.close : m.open} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} /></button>
      </div>
      {open && <nav id="mobil-menu" className="mobile" aria-label={m.main}>{nav}</nav>}
    </header>
  );
}
