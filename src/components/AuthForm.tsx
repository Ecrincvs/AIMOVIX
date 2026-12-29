"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useMessages } from "@/i18n/client";
import { login, register } from "@/lib/actions";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const all = useMessages();
  const m = all.auth;
  const reg = mode === "register";
  const [state, act, busy] = useActionState(reg ? register : login, {});
  const [v, setV] = useState({ name: "", email: "" });
  const [show, setShow] = useState(false);
  const q = next === "/" ? "" : `?devam=${encodeURIComponent(next)}`;
  return (
    <form action={act} className="form">
      <h1>{reg ? m.register : m.login}</h1>
      <input type="hidden" name="next" value={next} />
      {reg && <label className="field"><span>{m.name}</span><input name="name" autoComplete="name" required minLength={2} maxLength={60} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>}
      <label className="field"><span>{m.email}</span><input name="email" type="email" autoComplete="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></label>
      <div className="field"><label htmlFor="sifre">{m.password}</label>
        <div className="pw"><input id="sifre" name="password" type={show ? "text" : "password"} autoComplete={reg ? "new-password" : "current-password"} required minLength={reg ? 8 : undefined} maxLength={200} aria-describedby={reg ? "ipucu" : undefined} />
          <button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? m.hide : m.show}</button></div>
        {reg && <small id="ipucu">{m.passwordHint}</small>}</div>
      {reg && <label className="check"><input type="checkbox" name="terms" required /><span>{m.terms[0]}<Link className="link" href="/yasal/kullanim-sartlari" target="_blank">{m.terms[1]}</Link>{m.terms[2]}</span></label>}
      {reg && <small>{m.kvkk[0]}<Link className="link" href="/yasal/kvkk" target="_blank">{m.kvkk[1]}</Link>{m.kvkk[2]}</small>}
      {state.error && <p className="err" role="alert">{all.errors[state.error]}</p>}
      <button className="btn blue wide" disabled={busy}>{busy ? m.wait : reg ? m.submitRegister : m.submitLogin}</button>
      {!reg && <Link className="link" href="/sifremi-unuttum">{m.forgot}</Link>}
      <p className="dim">{reg ? m.hasAccount : m.noAccount} <Link className="link" href={(reg ? "/giris" : "/kayit") + q}>{reg ? m.login : m.register}</Link></p>
    </form>
  );
}
