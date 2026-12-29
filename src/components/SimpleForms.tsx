"use client";
import { useActionState, useTransition } from "react";
import { useMessages } from "@/i18n/client";
import { joinInterest, removeHistory, saveAccount, saveCreator } from "@/lib/actions";
import type { Creator } from "@/lib/types";
import { Icon } from "./Icon";

export function AccountForm({ name, email }: { name: string; email: string }) {
  const m = useMessages();
  const [s, act, busy] = useActionState(saveAccount, {});
  return (
    <form action={act} className="form">
      <label className="field"><span>{m.auth.name}</span><input name="name" defaultValue={name} key={name} required minLength={2} maxLength={60} autoComplete="name" /></label>
      <label className="field"><span>{m.auth.email}</span><input value={email} readOnly /></label>
      {s.error && <p className="err" role="alert">{m.errors[s.error]}</p>}{s.ok && <p className="ok" role="status">{m.profile.saved}</p>}
      <button className="btn solid" disabled={busy}>{m.profile.save}</button>
    </form>
  );
}
export function InterestButton() {
  const m = useMessages().studio.program;
  const [busy, start] = useTransition();
  return <button type="button" className="btn ghost" disabled={busy} onClick={() => start(() => joinInterest())}>{m.cta}</button>;
}
export function CreatorForm({ c }: { c?: Creator }) {
  const all = useMessages();
  const m = all.studio;
  const [s, act, busy] = useActionState(saveCreator, {});
  return (
    <form action={act} className="form">
      <label className="field"><span>{m.creatorName}</span><input name="name" defaultValue={c?.name} key={c?.name} required minLength={2} maxLength={60} /></label>
      <label className="field"><span>{m.country}</span><input name="country" defaultValue={c?.country} key={`u${c?.country}`} maxLength={60} autoComplete="country-name" /></label>
      <label className="field"><span>{m.bio}</span><textarea name="bio" defaultValue={c?.bio} key={`b${c?.bio}`} rows={4} maxLength={400} /></label>
      {s.error && <p className="err" role="alert">{all.errors[s.error]}</p>}{s.ok && <p className="ok" role="status">{all.profile.saved}</p>}
      <button className="btn blue" disabled={busy}>{c ? all.profile.save : m.create}</button>
    </form>
  );
}
export function HistoryRemove({ id, name }: { id: number | null; name?: string }) {
  const m = useMessages().profile;
  const [busy, start] = useTransition();
  const go = () => start(() => removeHistory(id));
  return id === null ? <button type="button" className="btn text" disabled={busy} onClick={go}>{m.clear}</button>
    : <button type="button" className="round" disabled={busy} aria-label={`${m.remove}: ${name}`} title={m.remove} onClick={go}><Icon name="close" /></button>;
}
