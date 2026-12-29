import type { Metadata } from "next";
import { Faq } from "@/components/Faq";
import { getMessages } from "@/i18n/server";
import { help } from "@/lib/help";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).help.title, alternates: { canonical: "/yardim" } });
export default async function HelpPage() {
  const m = (await getMessages()).help, groups = help();
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: groups.flatMap((g) => g.items).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return (
    <div className="wrap page help">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <h1>{m.title}</h1><p className="lead">{m.intro}</p>
      {groups.map((g) => <section key={g.title}><h2>{g.title}</h2><Faq items={g.items} /></section>)}
    </div>
  );
}
