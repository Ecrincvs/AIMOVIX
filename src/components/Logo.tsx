/** AIMOVIX kelime markası. Referans görselden çizildi; A'nın yatay çizgisinin sağ bölümü ve X mavidir. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 1149 143" role="img" aria-label="AIMOVIX" fill="currentColor">
      <defs>
        <linearGradient id="aimovix-x" x1="975" y1="138" x2="1149" y2="5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0A5CFF" /><stop offset="1" stopColor="#12AEFF" />
        </linearGradient>
      </defs>
      <path d="M0 138 84 5h31l82 133h-30l-21-33H50l-21 33H0Zm64-56h68L98 27 64 82Z" />
      <path d="M219 5h29v133h-29zM286 138V5h27l72 77 74-77h26v133h-29V45l-60 63h-22l-59-63v93zM707 5h31l62 108 64-108h31l-78 131h-33zM918 5h29v133h-29z" />
      <path fillRule="evenodd" d="M607 1c58 0 92 27 92 70.500S665 142 607 142s-93-27-93-70.500S549 1 607 1Zm0 25c-40 0-63 17-63 45.500S567 117 607 117s63-17 63-45.500S647 26 607 26Z" />
      <path fill="#1677FF" d="M106 82h26l14 23H92z" />
      <path fill="url(#aimovix-x)" d="M975 5h37l49 47 52-52h35l-70 70 70 68h-35l-53-50-50 50h-35l68-68z" />
    </svg>
  );
}
