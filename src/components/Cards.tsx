import Image from "next/image";
import Link from "next/link";
import { getLocale, getMessages } from "@/i18n/server";
import { focus } from "@/lib/focus";
import type { Creator, Title } from "@/lib/types";
import { FollowButton, ListButton } from "./Toggles";

export const Art = ({ src, sizes, at }: { src: string | null; sizes: string; at?: Title }) =>
  src ? <Image src={src} alt="" fill sizes={sizes} style={at && focus(at)} /> : <span className="noart" />;

type CardProps = { t: Title; saved: boolean; as?: "li" | "div" };

/** Afiş kartı: ad, afişin üzerinde yapımın kendi yazı karakteriyle durur. */
export async function Poster({ t, saved, as: Tag = "li", wide }: CardProps & { wide?: boolean }) {
  const m = await getMessages();
  const art = wide ? t.backdrop ?? t.cover : t.cover ?? t.backdrop;
  return (
    <Tag className={`card ${wide ? "scene" : "poster"}`}>
      <Link href={`/icerik/${t.slug}`}>
        <span className="art">
          <Art src={art} at={wide ? t : undefined} sizes={wide ? "(max-width: 700px) 70vw, 340px" : "(max-width: 700px) 44vw, 240px"} />
          <span className={`lettering l-${t.lettering}`}>{t.title}</span>
        </span>
        <span className="meta">{m.genres[t.genre] ?? t.genre}<span>{t.kind === "film" ? m.title.minutes(t.duration_min) : m.title.episodeCount(t.episode_count)}</span></span>
      </Link>
      <ListButton id={t.id} on={saved} name={t.title} compact />
    </Tag>
  );
}

export async function fmtDate(d: string, year = false) {
  return new Intl.DateTimeFormat(await getLocale(), { day: "numeric", month: "long", ...(year && { year: "numeric" }), timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
}

/** Yatay sahne; ad ve yayın tarihi görselin altında. */
export async function SceneCard({ t, note, progress, href }: { t: Title; note: string; progress?: number; href?: string }) {
  return (
    <li className="card still">
      <Link href={href ?? `/icerik/${t.slug}`}>
        <span className="art">
          <Art src={t.backdrop ?? t.cover} at={t} sizes="(max-width: 700px) 75vw, 380px" />
          {progress !== undefined && <span className="bar"><i style={{ transform: `scaleX(${progress})` }} /></span>}
        </span>
        <span className="cap"><strong>{t.title}</strong><span>{note}</span></span>
      </Link>
    </li>
  );
}

export async function CreatorCard({ c, works, following }: { c: Creator; works: Title[]; following: boolean }) {
  const m = await getMessages();
  return (
    <li className="creator">
      <Link href={`/uretici/${c.handle}`} className="creator-link">
        <span className={`strip n${Math.min(works.length, 3)}`}>
          {works.slice(0, 3).map((w) => <span className="art" key={w.id}><Art src={w.cover ?? w.backdrop} sizes="(max-width: 700px) 30vw, 150px" /></span>)}
        </span>
        <strong>{c.name}</strong>
        <span className="dim">{c.country ? `${c.country}, ` : ""}{m.creators.works(c.title_count)}</span>
      </Link>
      <FollowButton id={c.id} on={following} name={c.name} />
    </li>
  );
}
