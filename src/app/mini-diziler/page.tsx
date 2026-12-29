import type { Metadata } from "next";
import { Catalog, type Search } from "@/components/Catalog";
import { getMessages } from "@/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).catalog.mini });
export default function Page({ searchParams }: { searchParams: Search }) {
  return <Catalog kind="mini" search={searchParams} />;
}
