import { getLocale, getMessages } from "@/i18n/server";
import type { Totals } from "@/lib/watch";

export async function HBars({ rows, format }: { rows: { label: string; n: number }[]; format?: (n: number) => string }) {
  const locale = await getLocale(), max = format ? 100 : Math.max(1, ...rows.map((r) => r.n));
  return <ul className="hlist">{rows.map((r) => <li key={r.label}><span>{r.label}</span><span className="hbar"><i style={{ width: `${(r.n / max) * 100}%` }} /></span><b>{format ? format(r.n) : r.n.toLocaleString(locale)}</b></li>)}</ul>;
}
export async function sourceRows(rows: { source: string; viewers: number }[]) {
  const m = (await getMessages()).studio;
  return rows.map((r) => ({ label: r.source === "dogrudan" ? m.direct : r.source === "paylasim" ? m.shared : r.source, n: r.viewers }));
}
export async function TotalsList({ t, followers }: { t: Totals; followers?: number }) {
  const m = (await getMessages()).studio, locale = await getLocale();
  return (
    <dl className="totals">
      <div><dt>{m.watchTime}</dt><dd>{m.hours(t.seconds)}</dd></div>
      <div><dt>{m.viewers}</dt><dd>{t.viewers.toLocaleString(locale)}</dd></div>
      <div><dt>{m.finished}</dt><dd>{t.sessions ? m.percent(Math.round((t.finished / t.sessions) * 100)) : "–"}</dd></div>
      {followers !== undefined && <div><dt>{m.followers}</dt><dd>{followers.toLocaleString(locale)}</dd></div>}
    </dl>
  );
}
