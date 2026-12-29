"use client";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useMessages } from "@/i18n/client";
import { changePassword, confirmAge, deleteAccount, markSeen, report, requestReset, resendVerify, resetPassword, saveNews, stopNews, verifyEmail, type FormState } from "@/lib/actions";
import { REASONS } from "@/lib/types";

function Status({ s, ok }: { s: FormState; ok?: string }) {
  const m = useMessages();
  return s.error ? <p className="err" role="alert">{m.errors[s.error]}</p> : s.ok && ok ? <p className="ok" role="status">{ok}</p> : null;
}
const Password = ({ name, label, fresh }: { name: string; label: string; fresh?: boolean }) =>
  <label className="field"><span>{label}</span><input name={name} type="password" required minLength={fresh ? 8 : undefined} maxLength={200} autoComplete={fresh ? "new-password" : "current-password"} /></label>;

export function ForgotForm() {
  const m = useMessages().auth;
  const [s, act, busy] = useActionState(requestReset, {});
  return (
    <form action={act} className="form"><h1>{m.forgotTitle}</h1>
      {s.ok ? <p role="status">{m.sent}</p> : <><p className="dim">{m.forgotText}</p>
        <label className="field"><span>{m.email}</span><input name="email" type="email" autoComplete="email" required /></label><Status s={s} />
        <button className="btn blue wide" disabled={busy}>{m.sendLink}</button></>}
      <Link className="link" href="/giris">{m.login}</Link></form>
  );
}
export function ResetForm({ code, valid }: { code: string; valid: boolean }) {
  const m = useMessages().auth;
  const [s, act, busy] = useActionState(resetPassword, {});
  if (!valid) return <div className="form"><h1>{m.newTitle}</h1><p className="err">{m.linkBad}</p><Link href="/sifremi-unuttum" className="btn blue">{m.linkAgain}</Link></div>;
  return <form action={act} className="form"><h1>{m.newTitle}</h1><input type="hidden" name="kod" value={code} /><Password name="password" label={m.newPassword} fresh /><small>{m.passwordHint}</small><Status s={s} /><button className="btn blue wide" disabled={busy}>{m.savePassword}</button></form>;
}
/** Bağlantıyı e-posta tarayıcıları da açabildiği için işlem ancak düğmeye basınca yapılır. */
export function CodeForm({ code, mode }: { code: string; mode: "verify" | "stop" }) {
  const m = useMessages().auth;
  const [s, act, busy] = useActionState(mode === "verify" ? verifyEmail : stopNews, {});
  return <form action={act} className="form"><h1>{mode === "verify" ? m.verifyTitle : m.stopTitle}</h1><input type="hidden" name="kod" value={code} />
    <Status s={s} ok={mode === "verify" ? m.verified : m.stopped} />
    {s.ok ? <Link href="/" className="btn blue">AIMOVIX</Link> : <button className="btn blue wide" disabled={busy}>{mode === "verify" ? m.verifyCta : m.stopCta}</button>}</form>;
}
export function VerifyNote() {
  const m = useMessages().profile;
  const [s, act, busy] = useActionState(resendVerify, {});
  return <form action={act} className="form"><p>{m.unverified}</p><Status s={s} ok={m.resent} />{!s.ok && <button className="btn ghost sm" disabled={busy}>{m.resend}</button>}</form>;
}
export function NewsToggle({ on }: { on: boolean }) {
  const m = useMessages().profile;
  const [busy, start] = useTransition();
  return <label className="check"><input type="checkbox" checked={on} disabled={busy} onChange={(e) => { const v = e.target.checked; start(() => saveNews(v)); }} /><span>{m.news}</span></label>;
}
export function PasswordForm() {
  const m = useMessages();
  const [s, act, busy] = useActionState(changePassword, {});
  return <form action={act} className="form"><h2>{m.profile.password}</h2><Password name="current" label={m.profile.current} /><Password name="password" label={m.auth.newPassword} fresh /><Status s={s} ok={m.profile.passwordSaved} /><button className="btn solid" disabled={busy}>{m.auth.savePassword}</button></form>;
}
export function DeleteForm() {
  const m = useMessages().profile;
  const [s, act, busy] = useActionState(deleteAccount, {});
  return <details className="more-box"><summary>{m.remove2}</summary><form action={act} className="form" onSubmit={(e) => { if (!confirm(m.removeConfirm)) e.preventDefault(); }}><p className="dim">{m.removeText}</p><Password name="current" label={m.current} /><Status s={s} /><button className="btn ghost danger" disabled={busy}>{m.removeCta}</button></form></details>;
}
export function ReportForm({ slug }: { slug: string }) {
  const m = useMessages().report;
  const [s, act, busy] = useActionState(report, {});
  if (s.ok) return <p className="ok" role="status">{m.done}</p>;
  return <details className="more-box"><summary>{m.open}</summary><form action={act} className="form"><input type="hidden" name="slug" value={slug} />
    <label className="field"><span>{m.reason}</span><select name="reason">{REASONS.map((r) => <option key={r} value={r}>{m.reasons[r]}</option>)}</select></label>
    <label className="field"><span>{m.note}</span><textarea name="note" rows={3} maxLength={500} /></label><Status s={s} /><button className="btn solid" disabled={busy}>{m.send}</button></form></details>;
}
export function AgeButton() {
  const m = useMessages().watch;
  const [busy, start] = useTransition();
  return <button type="button" className="btn blue" disabled={busy} onClick={() => start(() => confirmAge())}>{m.ageOk}</button>;
}
/** Sayfa açılınca haberler okunmuş sayılır; "Yeni" işaretleri bu ziyarette görünür kalır. */
export function MarkSeen({ keys }: { keys: string[] }) {
  const [first] = useState(keys);
  useEffect(() => { if (first.length) void markSeen(first); }, [first]);
  return null;
}
