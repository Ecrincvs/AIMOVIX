import type { Metadata } from "next";
import { CodeForm } from "@/components/AccountForms";
import type { Search } from "@/components/Catalog";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  return <div className="wrap page auth"><CodeForm code={String((await searchParams).kod ?? "")} mode="verify" /></div>;
}
