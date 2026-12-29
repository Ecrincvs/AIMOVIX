"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { ErrorCode } from "@/i18n";
import { useMessages } from "@/i18n/client";

const MAX = { text: 2 * 1024 ** 2, image: 10 * 1024 ** 2, video: 2 * 1024 ** 3 };
const ACCEPT = { text: ".srt,.vtt", image: "image/jpeg,image/png,image/webp", video: "video/mp4,video/webm" };

/** Dosyayı seçilir seçilmez yükler; formla yalnızca dosyanın adresi gönderilir. */
export function Upload({ name, media, label, hint, initial = "", ratio, onBusy }: { name: string; media: "image" | "video" | "text"; label: string; hint: string; initial?: string; ratio?: string; onBusy: (d: number) => void }) {
  const all = useMessages();
  const m = all.studio.form;
  const id = useId();
  const [url, setUrl] = useState(initial);
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState<ErrorCode | null>(null);
  const xhr = useRef<XMLHttpRequest>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => xhr.current?.abort(), []);

  const send = (f: File) => {
    setErr(null);
    if (media === "text" ? !/\.(srt|vtt)$/i.test(f.name) : !ACCEPT[media].split(",").includes(f.type)) return setErr("fileType");
    if (f.size > MAX[media]) return setErr("fileSize");
    const x = (xhr.current = new XMLHttpRequest());
    x.open("POST", `/api/yukle?tur=${media}`);
    x.setRequestHeader("Content-Type", media === "text" ? "text/vtt" : f.type);
    x.upload.onprogress = (e) => setPct(Math.floor((e.loaded / e.total) * 100));
    x.onload = () => {
      let r: { url?: string; error?: string } = {};
      try { r = JSON.parse(x.responseText); } catch { /* yanıt okunamadı */ }
      if (x.status === 200 && r.url) setUrl(r.url); else setErr(r.error && r.error in all.errors ? (r.error as ErrorCode) : "upload");
    };
    x.onerror = () => setErr("upload");
    x.onloadend = () => { setPct(null); onBusy(-1); };
    setPct(0); onBusy(1);
    x.send(f);
  };
  return (
    <div className="upload" role="group" aria-labelledby={id}>
      <input type="hidden" name={name} value={url} />
      {media === "image" && <div className="up-prev" style={{ aspectRatio: ratio }}>{url && <img src={url} alt="" />}</div>}
      <div>
        <strong id={id}>{label}</strong>
        <p>{hint}</p>
        {pct !== null ? <div className="up-prog"><span className="bar"><i style={{ transform: `scaleX(${pct / 100})` }} /></span><span role="status">{m.uploading(pct)}</span><button type="button" className="link" onClick={() => xhr.current?.abort()}>{m.cancel}</button></div> : (
          <div className="up-act">
            <button type="button" className="btn ghost sm" aria-describedby={id} onClick={() => input.current!.click()}>{url ? m.replace : m.choose}</button>
            {url && <><span className="ok-t">{m.uploaded}</span><button type="button" className="link" onClick={() => setUrl("")}>{m.removeFile}</button></>}
          </div>
        )}
        {err && <p className="err" role="alert">{all.errors[err]}</p>}
        <input ref={input} type="file" accept={ACCEPT[media]} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) send(f); }} />
      </div>
    </div>
  );
}
