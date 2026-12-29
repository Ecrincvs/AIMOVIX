/** Tek çizgi kalınlığında, 24'lük ızgarada çizilmiş arayüz simgeleri. */
const P = {
  play: <path d="M7 4.500v15l12.500-7.500z" fill="currentColor" stroke="none" />,
  pause: <path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" fill="currentColor" stroke="none" />,
  plus: <path d="M12 5v14M5 12h14" />, check: <path d="m5 12.500 4.500 4.500L19 7.500" />, close: <path d="m6 6 12 12M18 6 6 18" />,
  search: <><circle cx="11" cy="11" r="6.500" /><path d="m16 16 4.500 4.500" /></>, menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  left: <path d="m14.500 5-7 7 7 7" />, right: <path d="m9.500 5 7 7-7 7" />, down: <path d="m6 9.500 6 6 6-6" />,
  heart: <path d="M12 20S4 15.200 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15.200 12 20 12 20Z" />,
  heartFull: <path fill="currentColor" d="M12 20S4 15.200 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15.200 12 20 12 20Z" />,
  back10: <><path d="M4.500 5v4.500H9" /><path d="M5 9.500a8 8 0 1 1-1 4" /></>, fwd10: <><path d="M19.500 5v4.500H15" /><path d="M19 9.500a8 8 0 1 0 1 4" /></>,
  vol: <><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" /><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" /><path d="m16 9.500 5 5M21 9.500l-5 5" /></>,
  full: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />, exit: <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />,
  share: <><path d="M12 15V4M8 7.500 12 3.500l4 4" /><path d="M6 11H5v9h14v-9h-1" /></>,
  bell: <><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z" /><path d="M10 20.500h4" /></>, cc: <><path d="M3.500 6h17v12h-17z" /><path d="M10.500 10.500a2 2 0 1 0 0 3M17 10.500a2 2 0 1 0 0 3" /></>,
  gear: <><path d="M4 7.500h9M18 7.500h2M4 16.500h2M11 16.500h9" /><circle cx="15.500" cy="7.500" r="2.500" /><circle cx="8.500" cy="16.500" r="2.500" /></>,
  lock: <><path d="M6 11h12v9H6z" /><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3" /></>, cast: <><path d="M4 9V5.500h16v13h-6" /><path d="M4 13a6 6 0 0 1 6 6M4 16.500A2.500 2.500 0 0 1 6.500 19" /></>,
  next: <><path d="M6 5v14l10-7z" fill="currentColor" stroke="none" /><path d="M18.500 5v14" /></>,
  user: <><circle cx="12" cy="8.500" r="3.800" /><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500" /></>,
};
export type IconName = keyof typeof P;
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
);
