import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TitleForm } from "@/components/TitleForm";
import { getMessages } from "@/i18n/server";
import { adultOnly, currentUser } from "@/lib/auth";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).studio.newTitle });
export default async function NewTitle() {
  const [m, user] = await Promise.all([getMessages(), currentUser()]);
  if (!user) redirect("/giris?devam=/studyo/yeni");
  adultOnly(user);
  if (!user.creator_id) redirect("/studyo");
  return <div className="wrap page mid"><h1>{m.studio.newTitle}</h1><TitleForm today={new Date().toLocaleDateString("sv")} /></div>;
}
