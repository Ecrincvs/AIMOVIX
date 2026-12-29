import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { Search } from "@/components/Catalog";
import { ManageProfiles, PickProfile } from "@/components/Profiles";
import { getMessages } from "@/i18n/server";
import { currentUser, safeNext } from "@/lib/auth";
import { profilesOf } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).profiles.title, robots: { index: false } });
export default async function Page({ searchParams }: { searchParams: Search }) {
  const [user, q] = await Promise.all([currentUser(), searchParams]);
  if (!user) redirect("/giris?devam=/profiller");
  const list = profilesOf(user.id);
  return <div className="wrap page">{q.duzenle && !user.kids ? <ManageProfiles list={list} current={user.profile_id} /> : <PickProfile list={list} current={user.profile_id} next={safeNext(q.devam)} canEdit={!user.kids} />}</div>;
}
