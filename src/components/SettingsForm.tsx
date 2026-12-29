"use client";
import { startTransition, useActionState } from "react";
import { useMessages } from "@/i18n/client";
import { saveSettings } from "@/lib/admin-actions";

type Item = { key: "access" | "program" | "view_seconds" | "rewatch_limit" | "flag_hours" | "flag_same_ip" | "flag_new_accounts"; value: string; options?: readonly ("free" | "plans" | "closed" | "invite")[]; min?: number; max?: number };
export function SettingsForm({ items }: { items: Item[] }) {
  const m = useMessages().admin.set;
  const [s, act, busy] = useActionState(saveSettings, {});
  const tip = { access: m.accessTip, program: m.programTip } as Record<string, string>;
  return (
    <form className="form set" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => act(f)); }}>
      {items.filter((i) => i.options).map((i) => <label className="field" key={i.key}><span>{m[i.key]}</span><select name={i.key} defaultValue={i.value}>{i.options!.map((o) => <option key={o} value={o}>{m[o]}</option>)}</select><small>{tip[i.key]}</small></label>)}
      <h2>{m.measure}</h2><p className="dim">{m.measureTip}</p>
      {items.filter((i) => !i.options).map((i) => <label className="field" key={i.key}><span>{m[i.key]}</span><input type="number" name={i.key} defaultValue={i.value} min={i.min} max={i.max} required /></label>)}
      {s.invalid && <p className="err" role="alert">{m.invalid}</p>}{s.ok && !busy && <p className="ok" role="status">{m.saved}</p>}
      <button className="btn blue" disabled={busy}>{m.save}</button>
    </form>
  );
}
