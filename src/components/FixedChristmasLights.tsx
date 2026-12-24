import ChristmasLights from "./ChristmasLights";
import { useAutoHideChrome } from "../lib/useAutoHideChrome";

export default function FixedChristmasLights() {
  const { hidden } = useAutoHideChrome();

  return (
    <div
      id="christmas-lights-root"
      aria-hidden="true"
      className="christmas-lights-fixed transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
      style={{
        transform: hidden ? "translateY(-140%)" : "translateY(0)",
        willChange: "transform",
      }}
    >
      <ChristmasLights />
    </div>
  );
}
