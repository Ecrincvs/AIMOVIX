import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreatorCard, Poster } from "@/components/Cards";
import type { Search } from "@/components/Catalog";
import { DeleteForm, NewsToggle, PasswordForm, VerifyNote } from "@/components/AccountForms";
import { AccountForm, HistoryRemove } from "@/components/SimpleForms";
import { getMessages } from "@/i18n/server";
import { focus } from "@/lib/focus";
import { mailOn } from "@/lib/mail";
import { setting } from "@/lib/settings";
import { currentUser } from "@/lib/auth";
import { followedCreators, history, listIds, listTitles, savedTitles } from "@/lib/queries";

const TABS = [["liste", "list"], ["gecmis", "history"], ["begeniler", "likes"], ["takip", "follows"], ["hesap", "account"]] as const;
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).nav.profile });
export default async function Profile({ searchParams }: { searchParams: Search }) {
  const [all, user, q] = await Promise.all([getMessages(), currentUser(), searchParams]);
  const m = all.profile;
  // Takip ve hesap ayarları çocuk profilinde yoktur.
  const tabs = user?.kids ? TABS.slice(0, 3) : TABS, tab = tabs.find(([k]) => k === q.sekme)?.[0] ?? "liste";
  if (!user) redirect(`/giris?devam=${encodeURIComponent(`/profil?sekme=${tab}`)}`);
  const saved = listIds(user.profile_id);
  const empty = (text: string, href = "/diziler", cta = m.browse) => <div className="empty"><p>{text}</p><Link href={href} className="btn ghost">{cta}</Link></div>;
  const grid = (kind: "watchlist" | "likes", text: string) => {
    const items = savedTitles(user, kind);
    return items.length ? <ul className="grid">{items.map((t) => <Poster key={t.id} t={t} saved={saved.has(t.id)} />)}</ul> : empty(text);
  };
  const hist = tab === "gecmis" ? history(user) : [], follows = tab === "takip" ? followedCreators(user.id) : [];
  return (
    <div className="wrap page">
      <div className="page-head"><h1>{user.profile}</h1><Link href="/profiller" className="btn ghost sm">{all.profiles.switch}</Link></div>
      <nav className="tabs" aria-label={m.tabs}>{tabs.map(([k, l]) => <Link key={k} href={`/profil?sekme=${k}`} aria-current={k === tab ? "page" : undefined} scroll={false}>{m[l]}</Link>)}</nav>
      {tab === "liste" && grid("watchlist", m.emptyList)}
      {tab === "begeniler" && grid("likes", m.emptyLikes)}
      {tab === "gecmis" && (hist.length ? <>
        <ul className="history">{hist.map((h) => (
          <li key={h.id}>
            <Link href={`/izle/${h.slug}${h.episode_id ? `?bolum=${h.episode_id}` : ""}`}>
              <span className="rank-art">{h.backdrop && <Image src={h.backdrop} alt="" fill sizes="180px" style={focus(h)} />}</span>
              <span className="rank-txt"><strong>{h.title}</strong><span>{h.episode_number ? `${all.title.episode(h.episode_number)}, ` : ""}{m.watched(Math.round((h.position / h.duration) * 100))}</span></span>
            </Link>
            <HistoryRemove id={h.id} name={h.title} />
          </li>))}</ul><HistoryRemove id={null} /></> : empty(m.emptyHistory))}
      {tab === "takip" && (follows.length ? <ul className="creators">{follows.map((c) => <CreatorCard key={c.id} c={c} works={listTitles({ kids: user.kids, creator: c.id, limit: 3 })} following />)}</ul> : empty(m.emptyFollows, "/ureticiler", m.browseCreators))}
      {tab === "hesap" && <div className="split"><div className="stack"><AccountForm name={user.name} email={user.email} />{mailOn() && !user.verified && <VerifyNote />}{mailOn() && !!user.verified && <NewsToggle on={!!user.mail_news} />}<DeleteForm /></div><PasswordForm />{setting("access") === "plans" && <div><h2>{m.plan}</h2><p className="lead">{all.plans[user.plan]}</p><Link href="/abonelik" className="btn ghost">{m.changePlan}</Link></div>}</div>}
    </div>
  );
}
