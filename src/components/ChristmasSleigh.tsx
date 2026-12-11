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
      <img
        src="/christmas-traveller.png"
        alt=""
        draggable={false}
        style={{ display: "block", width: "100%", height: "auto" }}
      />
    </div>
  );
}
