import type { Metadata } from "next";
import { CreatorCard } from "@/components/Cards";
import type { Search } from "@/components/Catalog";
import { Pager, pageOf, PER_PAGE } from "@/components/Pager";
import { getMessages } from "@/i18n/server";
import { currentUser } from "@/lib/auth";
import { countCreators, isFollowing, listCreators, listTitles } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).creators.title });
export default async function Creators({ searchParams }: { searchParams: Search }) {
  const [m, user, q] = await Promise.all([getMessages(), currentUser(), searchParams]);
  const total = countCreators(user?.kids), page = pageOf(q.sayfa, total);
  return (
    <div className="wrap page">
      <h1>{m.creators.title}</h1>
      <p className="lead">{m.creators.intro}</p>
      <ul className="creators">{listCreators(user?.kids, PER_PAGE, (page - 1) * PER_PAGE).map((c) => <CreatorCard key={c.id} c={c} works={listTitles({ kids: user?.kids, creator: c.id, limit: 3 })} following={isFollowing(user?.id, c.id)} />)}</ul>
      <Pager page={page} total={total} href={(n) => (n > 1 ? `/ureticiler?sayfa=${n}` : "/ureticiler")} />
    </div>
  );
}
