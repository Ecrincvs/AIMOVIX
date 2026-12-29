import type { Metadata } from "next";
import { CreatorCard } from "@/components/Cards";
import { getMessages } from "@/i18n/server";
import { currentUser } from "@/lib/auth";
import { isFollowing, listCreators, listTitles } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).creators.title });
export default async function Creators() {
  const [m, user] = await Promise.all([getMessages(), currentUser()]);
  return (
    <div className="wrap page">
      <h1>{m.creators.title}</h1>
      <p className="lead">{m.creators.intro}</p>
      <ul className="creators">{listCreators().filter((c) => c.title_count > 0).map((c) => <CreatorCard key={c.id} c={c} works={listTitles({ creator: c.id, limit: 3 })} following={isFollowing(user?.id, c.id)} />)}</ul>
    </div>
  );
}
