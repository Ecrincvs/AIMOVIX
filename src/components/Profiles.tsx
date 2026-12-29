"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/client";
import { chooseProfile, deleteProfile, saveProfile } from "@/lib/actions";
import { COLORS, MAX_PROFILES, type Profile } from "@/lib/types";
import { Icon } from "./Icon";

export const initial = (name: string) => [...name][0]?.toLocaleUpperCase("tr") ?? "";
const Face = ({ p }: { p: Profile }) => <span className="face" style={{ background: COLORS[p.color] }} aria-hidden="true">{initial(p.name)}{!!p.pin && <i><Icon name="lock" size={16} /></i>}</span>;

/** "Kim izliyor?" ekranı. PIN'li profil seçilince PIN sorulur. */
export function PickProfile({ list, current, next, canEdit }: { list: Profile[]; current: number; next: string; canEdit: boolean }) {
  const all = useMessages(), m = all.profiles;
  const [s, act, busy] = useActionState(chooseProfile, {});
  const [ask, setAsk] = useState<Profile | null>(null);
  if (ask) return (
    <form action={act} className="form pin"><Face p={ask} /><h1>{m.pinFor(ask.name)}</h1><input type="hidden" name="id" value={ask.id} /><input type="hidden" name="next" value={next} />
      <label className="field"><span>{m.pin}</span><input name="pin" className="code" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" maxLength={4} required autoFocus /></label>
      {s.error && <p className="err" role="alert">{all.errors[s.error]}</p>}<p className="dim">{m.pinForgot}</p>
      <button className="btn blue wide" disabled={busy}>{m.enter}</button><button type="button" className="link" onClick={() => setAsk(null)}>{m.back}</button></form>
  );
  return (
    <div className="who"><h1>{m.who}</h1>
      <ul className="faces">{list.map((p) => (
        <li key={p.id}><form action={act} onSubmit={(e) => { if (p.pin && p.id !== current) { e.preventDefault(); setAsk(p); } }}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="next" value={next} />
          <button disabled={busy} aria-current={p.id === current ? "true" : undefined}><Face p={p} /><strong>{p.name}</strong><span>{p.kids ? m.kidsTag : "\u00a0"}</span></button></form></li>))}</ul>
      {canEdit && <Link href="/profiller?duzenle=1" className="btn ghost">{m.manage}</Link>}
    </div>
  );
}

function ProfileForm({ p, main, current, onDone }: { p?: Profile; main: boolean; current: boolean; onDone: () => void }) {
  const all = useMessages(), m = all.profiles;
  const [s, act, busy] = useActionState(saveProfile, {});
  const [d, del, deleting] = useActionState(deleteProfile, {});
  const [kids, setKids] = useState(!!p?.kids);
  const [color, setColor] = useState(p?.color ?? 0);
  const [name, setName] = useState(p?.name ?? "");
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (s.ok || d.ok) done.current(); }, [s, d]);
  const err = d.error ?? s.error;
  return (
    <form action={act} className="form">
      {p && <input type="hidden" name="id" value={p.id} />}<input type="hidden" name="color" value={color} />
      <label className="field"><span>{m.name}</span><input name="name" required maxLength={30} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
      <div className="field"><span>{m.color}</span><div className="swatches">{COLORS.map((c, i) => <button type="button" key={c} style={{ background: c }} aria-label={m.colors[i]} aria-pressed={i === color} onClick={() => setColor(i)}>{i === color && <Icon name="check" />}</button>)}</div></div>
      {!main && <label className="check"><input type="checkbox" name="kids" checked={kids} onChange={(e) => setKids(e.target.checked)} /><span>{m.kids}</span></label>}
      {!kids && <label className="field"><span>{p?.pin ? m.pinChange : m.pinNew}</span><input name="pin" className="code" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" maxLength={4} /><small>{m.pinTip}</small></label>}
      {!kids && !!p?.pin && <label className="check"><input type="checkbox" name="pin_off" /><span>{m.pinOff}</span></label>}
      {p && !!(p.pin || p.kids) && <label className="field"><span>{m.password}</span><input name="current" type="password" required autoComplete="current-password" maxLength={200} /><small>{m.passwordTip}</small></label>}
      {err && <p className="err" role="alert">{all.errors[err]}</p>}
      <div className="actions"><button className="btn blue" disabled={busy || deleting}>{m.save}</button><button type="button" className="btn text" onClick={onDone}>{m.cancel}</button>
        {p && !main && !current && <button className="btn text danger" formAction={del} disabled={busy || deleting} onClick={(e) => { if (!confirm(m.deleteConfirm(p.name))) e.preventDefault(); }}>{m.delete}</button>}</div>
    </form>
  );
}
export function ManageProfiles({ list, current }: { list: Profile[]; current: number }) {
  const m = useMessages().profiles;
  const [open, setOpen] = useState<number | null>(null);
  const close = () => setOpen(null);
  return (
    <div className="manage"><h1>{m.manage}</h1><p className="lead">{m.intro}</p>
      {list.some((p) => p.kids) && list.some((p) => !p.kids && !p.pin) && <p className="notice">{m.pinAdvice}</p>}
      <ul className="cards">{list.map((p, i) => (
        <li key={p.id}><Face p={p} /><div><strong>{p.name}</strong><span>{i === 0 ? m.main : p.kids ? m.kidsTag : m.adult}{p.pin ? `, ${m.hasPin}` : ""}</span></div>
          <button type="button" className="btn ghost sm" aria-expanded={open === p.id} aria-label={`${m.edit}: ${p.name}`} onClick={() => setOpen(open === p.id ? null : p.id)}>{m.edit}</button>
          {open === p.id && <ProfileForm p={p} main={i === 0} current={p.id === current} onDone={close} />}</li>))}</ul>
      {open === 0 ? <section><h2>{m.add}</h2><ProfileForm main={false} current={false} onDone={close} /></section> : <div className="actions">
        {list.length < MAX_PROFILES ? <button type="button" className="btn ghost" onClick={() => setOpen(0)}>{m.add}</button> : <p className="dim">{m.full(MAX_PROFILES)}</p>}<Link href="/profiller" className="btn solid">{m.done}</Link></div>}
    </div>
  );
}
