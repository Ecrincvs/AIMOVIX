import Image from "next/image";
import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { focus } from "@/lib/focus";
import { setting } from "@/lib/settings";
import type { Title } from "@/lib/types";

/** Üye olmayanların açılışı: önce AIMOVIX'in ne olduğunu söyler. Görsel, ana sahnenin ilk yapımından gelir. */
export async function Intro({ art }: { art?: Title }) {
  const m = (await getMessages()).intro, src = art && (art.backdrop ?? art.cover);
  return (
    <section className="hero intro">
      {src && <div className="hero-art on" aria-hidden="true"><Image src={src} alt="" fill sizes="100vw" style={focus(art)} preload /></div>}
      <div className="wrap hero-in"><div className="hero-copy">
        <h1>{m.title}</h1><p>{setting("access") === "free" ? m.free : m.plans}</p>
        <div className="actions"><a href="#katalog" className="btn blue">{m.browse}</a><Link href="/kayit" className="btn ghost">{m.join}</Link></div>
        {art && <Link href={`/icerik/${art.slug}`} className="intro-art">{m.scene(art.title)}</Link>}
      </div></div>
    </section>
  );
}
