import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Search } from "@/components/Catalog";
import { SettingsForm } from "@/components/SettingsForm";
import { HBars, sourceRows } from "@/components/Stats";
import { getLocale, getMessages } from "@/i18n/server";
import { adminCreators, adminTitles, auditLog, openReports, overview, waiting } from "@/lib/admin";
import { closeReport, editHero, reviewContent, reviewFlag, setProgram } from "@/lib/admin-actions";
import { currentUser } from "@/lib/auth";
import { focus } from "@/lib/focus";
import { pinnedTitles } from "@/lib/queries";
import { setting, SETTINGS, type SettingKey } from "@/lib/settings";
import { flags, programOpen, scan } from "@/lib/watch";

export const metadata: Metadata = { robots: { index: false } };
const TABS = ["durum", "icerik", "vitrin", "ureticiler", "supheli", "ayarlar", "kayit"] as const;

export default async function Admin({ searchParams }: { searchParams: Search }) {
  const [all, locale, user, q] = await Promise.all([getMessages(), getLocale(), currentUser(), searchParams]);
  if (!user?.admin) notFound();
  const m = all.admin, tab = TABS.find((t) => t === q.bolum) ?? "durum";
  scan(true);
  const num = (n: number) => n.toLocaleString(locale);
  return (
    <div className="wrap page studio">
      <h1>{m.title}</h1>
      <nav className="tabs" aria-label={m.title}>{TABS.map((t) => <Link key={t} href={`/yonetim?bolum=${t}`} aria-current={t === tab ? "page" : undefined}>{m.tabs[t]}</Link>)}</nav>
      {tab === "durum" && <Status />}
      {tab === "icerik" && <Content />}
      {tab === "vitrin" && <HeroPick />}
      {tab === "ureticiler" && <Creators />}
      {tab === "supheli" && <Flags />}
      {tab === "ayarlar" && <SettingsForm items={(Object.keys(SETTINGS) as SettingKey[]).map((key) => ({ key, value: setting(key), ...SETTINGS[key] }))} />}
      {tab === "kayit" && <Audit />}
    </div>
  );

  async function Status() {
    const o = overview();
    const big = (l: string, v: string) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>;
    return <>
      <section><h2>{m.attention}</h2><ul className="todo">
        {o.pending > 0 && <li><Link className="link" href="/yonetim?bolum=icerik">{m.pendingN(o.pending)}</Link></li>}
        {o.reports > 0 && <li><Link className="link" href="/yonetim?bolum=icerik">{m.reportsN(o.reports)}</Link></li>}
        {o.flags > 0 && <li><Link className="link" href="/yonetim?bolum=supheli">{m.openFlags(o.flags)}</Link></li>}
        {o.interested > 0 && <li><Link className="link" href="/yonetim?bolum=ureticiler">{m.interestedN(o.interested)}</Link></li>}
        {!o.flags && !o.interested && !o.pending && !o.reports && <li className="dim">{m.nothing}</li>}</ul></section>
      <section><h2>{m.week}</h2><dl className="totals across">{big(m.weekWatch, all.studio.hours(o.seconds))}{big(m.weekViewers, num(o.viewers))}{big(m.returning, o.returning === null ? "–" : all.studio.percent(o.returning))}{big(m.weekUsers, num(o.newUsers))}</dl><p className="dim note">{m.returningTip}</p></section>
      <div className="two">
        <section><h2>{m.sources}</h2>{o.sources.length ? <HBars rows={await sourceRows(o.sources)} /> : <p className="dim">{m.noWatch}</p>}</section>
        <section><h2>{all.catalog.all}</h2><dl className="totals across">{big(m.users, num(o.users))}{big(m.creators, num(o.creators))}{big(m.works, num(o.works))}</dl></section>
      </div>
    </>;
  }
  function Content() {
    const c = m.content, wait = waiting(), reports = openReports(), find = typeof q.ara === "string" ? q.ara.slice(0, 80) : "", rows = adminTitles(find);
    const decide = (id: number, ep: number, name: string, allow: string | null, deny: string | null) => <form action={reviewContent} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="bolum" value={ep} />
      {deny && <input name="note" maxLength={300} placeholder={m.reason} aria-label={`${m.reason}: ${name}`} />}{allow && <button className="btn ghost sm" name="to" value="ok" aria-label={`${allow}: ${name}`}>{allow}</button>}{deny && <button className="btn ghost sm" name="to" value="blocked" aria-label={`${deny}: ${name}`}>{deny}</button>}</form>;
    return <>
      <section><h2>{c.waiting}</h2>{!wait.length ? <p className="dim">{c.noWaiting}</p> : <ul className="cards">{wait.map((w) => <li key={`${w.id}-${w.episode}`}><div><strong>{w.title}</strong><span>{w.creator}{w.detail && `, ${w.detail}`}</span></div><Link className="link" href={w.episode ? `/izle/${w.slug}?bolum=${w.episode}` : `/icerik/${w.slug}`}>{c.watch}</Link>{decide(w.id, w.episode, w.detail || w.title, c.allow, c.refuse)}</li>)}</ul>}</section>
      <section><h2>{c.reports}</h2>{!reports.length ? <p className="dim">{c.noReports}</p> : <ul className="cards">{reports.map((r) => <li key={r.id}><div><strong>{r.title}</strong><span>{all.report.reasons[r.reason]}, {r.at}</span>{r.note && <p>{r.note}</p>}</div><Link className="link" href={`/icerik/${r.slug}`}>{c.watch}</Link><form action={closeReport}><input type="hidden" name="id" value={r.id} /><button className="btn ghost sm">{c.close}</button></form>{decide(r.title_id, 0, r.title, null, c.block)}</li>)}</ul>}</section>
      <section><h2>{c.all}</h2><form className="inline find" action="/yonetim"><input type="hidden" name="bolum" value="icerik" /><input name="ara" type="search" defaultValue={find} placeholder={c.find} aria-label={c.find} /><button className="btn ghost sm">{all.nav.search}</button></form>
        {!rows.length ? <p className="dim">{c.none}</p> : <ul className="cards">{rows.map((t) => <li key={t.id}><div><strong><Link href={`/icerik/${t.slug}`}>{t.title}</Link></strong><span>{t.creator}, {c.state[t.review]}{t.review_note && `: ${t.review_note}`}</span></div>{decide(t.id, 0, t.title, t.review === "blocked" ? c.unblock : null, t.review === "blocked" ? null : c.block)}</li>)}</ul>}</section>
    </>;
  }
  function HeroPick() {
    const h = m.hero, picked = pinnedTitles(), rest = adminTitles().filter((t) => t.review === "ok" && t.art && !picked.some((p) => p.id === t.id));
    const btn = (id: number, name: string, op: string, label: string) => <form action={editHero}><input type="hidden" name="id" value={id} /><button className="btn ghost sm" name="op" value={op} aria-label={`${label}: ${name}`}>{label}</button></form>;
    return <>
      <p className="dim note">{h.intro}</p>
      {!picked.length ? <p className="empty">{h.auto}</p> : <ol className="cards">{picked.map((t, i) => <li key={t.id}><span className="rank-art"><Image src={(t.backdrop ?? t.cover)!} alt="" fill sizes="140px" style={focus(t)} /></span><div><strong>{t.title}</strong><span>{t.creator_name}</span></div>{i > 0 && btn(t.id, t.title, "up", h.up)}{btn(t.id, t.title, "remove", h.remove)}</li>)}</ol>}
      {picked.length > 4 ? <p className="dim">{h.full}</p> : rest.length > 0 && <form action={editHero} className="inline find"><input type="hidden" name="op" value="add" /><select name="id" aria-label={h.add}>{rest.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select><button className="btn blue sm">{h.addCta}</button></form>}
    </>;
  }
  function Creators() {
    const rows = adminCreators(), open = programOpen();
    if (!rows.length) return <p className="empty">{m.noCreators}</p>;
    const act = (id: number, name: string, to: "approved" | "rejected" | "suspended", label: string) => <button key={to} className="btn ghost sm" name="to" value={to} aria-label={`${label}: ${name}`}>{label}</button>;
    return <>
      {!open && <p className="dim note">{m.closedNote}</p>}
      <div className="table"><table><thead><tr><th scope="col">{m.creator}</th><th scope="col">{m.status}</th><th scope="col" className="num">{all.studio.works}</th><th scope="col" className="num">{all.studio.followers}</th><th scope="col" className="num">{all.studio.watchTime}</th><th scope="col">{m.action}</th></tr></thead>
        <tbody>{rows.map((c) => <tr key={c.id}><th scope="row"><Link href={`/uretici/${c.handle}`}>{c.name}</Link></th><td>{m[c.status ?? "none"]}</td><td className="num">{num(c.works)}</td><td className="num">{num(c.followers)}</td><td className="num">{all.studio.hours(c.seconds)}</td>
          <td><form action={setProgram} className="inline"><input type="hidden" name="id" value={c.id} />
            {(c.status === "approved" || c.status === "interested") && <input name="note" maxLength={300} placeholder={m.reason} aria-label={`${m.reason}: ${c.name}`} />}
            {open && c.status !== "approved" && act(c.id, c.name, "approved", m.approve)}{c.status === "interested" && act(c.id, c.name, "rejected", m.reject)}{c.status === "approved" && act(c.id, c.name, "suspended", m.suspend)}</form></td></tr>)}</tbody></table></div>
    </>;
  }
  function Flags() {
    const rows = flags();
    return <>
      <p className="dim note">{m.flagIntro}</p>{process.env.AIMOVIX_TRUST_PROXY !== "1" && <p className="dim note">{m.ipOff}</p>}
      {!rows.length ? <p className="empty">{m.noFlags}</p> : <div className="table"><table><thead><tr><th scope="col">{m.rule}</th><th scope="col">{m.work}</th><th scope="col">{m.day}</th><th scope="col">{m.amount}</th><th scope="col">{m.action}</th></tr></thead>
        <tbody>{rows.map((f) => <tr key={f.id}><td>{m.rules[f.rule](f.evidence)}</td><td>{f.title ?? "–"}</td><td>{f.day}</td><td>{m.sessions(f.sessions, all.studio.hours(f.seconds))}</td>
          <td>{f.status === "open" ? <form action={reviewFlag} className="inline"><input type="hidden" name="id" value={f.id} /><button className="btn ghost sm" name="karar" value="valid">{m.keep}</button><button className="btn ghost sm" name="karar" value="invalid">{m.drop}</button></form> : m[f.status]}</td></tr>)}</tbody></table></div>}
    </>;
  }
  function Audit() {
    const rows = auditLog();
    const word = (v: string) => ({ none: m.none, interested: m.interested, approved: m.approved, rejected: m.rejected, suspended: m.suspended, valid: m.valid, invalid: m.invalid, open: m.attention, free: m.set.free, plans: m.set.plans, closed: m.set.closed, invite: m.set.invite, on: m.set.on, off: m.set.off, draft: m.set.draft, ready: m.set.ready, ok: m.content.state.ok, pending: m.content.state.pending, blocked: m.content.state.blocked, report: m.log.report, closedReport: m.log.closedReport, heroAdd: m.log.heroAdd, heroUp: m.log.heroUp, heroRemove: m.log.heroRemove })[v] ?? v;
    const target = (r: (typeof rows)[number]) => (r.action === "setting" && r.target in m.set ? m.set[r.target as SettingKey] : r.target);
    return !rows.length ? <p className="empty">{m.log.none}</p> : <div className="table"><table><thead><tr><th scope="col">{m.log.at}</th><th scope="col">{m.log.who}</th><th scope="col">{m.log.what}</th><th scope="col">{m.log.change}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td>{new Date(`${r.at.replace(" ", "T")}Z`).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</td><td>{r.user_name}</td><td>{m.log[r.action]}: {target(r)}</td><td>{r.old ? `${word(r.old)} yerine ${word(r.new)}` : word(r.new)}{r.note && ` (${r.note})`}</td></tr>)}</tbody></table></div>;
  }
}
