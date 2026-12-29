import Link from "next/link";
import { getMessages } from "@/i18n/server";

export default async function NotFound() {
  const m = (await getMessages()).notFound;
  return <div className="wrap page narrow"><h1>{m.title}</h1><p className="lead">{m.text}</p><Link href="/" className="btn solid">{m.home}</Link></div>;
}
