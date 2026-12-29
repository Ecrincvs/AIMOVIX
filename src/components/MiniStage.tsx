"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useMessages } from "@/i18n/client";
import { focus } from "@/lib/focus";
import type { Title } from "@/lib/types";

/** Mini diziler tek oturuşta biter: liste toplam süreyi söyler, üzerine gelinen yapım büyük sahnede açılır. */
export function MiniStage({ items }: { items: Title[] }) {
  const m = useMessages().title;
  const [i, setI] = useState(0);
  return (
    <div className="wrap mini">
      <div className="mini-stage" aria-hidden="true">
        {items.map((t, n) => (
          <div key={t.id} className={n === i ? "on" : ""}>
            {(t.backdrop ?? t.cover) && <Image src={(t.backdrop ?? t.cover)!} alt="" fill style={focus(t)} sizes="(max-width: 900px) 100vw, 760px" />}
            <p>{t.tagline}</p>
          </div>
        ))}
      </div>
      <ul className="mini-list">
        {items.map((t, n) => (
          <li key={t.id} className={n === i ? "on" : ""}>
            <Link href={`/icerik/${t.slug}`} onPointerEnter={() => setI(n)} onFocus={() => setI(n)}>
              <span className="mini-thumb">{t.backdrop && <Image src={t.backdrop} alt="" fill style={focus(t)} sizes="120px" />}</span>
              <strong>{t.title}</strong>
              <span>{m.episodeCount(t.episode_count)}, {m.total(t.episode_count * t.duration_min)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
