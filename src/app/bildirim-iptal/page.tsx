import type { Metadata } from "next";
import { StopForm } from "@/components/AccountForms";
import type { Search } from "@/components/Catalog";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  return <div className="wrap page auth"><StopForm code={String((await searchParams).kod ?? "")} /></div>;
}
