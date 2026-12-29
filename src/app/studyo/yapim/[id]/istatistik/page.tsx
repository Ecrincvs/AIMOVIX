import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { HBars, sourceRows, TotalsList } from "@/components/Stats";
import { ViewsChart } from "@/components/ViewsChart";
import { getLocale, getMessages } from "@/i18n/server";
import { adultOnly, currentUser } from "@/lib/auth";
import { episodesOf, ownTitle } from "@/lib/queries";
import { byEpisode, dailyMinutes, reach, sources, totals } from "@/lib/watch";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).studio.stats });
export default async function TitleStats({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, all, locale, user] = await Promise.all([params, getMessages(), getLocale(), currentUser()]);
  if (!user) redirect("/giris?devam=/studyo");
  adultOnly(user);
  const t = ownTitle(Number(id) || 0, user.id);
  if (!t) notFound();
  const m = all.studio;
  const sum = totals(user.id, t.id), days = dailyMinutes(user.id, t.id), at = reach(user.id, t.id), from = await sourceRows(sources(user.id, t.id));
  const eps = t.kind === "film" ? [] : episodesOf(t.id, true), per = byEpisode(user.id, t.id);
  return (
    <div className="wrap page studio">
      <h1>{t.title}</h1>
      <p className="links"><Link className="link" href="/studyo">{m.title}</Link><Link className="link" href={`/studyo/yapim/${t.id}`}>{m.edit}</Link></p>
      <section aria-labelledby="grafik"><h2 id="grafik">{m.chart}</h2>
        <div className="stats">{days.some((d) => d.n) ? <ViewsChart data={days} locale={locale} unit={m.minutes} /> : <p className="empty">{m.noViews}</p>}<TotalsList t={sum} /></div>
      </section>
      {sum.sessions > 0 && <div className="two">
        <section aria-labelledby="ulasma"><h2 id="ulasma">{m.reach}</h2><p className="dim">{m.reachText}</p><HBars rows={at.map((n, i) => ({ label: `${m.reachPoint} ${m.percent((i + 1) * 10)}`, n }))} format={m.percent} /></section>
        <section aria-labelledby="kaynak"><h2 id="kaynak">{m.sources}</h2><HBars rows={from} /><p className="dim">{m.sourceTip(`/icerik/${t.slug}?kaynak=instagram`)}</p></section>
      </div>}
      {eps.length > 0 && <section aria-labelledby="bolumler"><h2 id="bolumler">{all.title.episodes}</h2><div className="table"><table>
        <thead><tr><th scope="col">{all.title.episodes}</th><th scope="col" className="num">{m.viewers}</th><th scope="col" className="num">{m.watchTime}</th><th scope="col" className="num">{m.finished}</th></tr></thead>
        <tbody>{eps.map((e) => { const s = per.get(e.id); return <tr key={e.id}><td>{e.number}. {e.title}</td><td className="num">{(s?.viewers ?? 0).toLocaleString(locale)}</td><td className="num">{m.hours(s?.seconds ?? 0)}</td><td className="num">{s ? m.percent(Math.round((s.finished / s.sessions) * 100)) : "–"}</td></tr>; })}</tbody>
      </table></div></section>}
    </div>
  );
}
