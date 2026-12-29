"use client";
import { useState } from "react";
import { useMessages } from "@/i18n/client";

/** Günlük değerler: tek seri, çubuk grafik. Çubuğa gelince değer, altında tablo görünümü. */
export function ViewsChart({ data, locale, unit }: { data: { day: string; n: number }[]; locale: string; unit: string }) {
  const m = useMessages().studio;
  const [hot, setHot] = useState<number | null>(null);
  const top = Math.max(4, ...data.map((d) => d.n));
  const max = Math.ceil(top / 4) * 4;
  const fmt = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  return (
    <figure className="chart">
      <div className="plot" onPointerLeave={() => setHot(null)}>
        {[max, max / 2, 0].map((v) => <span key={v} className="gridline" style={{ bottom: `${(v / max) * 100}%` }}>{v.toLocaleString(locale)}</span>)}
        <div className="bars">
          {data.map((d, i) => <div key={d.day} className={hot === i ? "hot" : ""} onPointerEnter={() => setHot(i)}><i style={{ height: `${(d.n / max) * 100}%` }} /></div>)}
        </div>
        {hot !== null && <div className="tip" style={{ left: `${((hot + 0.5) / data.length) * 100}%` }}><strong>{data[hot].n.toLocaleString(locale)}</strong> {unit.toLocaleLowerCase(locale)}, {fmt(data[hot].day)}</div>}
      </div>
      <div className="axis"><span>{fmt(data[0].day)}</span><span>{fmt(data[Math.floor(data.length / 2)].day)}</span><span>{fmt(data[data.length - 1].day)}</span></div>
      <details><summary>{m.showTable}</summary><table><thead><tr><th scope="col">{m.day}</th><th scope="col">{unit}</th></tr></thead><tbody>{data.map((d) => <tr key={d.day}><td>{fmt(d.day)}</td><td>{d.n.toLocaleString(locale)}</td></tr>)}</tbody></table></details>
    </figure>
  );
}
