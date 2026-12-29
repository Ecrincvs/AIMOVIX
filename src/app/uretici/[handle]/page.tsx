import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Poster } from "@/components/Cards";
import { ShareButton } from "@/components/Share";
import { FollowButton } from "@/components/Toggles";
import { getMessages } from "@/i18n/server";
import { focus } from "@/lib/focus";
import { currentUser } from "@/lib/auth";
import { creatorByHandle, isFollowing, listIds, listTitles } from "@/lib/queries";

type P = { params: Promise<{ handle: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = creatorByHandle((await params).handle);
  return c ? { title: c.name, description: c.bio, alternates: { canonical: `/uretici/${c.handle}` } } : {};
}
export default async function CreatorPage({ params }: P) {
  const [{ handle }, m, user] = await Promise.all([params, getMessages(), currentUser()]);
  const c = creatorByHandle(handle, user?.kids);
  if (!c) notFound();
  const works = listTitles({ kids: user?.kids, creator: c.id, limit: 500 });
  const saved = listIds(user?.profile_id);
  const bg = works.find((w) => w.backdrop);
  return (
    <>
      <section className="profile-head">
        {bg?.backdrop && <div className="detail-art" aria-hidden="true"><Image src={bg.backdrop} style={focus(bg)} alt="" fill sizes="100vw" preload /></div>}
        <div className="wrap">
          <h1>{c.name}</h1>
          <p className="dim">{c.country ? `${c.country}, ` : ""}{m.creators.works(c.title_count)}, {m.creators.followers(c.followers)}</p>
          {c.bio && <p className="synopsis">{c.bio}</p>}
          <div className="actions">{user?.creator_id === c.id ? <Link href="/studyo/profil" className="btn ghost sm">{m.creators.edit}</Link> : <FollowButton id={c.id} on={isFollowing(user?.id, c.id)} name={c.name} />}<ShareButton path={`/uretici/${c.handle}`} title={c.name} text={c.bio} /></div>
        </div>
      </section>
      <section className="wrap page tight"><h2>{m.creators.worksTitle}</h2>
        {works.length ? <ul className="grid">{works.map((t) => <Poster key={t.id} t={t} saved={saved.has(t.id)} />)}</ul> : <p className="empty">{m.creators.empty}</p>}
      </section>
    </>
  );
}
