import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import type { Search } from "@/components/Catalog";
import { getMessages } from "@/i18n/server";
import { currentUser, safeNext } from "@/lib/auth";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).auth.register });
export default async function Page({ searchParams }: { searchParams: Search }) {
  const next = safeNext((await searchParams).devam);
  if (await currentUser()) redirect(next);
  return <div className="wrap page auth"><AuthForm mode="register" next={next} /></div>;
}
