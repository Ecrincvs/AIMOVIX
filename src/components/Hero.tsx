"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMessages } from "@/i18n/client";
import type { Title } from "@/lib/types";
import { Icon } from "./Icon";
import { ListButton } from "./Toggles";
import { focus } from "@/lib/focus";

type Slide = Pick<Title, "id" | "slug" | "title" | "tagline" | "backdrop" | "cover" | "lettering" | "focus_wide" | "focus_tight"> & { saved: boolean };

export function Hero({ slides }: { slides: Slide[] }) {
  const all = useMessages();
  const m = all.title;
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const [seen, setSeen] = useState(1);
  const s = slides[i];
  const show = (n: number) => { setI(n); setSeen((v) => Math.max(v, n + 1)); };

  useEffect(() => {
    if (hold || slides.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => { if (!document.hidden) show((i + 1) % slides.length); }, 9000);
    return () => clearTimeout(t);
  }, [i, hold, slides.length]);

  return (
    <section className="hero" aria-label={all.home.featured} onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      {slides.map((x, n) => (n < seen + 1) && (
        <div className={`hero-art ${n === i ? "on" : ""}`} key={x.id} aria-hidden="true">
          <Image src={(x.backdrop ?? x.cover)!} alt="" fill sizes="100vw" style={focus(x)} preload={n === 0} loading={n === 0 ? undefined : "lazy"} />
        </div>
      ))}
      <div className="wrap hero-in">
        <div className="hero-copy" key={s.id}>
          <h1 className={`lettering l-${s.lettering}`}>{s.title}</h1>
          <p>{s.tagline}</p>
          <div className="actions">
            <Link href={`/izle/${s.slug}`} className="btn solid"><Icon name="play" />{m.play}</Link>
            <ListButton id={s.id} on={s.saved} name={s.title} />
            <Link href={`/icerik/${s.slug}`} className="btn text">{m.details}</Link>
          </div>
        </div>
        {slides.length > 1 && <div className="dots">{slides.map((x, n) => <button type="button" key={x.id} aria-label={x.title} aria-current={n === i} onClick={() => show(n)} />)}</div>}
      </div>
    </section>
  );
}
