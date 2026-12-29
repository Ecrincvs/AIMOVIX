"use client";
import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/client";
import { Icon } from "./Icon";

/** Yapım sayfasının arkasında sessiz fragman. Hareket azaltma ya da veri tasarrufu açıksa kendiliğinden başlamaz. */
export function TrailerStage({ src }: { src: string }) {
  const m = useMessages().title;
  const v = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const stopped = useRef(false);
  const play = () => { stopped.current = false; v.current?.play().catch(() => {}); };
  useEffect(() => {
    const el = v.current!, save = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (save || matchMedia("(prefers-reduced-motion: reduce)").matches) stopped.current = true;
    let seen = false;
    const t = setTimeout(() => {
      const io = new IntersectionObserver(([e]) => {
        seen = e.isIntersecting;
        if (!seen) el.pause(); else if (!stopped.current) el.play().catch(() => {});
      }, { threshold: 0.35 });
      io.observe(el);
      off = () => io.disconnect();
    }, 1500);
    let off = () => {};
    return () => { clearTimeout(t); off(); };
  }, []);
  return (
    <>
      <div className={`detail-art detail-vid ${on ? "on" : ""}`} aria-hidden="true">
        <video ref={v} src={src} muted={muted} playsInline preload="none" tabIndex={-1} onPlaying={() => { setOn(true); setPlaying(true); }} onPause={() => setPlaying(false)} onEnded={() => { stopped.current = true; setOn(false); setPlaying(false); }} />
      </div>
      <div className="stage-ctl">
        <button type="button" className="round lg" aria-label={playing ? m.trailerPause : m.trailerPlay} title={playing ? m.trailerPause : m.trailerPlay} onClick={() => { if (playing) { stopped.current = true; v.current?.pause(); } else play(); }}><Icon name={playing ? "pause" : "play"} /></button>
        {on && <button type="button" className="round lg" aria-label={muted ? m.trailerSound : m.trailerMute} title={muted ? m.trailerSound : m.trailerMute} onClick={() => setMuted(!muted)}><Icon name={muted ? "mute" : "vol"} /></button>}
      </div>
    </>
  );
}
