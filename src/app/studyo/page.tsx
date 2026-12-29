import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { fmtDate } from "@/components/Cards";
import { HBars, sourceRows, TotalsList } from "@/components/Stats";
import { dailyMinutes, programOf, programOpen, secondsByTitle, sources, totals } from "@/lib/watch";
import { CreatorForm, InterestButton } from "@/components/SimpleForms";
import { ViewsChart } from "@/components/ViewsChart";
import { getLocale, getMessages } from "@/i18n/server";
import { adultOnly, currentUser } from "@/lib/auth";
import { creatorOfUser, ownTitles } from "@/lib/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).studio.title });
export default async function Studio() {
  const [all, locale, user] = await Promise.all([getMessages(), getLocale(), currentUser()]);
  if (!user) redirect("/giris?devam=/studyo");
  adultOnly(user);
  const m = all.studio;
  const me = creatorOfUser(user.id);
  if (!me) return <div className="wrap page narrow"><h1>{m.becomeTitle}</h1><p className="lead">{m.becomeText}</p><CreatorForm /></div>;
  const works = ownTitles(user.id), days = dailyMinutes(user.id), sum = totals(user.id), time = secondsByTitle(user.id);
  const from = await sourceRows(sources(user.id)), program = programOf(me.id);
  const today = new Date().toLocaleDateString("sv");
  const rows = await Promise.all(works.map(async (t) => ({ t, date: await fmtDate(t.publish_at, true), state: t.review === "blocked" ? "blocked" as const : t.status === "draft" ? "draft" as const : t.review === "pending" ? "pending" as const : t.publish_at > today ? "scheduled" as const : "live" as const })));
  return (
    <div className="wrap page studio">
      <div className="page-head"><div><h1>{me.name}</h1><p className="links"><Link className="link" href={`/uretici/${me.handle}`}>{m.publicProfile}</Link><Link className="link" href="/studyo/profil">{all.creators.edit}</Link></p></div><Link href="/studyo/yeni" className="btn blue">{m.newTitle}</Link></div>
      {!works.length ? <div className="empty box"><h2>{m.noWorks}</h2><p>{m.noWorksTip}</p><Link href="/studyo/yeni" className="btn blue">{m.newTitle}</Link></div> : <>
        <section aria-labelledby="grafik"><h2 id="grafik">{m.chart}</h2>
          <div className="stats">
            {days.some((d) => d.n) ? <ViewsChart data={days} locale={locale} unit={m.minutes} /> : <p className="empty">{m.noViews}</p>}
            <TotalsList t={sum} followers={me.followers} />
          </div>
        </section>
        <section aria-labelledby="yapimlar"><h2 id="yapimlar">{m.works}</h2>
          <div className="table"><table><thead><tr><th scope="col">{m.work}</th><th scope="col">{m.status}</th><th scope="col">{m.date}</th><th scope="col" className="num">{m.views}</th><th scope="col" className="num">{m.watchTime}</th><th><span className="sr">{m.edit}</span></th></tr></thead>
            <tbody>{rows.map(({ t, date, state }) => <tr key={t.id}><th scope="row"><Link href={`/icerik/${t.slug}`}>{t.title}</Link><span>{all.kind[t.kind]}</span></th><td><span className={`state ${state}`}>{m[state]}</span></td><td>{date}</td><td className="num">{t.views.toLocaleString(locale)}</td><td className="num">{m.hours(time.get(t.id) ?? 0)}</td><td className="num"><span className="inline end"><Link className="link" href={`/studyo/yapim/${t.id}/istatistik`} aria-label={`${m.stats}: ${t.title}`}>{m.stats}</Link><Link className="btn ghost sm" href={`/studyo/yapim/${t.id}`} aria-label={`${m.edit}: ${t.title}`}>{m.edit}</Link></span></td></tr>)}</tbody></table></div>
        </section>
        <div className="two">
          <section aria-labelledby="kaynak"><h2 id="kaynak">{m.sources}</h2>{from.length > 0 && <HBars rows={from} />}<p className="dim">{m.sourceTip("?kaynak=instagram")}</p></section>
          <section className="program" aria-labelledby="program"><h2 id="program">{m.program.title}</h2>
            <p>{program ? m.program[program.status] : programOpen() ? m.program.invite : m.program.closed}</p>{program?.note && <p>{program.note}</p>}{!program && <InterestButton />}</section>
        </div></>}
    </div>
  );
}
