import Image from "next/image";
import Link from "next/link";
import { CreatorCard, fmtDate, Poster, SceneCard } from "@/components/Cards";
import { Hero } from "@/components/Hero";
import { MiniStage } from "@/components/MiniStage";
import { Row } from "@/components/Row";
import { getMessages } from "@/i18n/server";
import { focus } from "@/lib/focus";
import { currentUser } from "@/lib/auth";
import { mostWatched, featuredTitles, freshFromFollowed, history, isFollowing, listCreators, listIds, listTitles } from "@/lib/queries";

export default async function Home() {
  const [m, user] = await Promise.all([getMessages(), currentUser()]);
  const saved = listIds(user?.id);
  const resume = user ? history(user.id, 12).filter((h) => h.position / h.duration < 0.95) : [];
  const fresh = user ? freshFromFollowed(user.id) : [];
  const newest = await Promise.all(listTitles({ sort: "yeni", limit: 8 }).map(async (t) => ({ t, note: `${m.kind[t.kind]}, ${await fmtDate(t.publish_at)}` })));
  const top = mostWatched(10), slides = featuredTitles();
  const minis = listTitles({ kind: "mini", limit: 6 });
  return (
    <>
      {slides.length > 0 && <Hero slides={slides.map(({ id, slug, title, tagline, backdrop, cover, lettering, focus_wide, focus_tight }) => ({ id, slug, title, tagline, backdrop, cover, lettering, focus_wide, focus_tight, saved: saved.has(id) }))} />}
      <div className="rows">
        {resume.length > 0 && (
          <Row title={m.home.resume} href="/profil?sekme=gecmis">
            {resume.map((h) => <SceneCard key={h.id} t={h} progress={h.position / h.duration} href={`/izle/${h.slug}${h.episode_id ? `?bolum=${h.episode_id}` : ""}`} note={h.episode_number ? m.title.episode(h.episode_number) : m.kind[h.kind]} />)}
          </Row>
        )}
        {fresh.length > 0 && <Row title={m.home.followed} href="/profil?sekme=takip">{fresh.map((t) => <SceneCard key={t.id} t={t} note={t.creator_name} />)}</Row>}
        <Row title={m.home.featuredSeries} href="/diziler">{listTitles({ kind: "series", sort: "populer", limit: 12 }).map((t) => <Poster key={t.id} t={t} saved={saved.has(t.id)} wide />)}</Row>
        <Row title={m.home.popularFilms} href="/filmler?sirala=populer">{listTitles({ kind: "film", sort: "populer", limit: 12 }).map((t) => <Poster key={t.id} t={t} saved={saved.has(t.id)} />)}</Row>
        <Row title={m.home.newest}>{newest.map(({ t, note }) => <SceneCard key={t.id} t={t} note={note} />)}</Row>
        {minis.length > 0 && (
          <section className="row" aria-labelledby="mini">
            <div className="wrap row-head"><h2 id="mini">{m.home.minis}</h2><Link href="/mini-diziler" className="more" aria-label={m.row.all(m.home.minis)}>{m.row.seeAll}</Link></div>
            <MiniStage items={minis} />
          </section>
        )}
        {top.length > 2 && <section className="row wrap" aria-labelledby="cok">
          <div className="row-head"><h2 id="cok">{m.home.most}</h2></div>
          <ol className="rank">
            {top.map((t, i) => (
              <li key={t.id}><Link href={`/icerik/${t.slug}`}>
                <b>{i + 1}</b>
                <span className="rank-art">{(t.backdrop ?? t.cover) && <Image src={(t.backdrop ?? t.cover)!} alt="" fill sizes="140px" style={focus(t)} />}</span>
                <span className="rank-txt"><strong>{t.title}</strong><span>{m.kind[t.kind]}, {m.genres[t.genre] ?? t.genre}</span></span>
              </Link></li>
            ))}
          </ol>
        </section>}
        <section className="row wrap" aria-labelledby="uretici">
          <div className="row-head"><h2 id="uretici">{m.home.creators}</h2><Link href="/ureticiler" className="more" aria-label={m.row.all(m.home.creators)}>{m.row.seeAll}</Link></div>
          <ul className="creators">{listCreators(3).map((c) => <CreatorCard key={c.id} c={c} works={listTitles({ creator: c.id, limit: 3 })} following={isFollowing(user?.id, c.id)} />)}</ul>
        </section>
        {!user?.creator_id && (
          <section className="wrap join"><div><h2>{m.home.joinTitle}</h2><p>{m.home.joinText}</p></div><Link href="/studyo" className="btn blue">{m.home.joinCta}</Link></section>
        )}
      </div>
    </>
  );
}
