"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/client";
import { visitSource } from "@/lib/source";
import { Icon } from "./Icon";

const JSON_TYPE = { "Content-Type": "application/json" };

type Props = { src: string; poster: string | null; title: string; sub: string; slug: string; episode: number | null; start: number; next: string | null; back: string; track: boolean; demo: boolean; sources: { height: number; src: string }[]; subtitle: string | null; intro: { start: number; end: number } | null };
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
type CastVideo = HTMLVideoElement & { webkitShowPlaybackTargetPicker?: () => void };
const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0)), h = Math.floor(t / 3600), p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}` : `${Math.floor(t / 60)}:${p(t % 60)}`;
};

export function Player({ src, poster, title, sub, slug, episode, start, next, back, track, demo, sources, subtitle, intro }: Props) {
  const m = useMessages().watch;
  const router = useRouter();
  const v = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [vol, setVol] = useState(1);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [level, setLevel] = useState<number | null>(null);
  const [auto, setAuto] = useState(0);
  const [subs, setSubs] = useState(true);
  const [left, setLeft] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1);
  const [panel, setPanel] = useState(false);
  const [cast, setCast] = useState(false);
  const gear = useRef<HTMLButtonElement>(null);
  const stalls = useRef<number[]>([]);
  const keep = useRef<{ time: number; play: boolean } | null>(null);
  const at = level ?? auto;
  const current = sources[at]?.src ?? src;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sent = useRef(0);
  const played = useRef(0);
  const last = useRef(0);
  const session = useRef<Promise<string | null> | null>(null);

  const save = useCallback(() => {
    const el = v.current;
    if (!track || !el || !(el.duration > 0) || el.currentTime < 3) return;
    sent.current = Date.now();
    const amount = played.current, position = el.currentTime, duration = el.duration;
    played.current = 0;
    void session.current?.then(async (id) => {
      if (!id) return;
      const r = await fetch("/api/ilerleme", { method: "POST", keepalive: true, headers: JSON_TYPE, body: JSON.stringify({ session: id, position, duration, played: amount }) });
      if (r.status === 410) session.current = null;
    }).catch(() => { played.current += amount; });
  }, [track]);
  const begin = useCallback(() => {
    if (!track || session.current) return;
    sent.current = Date.now();
    session.current = fetch("/api/izleme", { method: "POST", headers: JSON_TYPE, body: JSON.stringify({ slug, episode, source: visitSource() }) })
      .then(async (r) => (r.ok ? (await r.json()).id as string : null)).catch(() => null);
  }, [track, slug, episode]);
  const toggle = useCallback(() => {
    const el = v.current!;
    if (el.paused) el.play().catch(() => {}); else el.pause();
  }, []);
  const seek = useCallback((t: number) => {
    const el = v.current!;
    if (!(el.duration > 0)) return;
    el.currentTime = Math.min(Math.max(0, t), el.duration);
    setTime(el.currentTime); setEnded(false); setLeft(null);
  }, []);
  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    // Bölüm değişince tam ekran kapanmasın diye oynatıcı değil sayfa büyütülür.
    else if (document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen();
    else (v.current as unknown as { webkitEnterFullscreen?: () => void })?.webkitEnterFullscreen?.();
  }, []);
  /** Kaliteyi değiştirir, izlenen yeri ve oynatma durumunu korur. */
  const swap = useCallback((change: () => void) => {
    const el = v.current!;
    keep.current ??= { time: el.currentTime, play: !el.paused };
    change();
  }, []);
  const stalled = () => {
    const el = v.current!, now = Date.now();
    if (level !== null || auto >= sources.length - 1 || el.seeking || el.currentTime < 1) return;
    stalls.current = [...stalls.current.filter((t) => now - t < 30000), now];
    if (stalls.current.length >= 2) { stalls.current = []; swap(() => setAuto(auto + 1)); }
  };
  const pace = (n: number) => {
    setSpeed(n);
    try { sessionStorage.setItem("aimovix_hiz", String(n)); } catch { /* depolama kapalı olabilir */ }
  };
  const inIntro = !!intro && time >= intro.start && time < intro.end - 1;
  const skip = useCallback(() => { const t = v.current!.currentTime; if (intro && t >= intro.start && t < intro.end) seek(intro.end); }, [intro, seek]);
  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), 2800);
  }, []);

  useEffect(() => {
    const el = v.current!;
    const ready = () => { setDur(el.duration); if (start > 0 && start < el.duration - 2) el.currentTime = start; };
    if (el.readyState >= 1) ready(); else el.addEventListener("loadedmetadata", ready, { once: true });
    if (el.error) setFailed(true);
    el.play().catch(() => {});
    const fs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fs);
    window.addEventListener("pagehide", save);
    wake();
    return () => { save(); clearTimeout(timer.current); el.removeEventListener("loadedmetadata", ready); document.removeEventListener("fullscreenchange", fs); window.removeEventListener("pagehide", save); };
  }, [start, save, wake]);
  useEffect(() => {
    try { const n = Number(sessionStorage.getItem("aimovix_hiz")); if (SPEEDS.includes(n)) setSpeed(n); } catch { /* depolama kapalı olabilir */ }
    // Televizyona yansıtma yalnızca tarayıcı yakında bir ekran bulursa görünür.
    const el = v.current as CastVideo, air = (e: Event) => setCast((e as Event & { availability?: string }).availability === "available");
    if (el.webkitShowPlaybackTargetPicker) el.addEventListener("webkitplaybacktargetavailabilitychanged", air);
    else el.remote?.watchAvailability(setCast).catch(() => {});
    return () => { el.removeEventListener("webkitplaybacktargetavailabilitychanged", air); el.remote?.cancelWatchAvailability().catch(() => {}); };
  }, []);
  useEffect(() => { const el = v.current!; el.defaultPlaybackRate = speed; el.playbackRate = speed; }, [speed, current]);
  useEffect(() => {
    // Yavaş bağlantıda düşük kaliteyle başlanır.
    const speed = (navigator as unknown as { connection?: { downlink?: number } }).connection?.downlink;
    if (!speed || sources.length < 2) return;
    const need = (h: number) => (h > 720 ? 6 : h > 480 ? 2.5 : 0), i = sources.findIndex((s) => speed >= need(s.height));
    if (i > 0) swap(() => setAuto(i));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const track = v.current?.textTracks[0];
    if (track) track.mode = subs ? "showing" : "hidden";
  }, [subs, subtitle, current]);
  useEffect(() => {
    if (left === null || !next) return;
    if (left === 0) { router.push(next); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left, next, router]);
  useEffect(() => {
    if (!panel) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setPanel(false); gear.current?.focus(); } };
    const out = (e: PointerEvent) => { if (!(e.target as Element).closest(".p-set, .p-gear")) setPanel(false); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", out);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", out); };
  }, [panel]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      wake();
      const tag = (e.target as HTMLElement).tagName;
      if (e.ctrlKey || e.metaKey || e.altKey || tag === "INPUT" || tag === "SELECT") return;
      const el = v.current!;
      if ((e.key === " " && tag !== "BUTTON" && tag !== "A") || e.key === "k") { e.preventDefault(); toggle(); }
      else if (e.key === "ArrowLeft") seek(el.currentTime - 10);
      else if (e.key === "ArrowRight") seek(el.currentTime + 10);
      else if (e.key === "f") fullscreen();
      else if (e.key === "m") el.muted = !el.muted;
      else if (e.key === "s") skip();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [toggle, seek, fullscreen, wake, skip]);

  const silent = muted || vol === 0;
  return (
    <div ref={box} className={`player ${idle && playing && !panel ? "idle" : ""}`} onPointerMove={wake} onPointerDown={wake}>
      <video ref={v} src={current} poster={poster ?? undefined} playsInline preload="auto" onClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType !== "touch") toggle(); }}
        onPlay={(e) => { last.current = e.currentTarget.currentTime; begin(); setPlaying(true); setEnded(false); setLeft(null); }} onWaiting={stalled}
        onLoadedMetadata={(e) => { const k = keep.current, el = e.currentTarget; setDur(el.duration); if (!k) return; keep.current = null; el.currentTime = k.time; last.current = k.time; if (k.play) el.play().catch(() => {}); }} onPause={() => { if (keep.current) return; setPlaying(false); save(); }}
        onTimeUpdate={(e) => { const now = e.currentTarget.currentTime, step = now - last.current; last.current = now; const rate = e.currentTarget.playbackRate || 1; if (step > 0 && step < 1.5 * rate) played.current += step / rate; setTime(now); if (Date.now() - sent.current > 10000) save(); }}
        onVolumeChange={(e) => { setVol(e.currentTarget.volume); setMuted(e.currentTarget.muted); }}
        onEnded={() => { setEnded(true); save(); if (next) setLeft(8); }} onError={() => setFailed(true)}>
        {subtitle && <track kind="subtitles" src={subtitle} srcLang="tr" label={m.subs} default />}
      </video>
      <div className="p-top">
        <button type="button" className="round" aria-label={m.back} onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); router.push(back); }}><Icon name="left" size={24} /></button>
        <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
        {demo && <span className="p-demo">{m.demo}</span>}
      </div>
      {failed ? (
        <div className="p-center" role="alert"><p>{m.error}</p><button type="button" className="btn solid" onClick={() => { setFailed(false); v.current!.load(); v.current!.play().catch(() => {}); }}>{m.retry}</button></div>
      ) : ended ? (
        <div className="p-center">{left !== null && <p role="status" aria-live="off">{m.nextIn(left)}</p>}{next && <Link className="btn solid" href={next}><Icon name="next" />{m.next}</Link>}<button type="button" className="btn ghost" onClick={() => { seek(0); toggle(); }}>{m.replay}</button>{left !== null && <button type="button" className="btn text" onClick={() => setLeft(null)}>{m.stay}</button>}</div>
      ) : !playing && <button type="button" className="p-big" aria-label={m.play} onClick={toggle}><Icon name="play" size={40} /></button>}
      {inIntro && !ended && !failed && <button type="button" className="btn solid p-skip" onClick={skip}>{m.skipIntro}</button>}
      <div className="p-bar">
        <input type="range" className="range" min={0} max={dur || 1} step="any" value={time} aria-label={m.seek} aria-valuetext={`${clock(time)} / ${clock(dur)}`} style={{ "--p": `${dur ? (time / dur) * 100 : 0}%` } as React.CSSProperties}
          onChange={(e) => seek(Number(e.target.value))} />
        {panel && <div className="p-set">
          <label><span>{m.speed}</span><select className="p-speed" value={speed} onChange={(e) => pace(Number(e.target.value))}>{SPEEDS.map((n) => <option key={n} value={n}>{n === 1 ? m.normal : `${n.toLocaleString("tr")}x`}</option>)}</select></label>
          {sources.length > 1 && <label><span>{m.quality}</span><select className="p-quality" value={level ?? "auto"} onChange={(e) => { const x = e.target.value; swap(() => setLevel(x === "auto" ? null : Number(x))); if (sources[x === "auto" ? auto : Number(x)].src === current) keep.current = null; }}>
            <option value="auto">{m.auto}</option>{sources.map((s, i) => <option key={s.height} value={i}>{s.height}p</option>)}</select></label>}
          {cast && <button type="button" onClick={() => { const el = v.current as CastVideo; if (el.webkitShowPlaybackTargetPicker) el.webkitShowPlaybackTargetPicker(); else el.remote.prompt().catch(() => {}); setPanel(false); }}><Icon name="cast" />{m.cast}</button>}
        </div>}
        <div className="p-ctl">
          <button type="button" className="round" aria-label={playing ? m.pause : m.play} onClick={toggle}><Icon name={playing ? "pause" : "play"} size={24} /></button>
          <button type="button" className="round" aria-label={m.rewind} title={m.rewind} onClick={() => seek(v.current!.currentTime - 10)}><Icon name="back10" size={24} /></button>
          <button type="button" className="round" aria-label={m.forward} title={m.forward} onClick={() => seek(v.current!.currentTime + 10)}><Icon name="fwd10" size={24} /></button>
          <button type="button" className="round" aria-label={silent ? m.unmute : m.mute} onClick={() => { const el = v.current!; if (silent) { el.muted = false; if (!el.volume) el.volume = 0.6; } else el.muted = true; }}><Icon name={silent ? "mute" : "vol"} size={24} /></button>
          <input type="range" className="range p-vol" min={0} max={1} step={0.05} value={silent ? 0 : vol} aria-label={m.volume} style={{ "--p": `${(silent ? 0 : vol) * 100}%` } as React.CSSProperties} onChange={(e) => { v.current!.volume = Number(e.target.value); v.current!.muted = false; }} />
          <span className="p-time">{clock(time)} / {clock(dur)}</span>
          {subtitle && <button type="button" className="round" aria-pressed={subs} aria-label={subs ? m.subsOff : m.subsOn} title={subs ? m.subsOff : m.subsOn} onClick={() => setSubs(!subs)}><Icon name="cc" size={24} /></button>}
          <button type="button" ref={gear} className="round p-gear" aria-expanded={panel} aria-label={m.settings} title={m.settings} onClick={() => setPanel(!panel)}><Icon name="gear" size={24} /></button>
          {next && <Link className="round" href={next} aria-label={m.next} title={m.next}><Icon name="next" size={24} /></Link>}
          <button type="button" className="round" aria-label={full ? m.exitFull : m.full} onClick={fullscreen}><Icon name={full ? "exit" : "full"} size={24} /></button>
        </div>
      </div>
    </div>
  );
}
