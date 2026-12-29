"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useMessages } from "@/i18n/client";
import { Icon } from "./Icon";

/** Başlık ve yatay kaydırılan içerik şeridi. Oklar yalnızca kaydıracak içerik varsa görünür. */
export function Row({ title, href, children, className = "" }: { title: string; href?: string; children: React.ReactNode; className?: string }) {
  const m = useMessages().row;
  const id = useId();
  const box = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ prev: false, next: false });
  useEffect(() => {
    const el = box.current!;
    const f = () => setEdge({ prev: el.scrollLeft > 8, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 8 });
    f();
    const ro = new ResizeObserver(f);
    ro.observe(el);
    el.addEventListener("scroll", f, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener("scroll", f); };
  }, []);
  const go = (d: number) => box.current!.scrollBy({ left: d * box.current!.clientWidth * 0.85, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return (
    <section className={`row ${className}`} aria-labelledby={id}>
      <div className="wrap row-head">
        <h2 id={id}>{title}</h2>
        {href && <Link href={href} className="more" aria-label={m.all(title)}>{m.seeAll}</Link>}
      </div>
      <div className="row-body">
        <ul className="scroller" ref={box}>{children}</ul>
        {edge.prev && <button type="button" className="arrow prev" aria-label={m.prev} onClick={() => go(-1)}><Icon name="left" /></button>}
        {edge.next && <button type="button" className="arrow next" aria-label={m.next} onClick={() => go(1)}><Icon name="right" /></button>}
      </div>
    </section>
  );
}
