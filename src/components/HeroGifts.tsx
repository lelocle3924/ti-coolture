interface GiftBoxProps {
  boxColor: string;
  lidShadowColor: string;
  ribbonColor: string;
  className?: string;
}

function GiftBox({
  boxColor,
  lidShadowColor,
  ribbonColor,
  className = "",
}: GiftBoxProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Bow loops */}
      <path
        d="M60 28 C48 10, 26 12, 30 26 C33 35, 50 32, 60 28 Z"
        fill={ribbonColor}
      />
      <path
        d="M60 28 C72 10, 94 12, 90 26 C87 35, 70 32, 60 28 Z"
        fill={ribbonColor}
      />
      {/* Bow tails */}
      <path
        d="M55 29 L43 42 L51 43 L60 32 Z"
        fill={ribbonColor}
      />
      <path
        d="M65 29 L77 42 L69 43 L60 32 Z"
        fill={ribbonColor}
      />
      {/* Bow knot */}
      <circle cx="60" cy="29" r="6" fill={ribbonColor} />

      {/* Box body */}
      <rect x="16" y="48" width="88" height="62" rx="6" fill={boxColor} />
      {/* Subtle shadow under lid */}
      <rect x="16" y="48" width="88" height="7" fill={lidShadowColor} />

      {/* Box lid */}
      <rect x="10" y="30" width="100" height="21" rx="5" fill={boxColor} />

      {/* Vertical ribbon */}
      <rect x="52" y="30" width="16" height="80" rx="1" fill={ribbonColor} />
    </svg>
  );
}

/**
 * Three decorative Christmas gift boxes flanking the hero deck across viewports.
 * - Bottom-left: red box with yellow ribbon.
 * - Bottom-right: teal box with white ribbon + smaller yellow box with red ribbon.
 */
export default function HeroGifts() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {/* Left: Red gift box with yellow ribbon */}
      <GiftBox
        boxColor="#EF233C"
        lidShadowColor="#C81E32"
        ribbonColor="#FACC15"
        className="absolute bottom-[4.25rem] left-1.5 w-11 -rotate-[8deg] drop-shadow-[0_6px_12px_rgba(0,0,0,0.22)] sm:bottom-[4.5rem] sm:left-2.5 sm:w-14 md:bottom-[1.5%] md:left-[3%] md:w-[clamp(74px,8.5vw,128px)] md:drop-shadow-[0_8px_16px_rgba(0,0,0,0.22)]"
      />

      {/* Right: Teal gift box with white ribbon + smaller yellow gift box with red ribbon */}
      <div className="absolute bottom-[4.25rem] right-1.5 flex items-end sm:bottom-[4.5rem] sm:right-2.5 md:bottom-[1%] md:right-[1.2%]">
        <GiftBox
          boxColor="#1FD8D5"
          lidShadowColor="#14B8B5"
          ribbonColor="#FFFFFF"
          className="relative z-10 w-11 -rotate-[8deg] drop-shadow-[0_6px_12px_rgba(0,0,0,0.2)] sm:w-14 md:w-[clamp(72px,8.2vw,124px)] md:drop-shadow-[0_8px_16px_rgba(0,0,0,0.2)]"
        />
        <GiftBox
          boxColor="#FACC15"
          lidShadowColor="#EAB308"
          ribbonColor="#EF233C"
          className="relative z-20 -ml-3.5 mb-[-2%] w-7 rotate-[7deg] drop-shadow-[0_4px_10px_rgba(0,0,0,0.22)] sm:-ml-4 sm:w-9 md:-ml-[clamp(22px,2.4vw,36px)] md:w-[clamp(46px,5.2vw,78px)] md:drop-shadow-[0_6px_12px_rgba(0,0,0,0.22)]"
        />
      </div>
    </div>
  );
}
