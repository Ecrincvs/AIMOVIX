import { Icon } from "./Icon";

export const Faq = ({ items }: { items: [string, string][] }) =>
  <div className="faq">{items.map(([q, a]) => <details key={q}><summary>{q}<Icon name="down" /></summary><p>{a}</p></details>)}</div>;
