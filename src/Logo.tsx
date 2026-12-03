const GREEN = "#00a434";
const ORANGE = "#e04a07";

/** Magnifier with the orange flower: the Trail Scanner mark. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 90 90" aria-hidden="true">
      <Mark />
    </svg>
  );
}

function Mark() {
  return (
    <g>
      <line x1="52" y1="54" x2="80" y2="82" stroke={GREEN} strokeWidth="12" strokeLinecap="round" />
      <circle cx="35" cy="36" r="25" fill="none" stroke={GREEN} strokeWidth="10" />
      <g stroke={ORANGE} strokeWidth="9" strokeLinecap="round">
        {[0, 60, 120].map((a) => (
          <line key={a} x1="35" y1="24" x2="35" y2="48" transform={`rotate(${a} 35 36)`} />
        ))}
      </g>
    </g>
  );
}

/** Trail Scanner wordmark. `dark` is for dark backgrounds (white "Trail"). */
export default function Logo({ dark = false, height = 44, className = "" }: { dark?: boolean; height?: number; className?: string }) {
  const trail = (
    <text x="84" y="62" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="66" textLength="164" lengthAdjust="spacingAndGlyphs" fill={dark ? "#ffffff" : "#1c2129"}>
      Trai
    </text>
  );
  const scanner = (
    <text x="4" y="106" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="54" textLength="246" lengthAdjust="spacingAndGlyphs" fill={dark ? "#e4e4e4" : "#d9d9d9"}>
      Scanner
    </text>
  );
  return (
    <svg className={`ts-logo ${className}`} height={height} viewBox="0 0 280 112" role="img" aria-label="Trail Scanner">
      <Mark />
      {dark ? (
        <>
          {trail}
          <rect x="254" y="10" width="17" height="96" fill={GREEN} />
          {scanner}
          <rect x="254" y="92" width="17" height="14" fill={GREEN} />
        </>
      ) : (
        <>
          {scanner}
          {trail}
          <rect x="254" y="10" width="17" height="96" fill={GREEN} />
        </>
      )}
    </svg>
  );
}
