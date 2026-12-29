import type { Metadata } from "next";
import Link from "next/link";
import { CreatorCard, Poster } from "@/components/Cards";
import type { Search } from "@/components/Catalog";
import { SearchField } from "@/components/SearchField";
import { getMessages } from "@/i18n/server";
import { currentUser } from "@/lib/auth";
import { genresOf, isFollowing, listIds, listTitles, searchCreators, similarTitles } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).search.title });
export default async function SearchPage({ searchParams }: { searchParams: Search }) {
  const [m, user, sp] = await Promise.all([getMessages(), currentUser(), searchParams]);
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const kids = user?.kids;
  const exact = q ? listTitles({ kids, q, sort: "populer", limit: 200 }) : [];
  const creators = q ? searchCreators(q, kids) : [];
  const close = q && !exact.length && !creators.length ? similarTitles(q, kids) : [];
  const titles = exact.length ? exact : close;
  const saved = listIds(user?.profile_id);
  const none = q && !titles.length && !creators.length;
  return (
    <div className="wrap page">
      <h1 className="sr">{m.search.title}</h1>
      <SearchField initial={q} />
      <div aria-live="polite">{none ? <p className="empty"><strong>{m.search.none(q)}</strong> {m.search.noneTip}</p> : close.length ? <p className="empty"><strong>{m.search.none(q)}</strong> {m.search.close}</p> : !q && <p className="empty">{m.search.hint}</p>}</div>
      {titles.length > 0 && <section><h2>{m.search.titles}</h2><ul className="grid">{titles.map((t) => <Poster key={t.id} t={t} saved={saved.has(t.id)} />)}</ul></section>}
      {creators.length > 0 && <section><h2>{m.search.creators}</h2><ul className="creators">{creators.map((c) => <CreatorCard key={c.id} c={c} works={listTitles({ kids, creator: c.id, limit: 3 })} following={isFollowing(user?.id, c.id)} />)}</ul></section>}
      {(!q || none) && <section><h2>{m.search.browse}</h2><nav className="chips big" aria-label={m.search.browse}>{genresOf(kids).map((g) => <Link key={g} href={`/ara?q=${encodeURIComponent(g)}`}>{m.genres[g] ?? g}</Link>)}</nav></section>}
    </div>
  );
}
