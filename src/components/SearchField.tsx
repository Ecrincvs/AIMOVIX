"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { useMessages } from "@/i18n/client";
import { Icon } from "./Icon";

export function SearchField({ initial }: { initial: string }) {
  const m = useMessages().nav;
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, start] = useTransition();
  const go = (v: string) => start(() => router.replace(v.trim() ? `/ara?q=${encodeURIComponent(v.trim())}` : "/ara", { scroll: false }));
  useEffect(() => { if (document.activeElement !== input.current && input.current) input.current.value = initial; }, [initial]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <form className="bigsearch" role="search" aria-busy={pending} onSubmit={(e) => { e.preventDefault(); clearTimeout(timer.current); go(input.current!.value); }}>
      <Icon name="search" size={26} />
      <input ref={input} name="q" type="search" defaultValue={initial} autoFocus placeholder={m.searchPlaceholder} aria-label={m.searchPlaceholder} autoComplete="off" onChange={(e) => { const v = e.target.value; clearTimeout(timer.current); timer.current = setTimeout(() => go(v), 250); }} />
    </form>
  );
}
