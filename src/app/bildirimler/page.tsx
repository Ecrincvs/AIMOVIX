import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MarkSeen } from "@/components/AccountForms";
import { fmtDate } from "@/components/Cards";
import { getMessages } from "@/i18n/server";
import { adultOnly, currentUser } from "@/lib/auth";
import { focus } from "@/lib/focus";
import { notices } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).notices.title });
export default async function Notices() {
  const [m, user] = await Promise.all([getMessages(), currentUser()]);
  if (!user) redirect("/giris?devam=/bildirimler");
  adultOnly(user);
  const items = await Promise.all(notices(user.id).map(async (n) => ({ n, date: await fmtDate(n.at) })));
  return (
    <div className="wrap page">
      <h1>{m.notices.title}</h1>
      <MarkSeen keys={items.filter(({ n }) => n.unread).map(({ n }) => n.key)} />
      {!items.length ? <div className="empty"><p>{m.notices.empty}</p><Link href="/ureticiler" className="btn ghost">{m.profile.browseCreators}</Link></div> : <ul className="history">{items.map(({ n, date }) => {
        const art = n.backdrop ?? n.cover;
        return <li key={n.key}><Link href={n.is_episode ? `/izle/${n.slug}?bolum=${n.ep}` : `/icerik/${n.slug}`}>
          <span className="rank-art">{art && <Image src={art} alt="" fill sizes="180px" style={focus(n)} />}</span>
          <span className="rank-txt"><strong>{n.title}</strong><span>{n.creator_name}, {n.is_episode ? m.mail.newEpisode(n.ep_number!) : m.mail.newTitle}, {date}</span></span></Link></li>;
      })}</ul>}
    </div>
  );
}
