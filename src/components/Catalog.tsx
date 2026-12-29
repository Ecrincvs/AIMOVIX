import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { currentUser } from "@/lib/auth";
import { genresOf, listIds, listTitles, type Sort } from "@/lib/queries";
import { kindPath, type Kind } from "@/lib/types";
import { Poster } from "./Cards";

const SORTS: Sort[] = ["yeni", "populer", "ad"];
export type Search = Promise<Record<string, string | string[] | undefined>>;

export async function Catalog({ kind, search }: { kind: Kind; search: Search }) {
  const [m, user, q] = await Promise.all([getMessages(), currentUser(), search]);
  const genres = genresOf(kind);
  const genre = genres.find((g) => g === q.tur);
  const sort = SORTS.find((s) => s === q.sirala) ?? "yeni";
  const items = listTitles({ kind, genre, sort });
  const saved = listIds(user?.id);
  const url = (g: string | undefined, s: Sort) => {
    const p = new URLSearchParams({ ...(g && { tur: g }), ...(s !== "yeni" && { sirala: s }) }).toString();
    return kindPath[kind] + (p ? `?${p}` : "");
  };
  return (
    <div className="wrap page">
      <h1>{m.catalog[kind]}</h1>
      <div className="filters">
        <nav className="chips" aria-label={m.catalog.genre}>
          <Link href={url(undefined, sort)} aria-current={!genre ? "true" : undefined} scroll={false}>{m.catalog.all}</Link>
          {genres.map((g) => <Link key={g} href={url(g, sort)} aria-current={g === genre ? "true" : undefined} scroll={false}>{m.genres[g] ?? g}</Link>)}
        </nav>
        <nav className="sorts" aria-label={m.catalog.sort}>
          {SORTS.map((s) => <Link key={s} href={url(genre, s)} aria-current={s === sort ? "true" : undefined} scroll={false}>{m.catalog[s]}</Link>)}
        </nav>
      </div>
      {items.length ? <ul className="grid">{items.map((t) => <Poster key={t.id} t={t} saved={saved.has(t.id)} />)}</ul> : <p className="empty">{m.catalog.empty}</p>}
    </div>
  );
}
