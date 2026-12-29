import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportForm } from "@/components/AccountForms";
import { fmtDate, Poster } from "@/components/Cards";
import { Icon } from "@/components/Icon";
import { Row } from "@/components/Row";
import { ShareButton } from "@/components/Share";
import { TrailerStage } from "@/components/TrailerStage";
import { setting } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { FollowButton, LikeButton, ListButton } from "@/components/Toggles";
import { getMessages } from "@/i18n/server";
import { focus } from "@/lib/focus";
import { currentUser } from "@/lib/auth";
import { DONE, episodeProgress, episodesOf, inList, isFollowing, isLiked, listIds, listTitles, manages, progressOf, titleBySlug } from "@/lib/queries";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = titleBySlug((await params).slug, await currentUser());
  return t ? { title: t.title, description: t.synopsis || t.tagline, alternates: { canonical: `/icerik/${t.slug}` }, openGraph: { title: t.title, description: t.tagline, url: `/icerik/${t.slug}`, images: [{ url: `/kart/${t.slug}`, width: 1200, height: 630 }] } } : {};
}
export default async function TitlePage({ params }: P) {
  const [{ slug }, m, user] = await Promise.all([params, getMessages(), currentUser()]);
  const t = titleBySlug(slug, user);
  if (!t) notFound();
  const eps = t.kind === "film" ? [] : episodesOf(t.id, manages(user, t));
  const seasons = [...new Set(eps.map((e) => e.season))];
  const pr = user ? progressOf(user.profile_id, t.id) : undefined;
  const resume = pr && pr.position / pr.duration < DONE;
  const live = t.status === "published" && t.publish_at <= new Date().toLocaleDateString("sv") && t.review === "ok";
  const pool = listTitles({ kids: user?.kids, limit: 60 }).filter((x) => x.id !== t.id);
  const similar = [...pool.filter((x) => x.genre === t.genre), ...pool.filter((x) => x.genre !== t.genre && (x.kind === t.kind || x.creator_id === t.creator_id))].slice(0, 8);
  const saved = listIds(user?.profile_id);
  const bg = t.backdrop ?? t.cover, watched = user && eps.length ? episodeProgress(user.profile_id, t.id) : undefined;
  const facts = [m.kind[t.kind], String(t.year), t.kind === "film" ? m.title.minutes(t.duration_min) : m.title.episodeCount(eps.length), t.maturity];
  const ld = { "@context": "https://schema.org", "@type": t.kind === "film" ? "Movie" : "TVSeries", name: t.title, description: t.synopsis, genre: t.genre, datePublished: t.publish_at,
    image: `${siteUrl}/kart/${t.slug}`, url: `${siteUrl}/icerik/${t.slug}`, productionCompany: { "@type": "Organization", name: t.creator_name } };
  return (
    <>
      {live && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <section className="detail">
        {bg && <div className="detail-art" aria-hidden="true"><Image src={bg} alt="" fill sizes="100vw" style={focus(t)} preload /></div>}
        {t.trailer && t.maturity !== "18+" && <TrailerStage src={t.trailer} />}
        <div className="wrap detail-in">
          {!live && <p className="notice">{t.review === "blocked" ? m.title.blockedNote(t.review_note) : t.status === "draft" ? m.title.draftNote : t.review === "pending" ? m.title.pendingNote : m.title.scheduledNote(await fmtDate(t.publish_at, true))}</p>}
          <h1 className={`lettering l-${t.lettering}`}>{t.title}</h1>
          <ul className="facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <p className="synopsis">{t.synopsis || t.tagline}</p>
          <div className="actions">
            <Link href={`/izle/${t.slug}`} className="btn solid"><Icon name="play" />{resume ? m.title.resume : m.title.play}</Link>
            {t.trailer && <Link href={`/izle/${t.slug}?fragman=1`} className="btn ghost">{m.title.trailer}</Link>}
            <ListButton id={t.id} on={inList(user?.profile_id, t.id)} name={t.title} />
            {live && <ShareButton path={`/icerik/${t.slug}`} title={t.title} text={t.tagline} />}
            <LikeButton id={t.id} on={isLiked(user?.profile_id, t.id)} />
          </div>
        </div>
      </section>
      <div className="wrap detail-body">
        {t.kind !== "film" && (
          <section aria-labelledby="bolumler">
            <h2 id="bolumler">{m.title.episodes}</h2>
            {!eps.length && <p className="empty">{m.title.noEpisodes}</p>}
            {seasons.map((s) => (
              <div key={s}>
                {seasons.length > 1 && <h3>{m.title.season(s)}</h3>}
                <ol className="episodes">
                  {eps.filter((e) => e.season === s).map((e) => { const w = watched?.get(e.id), part = w ? w.position / w.duration : 0, art = e.still ?? bg; return (
                    <li key={e.id}><Link href={`/izle/${t.slug}?bolum=${e.id}`}>
                      <span className="ep-art">{art && <Image src={art} alt="" fill sizes="(max-width: 640px) 120px, 190px" style={e.still ? undefined : focus(t)} />}{part > 0 && <span className="bar"><i style={{ transform: `scaleX(${part >= DONE ? 1 : part})` }} /></span>}</span>
                      <span className="ep-name"><strong>{e.number}. {e.title}</strong><span>{m.title.minutes(e.duration_min)}{part >= DONE && `, ${m.title.seen}`}{e.review !== "ok" && `, ${m.title.inReview}`}</span>{e.synopsis && <span className="ep-text">{e.synopsis}</span>}</span>
                      {setting("access") === "plans" && e.season === 1 && e.number === 1 && <span className="tag">{m.title.free}</span>}
                      <Icon name="play" />
                    </Link></li>
                  ); })}
                </ol>
              </div>
            ))}
          </section>
        )}
        <aside className="about">
          <div className="maker"><div><span className="dim">{m.title.creator}</span><Link href={`/uretici/${t.creator_handle}`}>{t.creator_name}</Link></div>
            {user?.creator_id !== t.creator_id && <FollowButton id={t.creator_id} on={isFollowing(user?.id, t.creator_id)} name={t.creator_name} />}</div>
          <dl>
            <div><dt>{m.title.genre}</dt><dd>{m.genres[t.genre] ?? t.genre}</dd></div>
            {t.country && <div><dt>{m.title.country}</dt><dd>{t.country}</dd></div>}
            <div><dt>{m.title.released}</dt><dd>{await fmtDate(t.publish_at, true)}</dd></div>
          </dl>
          {live && user?.creator_id !== t.creator_id && <ReportForm slug={t.slug} />}
        </aside>
      </div>
      {similar.length > 0 && <div className="rows flat"><Row title={m.title.similar}>{similar.map((x) => <Poster key={x.id} t={x} saved={saved.has(x.id)} />)}</Row></div>}
    </>
  );
}
