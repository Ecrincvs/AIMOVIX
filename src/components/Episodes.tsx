"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/client";
import { addEpisode, deleteEpisode } from "@/lib/actions";
import type { Episode } from "@/lib/types";
import { Icon } from "./Icon";
import { Upload } from "./Upload";

export function Episodes({ id, eps, minutes }: { id: number; eps: Episode[]; minutes: number }) {
  const all = useMessages();
  const m = all.studio.ep;
  const [s, act, pending] = useActionState(addEpisode, {});
  const [busy, setBusy] = useState(0);
  const [round, setRound] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const last = eps[eps.length - 1];
  useEffect(() => { if (s.ok) setRound((n) => n + 1); }, [s]);
  return (
    <section className="form big eps" aria-labelledby="bolumler">
      <h2 id="bolumler">{m.title}</h2>
      {eps.length ? <ol className="episodes edit">{eps.map((e) => (
        <li key={e.id}><span className="ep-no">{e.number}</span><span className="ep-name"><strong>{e.title}</strong><span>{all.title.season(e.season)}, {all.title.minutes(e.duration_min)}{e.video ? "" : `, ${m.noVideo}`}</span></span>
          <button type="button" className="round" aria-label={`${m.delete}: ${e.title}`} title={m.delete} onClick={() => { if (confirm(m.deleteConfirm(e.title))) startTransition(() => deleteEpisode(e.id)); }}><Icon name="close" /></button></li>))}</ol>
        : <p className="dim">{m.none}</p>}
      <form ref={form} key={round} className="ep-form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => act(f)); }}>
        <input type="hidden" name="title_id" value={id} />
        <div className="cols">
          <label className="field w2"><span>{m.name}</span><input name="name" required maxLength={100} /></label>
          <label className="field"><span>{m.season}</span><input name="season" type="number" min={1} max={100} defaultValue={last?.season ?? 1} required /></label>
          <label className="field"><span>{m.number}</span><input name="number" type="number" min={1} max={1000} defaultValue={(last?.number ?? 0) + 1} required /></label>
          <label className="field"><span>{all.studio.form.duration}</span><input name="duration_min" type="number" min={1} max={1000} defaultValue={minutes} required /></label>
        </div>
        <Upload name="video" media="video" label={m.video} hint={all.studio.form.videoHint} onBusy={(d) => setBusy((n) => n + d)} />
        {s.error && <p className="err" role="alert">{all.errors[s.error]}</p>}
        <button className="btn solid" disabled={pending || busy > 0}>{m.add}</button>
      </form>
    </section>
  );
}
