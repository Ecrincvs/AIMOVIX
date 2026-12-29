import type { Metadata } from "next";
import { ResetForm } from "@/components/AccountForms";
import type { Search } from "@/components/Catalog";
import { checkToken } from "@/lib/tokens";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  const code = String((await searchParams).kod ?? "");
  return <div className="wrap page auth"><ResetForm code={code} valid={!!checkToken(code, "reset")} /></div>;
}
