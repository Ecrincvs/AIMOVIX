import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreatorForm } from "@/components/SimpleForms";
import { getMessages } from "@/i18n/server";
import { adultOnly, currentUser } from "@/lib/auth";
import { creatorOfUser } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).studio.profile });
export default async function CreatorProfile() {
  const [m, user] = await Promise.all([getMessages(), currentUser()]);
  if (!user) redirect("/giris?devam=/studyo/profil");
  adultOnly(user);
  const c = creatorOfUser(user.id);
  if (!c) redirect("/studyo");
  return <div className="wrap page narrow"><h1>{m.studio.profile}</h1><CreatorForm c={c} /></div>;
}
