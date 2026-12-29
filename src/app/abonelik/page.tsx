import type { Metadata } from "next";
import Link from "next/link";
import type { Search } from "@/components/Catalog";
import { getMessages } from "@/i18n/server";
import { choosePlan } from "@/lib/actions";
import { adultOnly, currentUser } from "@/lib/auth";
import { setting } from "@/lib/settings";
import { PLANS } from "@/lib/types";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).nav.plans });
export default async function Plans({ searchParams }: { searchParams: Search }) {
  const [all, user, q] = await Promise.all([getMessages(), currentUser(), searchParams]);
  adultOnly(user);
  const m = all.plans;
  if (setting("access") === "free") return (
    <div className="wrap page narrow"><h1>{m.freeTitle}</h1><p className="lead">{m.freeIntro}</p><p className="actions gap">{!user && <Link href="/kayit" className="btn blue">{m.freeCta}</Link>}<Link href="/diziler" className="btn ghost">{m.freeBrowse}</Link></p></div>
  );
  const price = { free: m.zero, standard: m.standardPrice, premium: m.premiumPrice }, text = { free: m.freeText, standard: m.standardText, premium: m.premiumText };
  return (
    <div className="wrap page plans-page">
      <h1>{m.title}</h1>
      <p className="lead">{m.intro}</p>
      {q.durum === "guncellendi" && <p className="ok" role="status">{m.changed}</p>}
      <ul className="plans">
        {PLANS.map((p) => (
          <li key={p} className={user?.plan === p ? "on" : ""}>
            <h2>{m[p]}</h2>
            <p>{text[p]}</p>
            <p className="price"><strong>{price[p]}</strong> {m.month}</p>
            {!user ? <Link href="/giris?devam=/abonelik" className="btn ghost">{m.choose(m[p])}</Link> : user.plan === p ? <span className="current">{m.current}</span> :
              <form action={choosePlan}><input type="hidden" name="plan" value={p} /><button className={`btn ${p === "standard" ? "blue" : "ghost"}`}>{m.choose(m[p])}</button></form>}
          </li>
        ))}
      </ul>
      <p className="dim note">{m.note}</p>
    </div>
  );
}
