interface ChristmasSleighProps {
  angle: number;
  left: number;
  top: number;
}

export default function ChristmasSleigh({
  angle,
  left,
  top,
}: ChristmasSleighProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-[1]"
      style={{
        left,
        top,
        width: "clamp(128px, 14vw, 160px)",
        transform: `translate(-50%, -50%) rotate(${angle + 90}deg)`,
        transformOrigin: "center",
      }}
    >
      <svg
        viewBox="0 0 140 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: "block", overflow: "visible" }}
      >
        <style>{`
          @keyframes ti-reindeer-step {
            0%, 100% { transform: rotate(0deg); }
            50% { transform: rotate(12deg); }
          }
          .ti-reindeer-leg {
            transform-box: fill-box;
            transform-origin: 50% 50%;
            animation: ti-reindeer-step 420ms ease-in-out infinite alternate;
          }
          .ti-reindeer-leg:nth-of-type(even) {
            animation-delay: -180ms;
          }
          @media (prefers-reduced-motion: reduce) {
            .ti-reindeer-leg { animation: none; }
          }
        `}</style>

        {/* Top-down reindeer silhouettes, facing the top of the road. */}
        <g stroke="#5B341F" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">
          <path d="M47 29 41 22 36 23M41 22 42 16 38 12M41 22 34 19 31 15" />
          <path d="M93 29 99 22 104 23M99 22 98 16 102 12M99 22 106 19 109 15" />
        </g>

        <g fill="#85512F" stroke="#5B341F" strokeWidth="2">
          <ellipse cx="45" cy="48" rx="12" ry="20" />
          <ellipse cx="45" cy="29" rx="9" ry="9" />
          <path d="M38 32 34 27l-5 3 6 7M52 32l4-5 5 3-6 7" />
          <ellipse cx="42" cy="28" rx="1.8" ry="2.2" fill="#12081F" stroke="none" />
          <ellipse cx="48" cy="28" rx="1.8" ry="2.2" fill="#12081F" stroke="none" />
          <ellipse cx="45" cy="36" rx="2.8" ry="2.3" fill="#D7193F" stroke="none" />
          <path d="M38 45c4-5 10-5 14 0v9c-4 5-10 5-14 0Z" fill="#A96D44" stroke="none" />
          <path d="M42 25c1-1 2-1 3 0" stroke="#FFF9EF" strokeLinecap="round" strokeWidth="1.5" />

          <ellipse cx="95" cy="48" rx="12" ry="20" />
          <ellipse cx="95" cy="29" rx="9" ry="9" />
          <path d="M88 32 84 27l-5 3 6 7M102 32l4-5 5 3-6 7" />
          <ellipse cx="92" cy="28" rx="1.8" ry="2.2" fill="#12081F" stroke="none" />
          <ellipse cx="98" cy="28" rx="1.8" ry="2.2" fill="#12081F" stroke="none" />
          <ellipse cx="95" cy="36" rx="2.8" ry="2.3" fill="#D7193F" stroke="none" />
          <path d="M88 45c4-5 10-5 14 0v9c-4 5-10 5-14 0Z" fill="#A96D44" stroke="none" />
          <path d="M92 25c1-1 2-1 3 0" stroke="#FFF9EF" strokeLinecap="round" strokeWidth="1.5" />
        </g>

        <g className="ti-reindeer-leg" stroke="#5B341F" strokeLinecap="round" strokeWidth="3">
          <path d="M36 43 27 40M54 43l9-3M36 54l-9 4M54 54l9 4" />
        </g>
        <g className="ti-reindeer-leg" stroke="#5B341F" strokeLinecap="round" strokeWidth="3">
          <path d="M86 43 77 40M104 43l9-3M86 54l-9 4M104 54l9 4" />
        </g>

        {/* Reins and a proper two-runner sleigh, viewed from above. */}
        <path d="M45 66 57 84M95 66 83 84" stroke="#D4A64A" strokeWidth="2" />
        <path
          d="M34 79c6-7 20-10 36-10s30 3 36 10l-5 68c-9 9-20 14-31 16-11-2-22-7-31-16Z"
          fill="#D7193F"
          stroke="#8F102F"
          strokeLinejoin="round"
          strokeWidth="2.5"
        />
        <path
          d="M31 83c-5 19-5 54 0 74 1 5 5 7 9 5M109 83c5 19 5 54 0 74-1 5-5 7-9 5"
          stroke="#D7193F"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <path
          d="M31 85c-6-6-7-12-2-16 3-2 7 0 7 4M109 85c6-6 7-12 2-16-3-2-7 0-7 4"
          stroke="#D7193F"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <path d="M37 89h66M39 145h62" stroke="#F4C99D" strokeOpacity=".7" strokeWidth="2" />

        {/* Santa's red coat, face and pointed hat are seen from above. */}
        <path
          d="M52 107c0-12 8-20 18-20s18 8 18 20v38c-10 8-26 8-36 0Z"
          fill="#D7193F"
          stroke="#8F102F"
          strokeWidth="2"
        />
        <path d="M52 139h36" stroke="#FFF9EF" strokeLinecap="round" strokeWidth="5" />
        <path d="M57 123h26" stroke="#D4A64A" strokeLinecap="round" strokeWidth="3" />
        <circle cx="70" cy="100" r="12" fill="#F4C99D" />
        <path d="M58 95c1-11 8-17 18-16l12 6-4 7H69c-4 0-7 2-9 6Z" fill="#D7193F" />
        <path d="M57 94c7 3 18 3 27 0" stroke="#FFF9EF" strokeLinecap="round" strokeWidth="5" />
        <path d="M77 80c4-3 8-1 10 3l-5 2Z" fill="#FFF9EF" />
        <circle cx="84" cy="83" r="4" fill="#FFF9EF" />
        <path d="M60 104c1 10 6 15 10 15s9-5 10-15c-6-4-14-4-20 0Z" fill="#FFF9EF" />
        <path d="M65 108c3 2 7 2 10 0" stroke="#F4C99D" strokeLinecap="round" strokeWidth="1.5" />
        <circle cx="66" cy="99" r="1.4" fill="#12081F" />
        <circle cx="74" cy="99" r="1.4" fill="#12081F" />
      </svg>
    </div>
  );
}
