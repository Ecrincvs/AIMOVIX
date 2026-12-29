import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgeButton } from "@/components/AccountForms";
import { Icon } from "@/components/Icon";
import { Player } from "@/components/Player";
import { getMessages } from "@/i18n/server";
import { focus } from "@/lib/focus";
import { currentUser } from "@/lib/auth";
import { DONE, episodeProgress, episodesOf, gate, manages, progressOf, qualities, titleBySlug } from "@/lib/queries";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = titleBySlug((await params).slug, await currentUser());
  return t ? { title: t.title } : {};
}
export default async function Watch({ params, searchParams }: P) {
  const [{ slug }, q, m, user] = await Promise.all([params, searchParams, getMessages(), currentUser()]);
  const t = titleBySlug(slug, user);
  if (!t) notFound();
  const trailer = q.fragman === "1" && !!t.trailer;
  const eps = t.kind === "film" ? [] : episodesOf(t.id, manages(user, t));
  const pr = user ? progressOf(user.profile_id, t.id) : undefined;
  const wanted = Number(q.bolum) || pr?.episode_id;
  const at = trailer ? -1 : Math.max(0, eps.findIndex((e) => e.id === wanted));
  const ep = eps[at] ?? null;
  const src = trailer ? t.trailer : t.kind === "film" ? t.video : ep?.video;
  const g = gate(user, t, ep, trailer);
  const age = t.maturity === "18+" && !manages(user, t) && !(await cookies()).has("aimovix_yas");
  const here = `/izle/${t.slug}${ep ? `?bolum=${ep.id}` : ""}`;
  const back = `/icerik/${t.slug}`;
  if (g !== "ok" || !src || age) {
    const bg = t.backdrop ?? t.cover;
    return (
      <section className="gate">
        {bg && <Image src={bg} alt="" fill sizes="100vw" style={focus(t)} />}
        <Link href={back} className="round gate-back" aria-label={m.watch.back}><Icon name="left" size={24} /></Link>
        <div className="gate-box">
          <h1>{age ? m.watch.ageTitle : g === "login" ? m.watch.loginTitle : g === "plan" ? m.watch.planTitle : t.title}</h1>
          <p>{age ? m.watch.ageText : g === "login" ? m.watch.loginText : g === "plan" ? m.watch.planText : m.watch.missing}</p>
          <div className="actions">
            {age ? <AgeButton /> : <>{g === "login" && <Link href={`/giris?devam=${encodeURIComponent(here)}`} className="btn blue">{m.nav.login}</Link>}
            {g === "plan" && <Link href="/abonelik" className="btn blue">{m.watch.seePlans}</Link>}
            {t.trailer && <Link href={`/izle/${t.slug}?fragman=1`} className="btn ghost">{m.watch.trailer}</Link>}</>}
          </div>
        </div>
      </section>
    );
  }
  const next = eps[at + 1];
  const point = trailer || !user ? undefined : ep ? episodeProgress(user.profile_id, t.id).get(ep.id) : pr;
  const intro = ep?.intro_end ? { start: ep.intro_start ?? 0, end: ep.intro_end } : null;
  return (
    <Player key={src + (ep?.id ?? "")} src={src} poster={t.backdrop} title={t.title} slug={t.slug} episode={ep?.id ?? null} start={point && point.position / point.duration < DONE ? point.position : 0} intro={intro} back={back} track={!trailer} sources={trailer ? [] : qualities(src)} subtitle={trailer ? null : t.kind === "film" ? t.subtitle : ep?.subtitle ?? null} demo={src.startsWith("/clips/")}
      sub={trailer ? m.watch.trailerLabel : ep ? `${m.title.episode(ep.number)}: ${ep.title}` : ""} next={ep && next ? `/izle/${t.slug}?bolum=${next.id}` : null} />
  );
}
