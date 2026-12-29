import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyForm } from "@/components/AccountForms";
import type { Search } from "@/components/Catalog";
import { getMessages } from "@/i18n/server";
import { currentUser, safeNext } from "@/lib/auth";
import { codeWaiting } from "@/lib/tokens";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).auth.verifyTitle, robots: { index: false } });
export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await currentUser(), next = safeNext((await searchParams).devam);
  if (!user) redirect("/giris?devam=/eposta-dogrula");
  return <div className="wrap page auth"><VerifyForm email={user.email} done={!!user.verified} waiting={codeWaiting(user.id, "verify")} next={next} /></div>;
}
