"use client";
import { useMessages } from "@/i18n/client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const m = useMessages();
  return <div className="wrap page narrow"><h1>{m.errors.generic}</h1><button type="button" className="btn solid" onClick={reset}>{m.watch.retry}</button></div>;
}
