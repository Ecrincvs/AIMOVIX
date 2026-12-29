"use client";
import { usePathname } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { useMessages } from "@/i18n/client";
import { toggleFollow, toggleLike, toggleList } from "@/lib/actions";
import { Icon, type IconName } from "./Icon";

function useToggle(on: boolean, act: (id: number, next: string) => Promise<boolean>, id: number) {
  const path = usePathname();
  const [pending, start] = useTransition();
  const [state, set] = useOptimistic(on);
  return [state, () => { if (!pending) start(async () => { set(!state); await act(id, path); }); }] as const;
}
export function ListButton({ id, on, name, compact }: { id: number; on: boolean; name: string; compact?: boolean }) {
  const m = useMessages().title;
  const [s, go] = useToggle(on, toggleList, id);
  return compact ? (
    <button type="button" className="round" aria-pressed={s} aria-label={`${m.addList}: ${name}`} title={s ? m.inList : m.addList} onClick={go}><Icon name={s ? "check" : "plus"} /></button>
  ) : (
    <button type="button" className="btn ghost" aria-pressed={s} onClick={go}><Icon name={s ? "check" : "plus"} />{s ? m.inList : m.addList}</button>
  );
}
export function LikeButton({ id, on }: { id: number; on: boolean }) {
  const m = useMessages().title;
  const [s, go] = useToggle(on, toggleLike, id);
  const icon: IconName = s ? "heartFull" : "heart";
  return <button type="button" className="round lg" aria-pressed={s} aria-label={m.like} title={s ? m.liked : m.like} onClick={go}><Icon name={icon} /></button>;
}
export function FollowButton({ id, on, name }: { id: number; on: boolean; name: string }) {
  const m = useMessages().creators;
  const [s, go] = useToggle(on, toggleFollow, id);
  return <button type="button" className={`btn sm follow ${s ? "ghost" : "solid"}`} aria-pressed={s} aria-label={`${m.follow}: ${name}`} onClick={go}>{s ? m.following : m.follow}</button>;
}
