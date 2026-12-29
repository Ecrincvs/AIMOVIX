"use client";
import { startTransition, useActionState, useState } from "react";
import { useMessages } from "@/i18n/client";
import { deleteTitle, saveTitle } from "@/lib/actions";
import { GENRES, KINDS, MATURITY, type Kind, type Title } from "@/lib/types";
import { Upload } from "./Upload";

export function TitleForm({ t, today }: { t?: Title; today: string }) {
  const all = useMessages();
  const m = all.studio.form;
  const [s, act, pending] = useActionState(saveTitle, {});
  const [kind, setKind] = useState<Kind>(t?.kind ?? "film");
  const [busy, setBusy] = useState(0);
  const lock = pending || busy > 0;
  const film = kind === "film";
  const onBusy = (d: number) => setBusy((n) => n + d);
  const canPublish = t || film;
  return (
    // Elle gönderilir ki doğrulama hatasında yazılanlar silinmesin.
    <form className="form big" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter); startTransition(() => act(f)); }}>
      {t && <input type="hidden" name="id" value={t.id} />}
      <fieldset><legend>{m.info}</legend>
        {!t && <div className="field"><span id="tur">{m.kind}</span><div className="seg" role="radiogroup" aria-labelledby="tur">{KINDS.map((k) => <label key={k}><input type="radio" name="kind" value={k} checked={k === kind} onChange={() => setKind(k)} /><span>{all.kind[k]}</span></label>)}</div></div>}
        <label className="field"><span>{m.title}</span><input name="title" defaultValue={t?.title} required maxLength={100} /></label>
        <label className="field"><span>{m.tagline}</span><input name="tagline" defaultValue={t?.tagline} maxLength={140} /></label>
        <label className="field"><span>{m.synopsis}</span><textarea name="synopsis" defaultValue={t?.synopsis} rows={5} maxLength={1200} /></label>
        <div className="cols">
          <label className="field"><span>{m.genre}</span><select name="genre" defaultValue={t?.genre ?? "Dram"}>{GENRES.map((g) => <option key={g} value={g}>{all.genres[g] ?? g}</option>)}</select></label>
          <label className="field"><span>{m.maturity}</span><select name="maturity" defaultValue={t?.maturity}>{MATURITY.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="field"><span>{film ? m.duration : m.durationEp}</span><input name="duration_min" type="number" min={1} max={1000} defaultValue={t?.duration_min} required /></label>
          <label className="field"><span>{m.year}</span><input name="year" type="number" min={1900} max={2100} defaultValue={t?.year ?? today.slice(0, 4)} required /></label>
          <label className="field"><span>{m.country}</span><input name="country" defaultValue={t?.country} maxLength={60} /></label>
        </div>
      </fieldset>
      <fieldset><legend>{m.files}</legend>
        <Upload name="cover" media="image" label={m.cover} hint={m.coverHint} initial={t?.cover ?? ""} ratio="2/3" onBusy={onBusy} />
        <Upload name="backdrop" media="image" label={m.backdrop} hint={m.backdropHint} initial={t?.backdrop ?? ""} ratio="16/9" onBusy={onBusy} />
        <Upload name="trailer" media="video" label={m.trailer} hint={m.videoHint} initial={t?.trailer ?? ""} onBusy={onBusy} />
        {film && <Upload name="video" media="video" label={m.video} hint={m.videoHint} initial={t?.video ?? ""} onBusy={onBusy} />}
        {film && <Upload name="subtitle" media="text" label={m.subtitle} hint={m.subtitleHint} initial={t?.subtitle ?? ""} onBusy={onBusy} />}
      </fieldset>
      <fieldset><legend>{m.release}</legend>
        <label className="field short"><span>{m.publishAt}</span><input name="publish_at" type="date" defaultValue={t?.publish_at ?? today} required /><small>{m.publishHint}</small></label>
        {canPublish && t?.status !== "published" && <label className="check"><input type="checkbox" name="ai" /><span>{m.ai}</span></label>}
        {!canPublish && <p className="dim">{m.afterCreate}</p>}
      </fieldset>
      {s.error && <p className="err" role="alert">{all.errors[s.error]}</p>}
      {s.ok && !pending && <p className="ok" role="status">{m.saved}</p>}
      <div className="actions">
        {t?.status === "published" ? <><button className="btn blue" name="intent" value="save" disabled={lock}>{m.update}</button><button className="btn ghost" name="intent" value="draft" disabled={lock}>{m.unpublish}</button></>
          : <>{canPublish && <button className="btn blue" name="intent" value="publish" disabled={lock}>{m.publish}</button>}<button className={`btn ${canPublish ? "ghost" : "blue"}`} name="intent" value="draft" disabled={lock}>{m.saveDraft}</button></>}
        {t && <button type="button" className="btn text danger" disabled={lock} onClick={() => { if (confirm(m.deleteConfirm)) startTransition(() => deleteTitle(t.id)); }}>{m.delete}</button>}
      </div>
    </form>
  );
}
