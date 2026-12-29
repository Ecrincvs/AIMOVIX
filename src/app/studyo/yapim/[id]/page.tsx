import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Search } from "@/components/Catalog";
import { Episodes } from "@/components/Episodes";
import { TitleForm } from "@/components/TitleForm";
import { getMessages } from "@/i18n/server";
import { adultOnly, currentUser } from "@/lib/auth";
import { setting } from "@/lib/settings";
import { episodesOf, ownTitle } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).studio.edit });
export default async function EditTitle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const [{ id }, q, m, user] = await Promise.all([params, searchParams, getMessages(), currentUser()]);
  if (!user) redirect("/giris?devam=/studyo");
  adultOnly(user);
  const t = ownTitle(Number(id) || 0, user.id);
  if (!t) notFound();
  return (
    <div className="wrap page mid">
      <h1>{t.title}</h1>
      <p className="links"><Link className="link" href="/studyo">{m.studio.title}</Link><Link className="link" href={`/icerik/${t.slug}`}>{m.studio.view}</Link><Link className="link" href={`/studyo/yapim/${t.id}/istatistik`}>{m.studio.stats}</Link></p>
      {t.review === "blocked" ? <p className="notice">{m.title.blockedNote(t.review_note)}</p> : setting("moderation") === "on" && !user.admin && <p className="dim">{t.review === "pending" && t.status === "published" ? m.title.pendingNote : m.studio.moderation}</p>}
      {q.kaydedildi && <p className="ok" role="status">{m.studio.form.saved}</p>}
      {t.kind !== "film" && <Episodes id={t.id} eps={episodesOf(t.id, true)} minutes={t.duration_min} />}
      <TitleForm t={t} today={new Date().toLocaleDateString("sv")} />
    </div>
  );
}
