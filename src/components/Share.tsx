"use client";
import { useEffect, useState } from "react";
import { useMessages } from "@/i18n/client";
import { captureSource } from "@/lib/source";
import { Icon } from "./Icon";

export function SourceTracker() {
  useEffect(captureSource, []);
  return null;
}
/** Telefonda sistemin paylaşım ekranını açar, desteklenmiyorsa bağlantıyı kopyalar. */
export function ShareButton({ path, title, text }: { path: string; title: string; text: string }) {
  const m = useMessages().title;
  const [note, setNote] = useState("");
  const share = async () => {
    const url = `${location.origin}${path}?kaynak=paylasim`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return void navigator.share({ title, text, url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); setNote(m.copied); } catch { setNote(m.copyFail); }
    setTimeout(() => setNote(""), 2500);
  };
  return <><button type="button" className="btn text" onClick={share}><Icon name="share" />{m.share}</button><span role="status" className="toast">{note}</span></>;
}
