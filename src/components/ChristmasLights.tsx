import type { CSSProperties } from "react";
import "./christmas-lights.css";

const BULBS = [
  { x: 0, y: 50, color: "#ff3b63", delay: "-0.2s" },
  { x: 150, y: 54, color: "#30e87d", delay: "-1.1s" },
  { x: 245, y: 58, color: "#31c8ff", delay: "-0.7s" },
  { x: 340, y: 54, color: "#ffe24a", delay: "-1.5s" },
  { x: 435, y: 56, color: "#ff63d8", delay: "-0.4s" },
  { x: 530, y: 58, color: "#ff8a3d", delay: "-1.3s" },
  { x: 625, y: 52, color: "#ff3b63", delay: "-0.9s" },
  { x: 720, y: 54, color: "#30e87d", delay: "-0.1s" },
  { x: 815, y: 58, color: "#31c8ff", delay: "-1.6s" },
  { x: 910, y: 54, color: "#ffe24a", delay: "-0.6s" },
  { x: 1005, y: 56, color: "#ff63d8", delay: "-1.2s" },
  { x: 1100, y: 58, color: "#ff8a3d", delay: "-0.3s" },
  { x: 1195, y: 54, color: "#ff3b63", delay: "-1.4s" },
  { x: 1290, y: 56, color: "#30e87d", delay: "-0.8s" },
  { x: 1385, y: 52, color: "#31c8ff", delay: "-1.7s" },
  { x: 1480, y: 54, color: "#ffe24a", delay: "-0.5s" },
  { x: 1600, y: 58, color: "#ff63d8", delay: "-1.0s" },
] as const;

export default function ChristmasLights() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1600 160"
      preserveAspectRatio="none"
      className="christmas-lights h-full w-full"
    >
      <path
        d="M-30 44 C100 88 190 20 320 56 C470 98 565 18 720 58 C850 92 955 28 1100 60 C1230 90 1360 24 1630 62"
        stroke="#2b2434"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />

      {BULBS.map(({ x, y, color, delay }) => (
        <g
          key={x}
          transform={`translate(${x} ${y})`}
          style={
            {
              "--light-color": color,
              "--light-delay": delay,
            } as CSSProperties
          }
        >
          <path d="M0-14V0" stroke="#2b2434" strokeWidth="4" />
          <rect x="-8" y="-3" width="16" height="12" rx="4" fill="#2b2434" />
          <path
            d="M-13 8C-14 28-7 40 0 43C7 40 14 28 13 8Z"
            fill={color}
            className="christmas-light__bulb"
          />
          <ellipse
            cx="-5"
            cy="20"
            rx="4"
            ry="10"
            fill="#fff"
            opacity=".72"
            className="christmas-light__shine"
          />
        </g>
      ))}
    </svg>
  );
}
