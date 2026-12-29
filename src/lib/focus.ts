import type { CSSProperties } from "react";

/** Görselin kırpılırken korunacak yatay noktası; geniş ve dar yerleşimler farklı değer kullanır. */
export const focus = (t: { focus_wide: number; focus_tight: number }) => ({ "--fw": `${t.focus_wide}%`, "--ft": `${t.focus_tight}%` }) as CSSProperties;
