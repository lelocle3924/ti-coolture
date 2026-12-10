interface ChristmasSleighProps {
  angle: number;
  left: number;
  top: number;
}

function Deer({ centerX }: { centerX: number }) {
  return (
    <g transform={`translate(${centerX} 0)`}>
      <g stroke="#FFF9EF" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">
        <path d="M-4 28-9 21l-5-2M-9 21l1-8-4-5M-9 21l-7-2-4-5" />
        <path d="M4 28l5-7 5-2M9 21l-1-8 4-5M9 21l7-2 4-5" />
      </g>
      <ellipse cx="0" cy="52" rx="8" ry="19" fill="#A96D44" />
      <path
        d="M-5 44c-2-6-3-12-2-18 2-4 12-4 14 0 1 6 0 12-2 18Z"
        fill="#A96D44"
      />
      <path
        d="M-5 30c-3-3-3-8-1-11 2-3 10-3 12 0 2 3 2 8-1 11-2 3-8 3-10 0Z"
        fill="#A96D44"
      />
      <path d="M-5 25-11 22l3 8ZM5 25l6-3-3 8Z" fill="#A96D44" />
      <ellipse cx="0" cy="20" rx="2.5" ry="2" fill="#85512F" />
    </g>
  );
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
        <Deer centerX={45} />
        <Deer centerX={95} />
        <path d="M45 70c2 6 6 10 11 14M95 70c-2 6-6 10-11 14" stroke="#D4A64A" strokeWidth="2" />

          <path
            d="M39 86c6-8 17-12 31-12s25 4 31 12l-5 66c-8 10-17 15-26 18-9-3-18-8-26-18Z"
            fill="#D7193F"
            stroke="#FFF9EF"
            strokeLinejoin="round"
            strokeWidth="2.5"
          />
          <path
            d="M35 91c-5 18-5 48 0 66l8 7M105 91c5 18 5 48 0 66l-8 7"
            stroke="#FFF9EF"
            strokeLinecap="round"
            strokeWidth="3"
          />
          <path d="M41 88h58M43 149h54" stroke="#FFF9EF" strokeOpacity=".75" strokeWidth="2" />

          {/* Santa sits facing the back of the sleigh, with knees bent in front. */}
          <path
            d="M52 104c-5 8-5 22 1 32M88 104c5 8 5 22-1 32"
            stroke="#D4A64A"
            strokeLinecap="round"
            strokeWidth="3"
          />
          <g transform="rotate(180 70 110)">
            <path
              d="M61 126c-5 1-8 6-5 10l5 5 7-7-2-8ZM79 126c5 1 8 6 5 10l-5 5-7-7 2-8Z"
              fill="#8F102F"
              stroke="#FFF9EF"
              strokeWidth="2"
            />
            <path
              d="M60 138h7l-1 7c-1 3-8 2-7-1ZM73 138h7l1 6c1 3-6 4-7 1Z"
              fill="#5B341F"
            />
            <path
              d="M57 110c-5-3-9-5-11-8M83 110c5-3 9-5 11-8"
              stroke="#D7193F"
              strokeLinecap="round"
              strokeWidth="7"
            />
            <path d="M46 102h-3m51 0h3" stroke="#FFF9EF" strokeLinecap="round" strokeWidth="4" />
            <path
              d="M57 110c0-7 5-11 13-11s13 4 13 11v18c-7 5-19 5-26 0Z"
              fill="#D7193F"
              stroke="#FFF9EF"
              strokeWidth="2"
            />
            <path
              d="M58 111c6 4 18 4 24 0"
              stroke="#FFF9EF"
              strokeLinecap="round"
              strokeWidth="5"
            />
            <path d="M59 125h22" stroke="#D4A64A" strokeLinecap="round" strokeWidth="3" />

            <circle cx="70" cy="91" r="12" fill="#F4C99D" />
            <path d="M59 85c1-7 6-12 11-14 7 2 12 7 12 14Z" fill="#D7193F" />
            <path d="M59 85c6 2 16 2 22 0" stroke="#FFF9EF" strokeLinecap="round" strokeWidth="5" />
            <circle cx="70" cy="73" r="3.5" fill="#FFF9EF" />
            <path d="M61 96c2 6 5 10 9 10s7-4 9-10c-5-3-13-3-18 0Z" fill="#FFF9EF" />
            <circle cx="66" cy="90" r="1.3" fill="#12081F" />
            <circle cx="74" cy="90" r="1.3" fill="#12081F" />
            <path d="M68 95c1 1 3 1 4 0" stroke="#D7193F" strokeLinecap="round" strokeWidth="1.5" />
          </g>
      </svg>
    </div>
  );
}
