import { createPortal } from "react-dom";
import ChristmasLights from "./ChristmasLights";

export default function FixedChristmasLights() {
  if (typeof document === "undefined") return null;

  return createPortal(
    <div aria-hidden="true" className="christmas-lights-fixed">
      <ChristmasLights />
    </div>,
    document.body,
  );
}
