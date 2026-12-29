import Link from "next/link";
import { getMessages } from "@/i18n/server";

export const PER_PAGE = 48;
/** Adresteki sayfa numarasını sınırlar içinde tutar. */
export const pageOf = (v: unknown, total: number) => Math.min(Math.max(1, Math.floor(Number(v)) || 1), Math.max(1, Math.ceil(total / PER_PAGE)));
export async function Pager({ page, total, href }: { page: number; total: number; href: (p: number) => string }) {
  const m = (await getMessages()).pager, last = Math.ceil(total / PER_PAGE);
  if (last < 2) return null;
  return <nav className="pager" aria-label={m.label}>{page > 1 ? <Link className="btn ghost" rel="prev" href={href(page - 1)}>{m.prev}</Link> : <span />}<span>{m.at(page, last)}</span>{page < last ? <Link className="btn ghost" rel="next" href={href(page + 1)}>{m.next}</Link> : <span />}</nav>;
}
