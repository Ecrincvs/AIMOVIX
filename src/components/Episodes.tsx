"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/client";
import { deleteEpisode, saveEpisode } from "@/lib/actions";
import { showClock } from "@/lib/text";
import type { Episode } from "@/lib/types";
import { Icon } from "./Icon";
import { Upload } from "./Upload";

type FormProps = { id: number; ep?: Episode; season: number; number: number; minutes: number; onDone: () => void; onCancel?: () => void };
function EpisodeForm({ id, ep, season, number, minutes, onDone, onCancel }: FormProps) {
  const all = useMessages();
  const m = all.studio.ep, f = all.studio.form;
  const [s, act, pending] = useActionState(saveEpisode, {});
  const [busy, setBusy] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (s.ok) done.current(); }, [s]);
  const onBusy = (d: number) => setBusy((n) => n + d);
  return (
    <form className="ep-form" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); startTransition(() => act(d)); }}>
      <input type="hidden" name="title_id" value={id} />{ep && <input type="hidden" name="id" value={ep.id} />}
      <div className="cols">
        <label className="field w2"><span>{m.name}</span><input name="name" defaultValue={ep?.title} required maxLength={100} /></label>
        <label className="field"><span>{m.season}</span><input name="season" type="number" min={1} max={100} defaultValue={season} required /></label>
        <label className="field"><span>{m.number}</span><input name="number" type="number" min={1} max={1000} defaultValue={number} required /></label>
        <label className="field"><span>{f.duration}</span><input name="duration_min" type="number" min={1} max={1000} defaultValue={minutes} required /></label>
      </div>
      <label className="field"><span>{m.synopsis}</span><textarea name="synopsis" rows={2} maxLength={400} defaultValue={ep?.synopsis} /></label>
      <Upload name="video" media="video" label={m.video} hint={f.videoHint} initial={ep?.video ?? ""} onBusy={onBusy} />
      <Upload name="subtitle" media="text" label={f.subtitle} hint={f.subtitleHint} initial={ep?.subtitle ?? ""} onBusy={onBusy} />
      <input type="hidden" name="still_was" value={ep?.still ?? ""} />
      <Upload name="still" media="image" ratio="16/9" label={m.still} hint={m.stillHint} initial={ep?.still ?? ""} onBusy={onBusy} />
      <div className="field"><span>{m.intro}</span><div className="cols"><label className="field"><small>{m.introStart}</small><input name="intro_start" placeholder="0:00" defaultValue={showClock(ep?.intro_start)} maxLength={8} inputMode="text" /></label><label className="field"><small>{m.introEnd}</small><input name="intro_end" placeholder="1:05" defaultValue={showClock(ep?.intro_end)} maxLength={8} inputMode="text" /></label></div><small>{m.introHint}</small></div>
      {s.error && <p className="err" role="alert">{all.errors[s.error]}</p>}
      <div className="actions"><button className="btn solid" disabled={pending || busy > 0}>{ep ? m.save : m.add}</button>{onCancel && <button type="button" className="btn text" onClick={onCancel}>{m.cancel}</button>}</div>
    </form>
  );
}
export function Episodes({ id, eps, minutes }: { id: number; eps: Episode[]; minutes: number }) {
  const all = useMessages();
  const m = all.studio.ep;
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const last = eps[eps.length - 1];
  return (
    <section className="form big eps" aria-labelledby="bolumler">
      <h2 id="bolumler">{m.title}</h2>
      {eps.length ? <ol className="episodes edit">{eps.map((e) => (
        <li key={e.id} className={open === e.id ? "open" : ""}><span className="ep-no">{e.number}</span><span className="ep-name"><strong>{e.title}</strong><span>{all.title.season(e.season)}, {all.title.minutes(e.duration_min)}{e.video ? "" : `, ${m.noVideo}`}{e.review !== "ok" && `, ${all.title.inReview}`}</span></span>
          <button type="button" className="btn ghost sm" aria-expanded={open === e.id} aria-label={`${m.edit}: ${e.title}`} onClick={() => setOpen(open === e.id ? null : e.id)}>{m.edit}</button>
          <button type="button" className="round" aria-label={`${m.delete}: ${e.title}`} title={m.delete} onClick={() => { if (confirm(m.deleteConfirm(e.title))) startTransition(() => deleteEpisode(e.id)); }}><Icon name="close" /></button>
          {open === e.id && <EpisodeForm id={id} ep={e} season={e.season} number={e.number} minutes={e.duration_min} onDone={() => setOpen(null)} onCancel={() => setOpen(null)} />}</li>))}</ol>
        : <p className="dim">{m.none}</p>}
      <h3>{m.fresh}</h3>
      <EpisodeForm key={round} id={id} season={last?.season ?? 1} number={(last?.number ?? 0) + 1} minutes={minutes} onDone={() => setRound((n) => n + 1)} />
    </section>
  );
}
