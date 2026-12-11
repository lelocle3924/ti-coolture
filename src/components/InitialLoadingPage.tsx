import "./InitialLoadingPage.css";

type InitialLoadingPageProps = {
  phase: "loading" | "leaving";
  progress: number;
};

export default function InitialLoadingPage({ phase, progress }: InitialLoadingPageProps) {
  return (
    <div className="initial-loader" data-phase={phase} role="status" aria-label="chờ Tí xíu">
      <main className="initial-loader__center">
        <div
          className="initial-loader__vessel"
          role="progressbar"
          aria-label="Tiến trình tải trang"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <svg className="initial-loader__ring" viewBox="0 0 240 240" aria-hidden="true">
            <circle className="initial-loader__ring-track" cx="120" cy="120" r="108" />
            <circle
              className="initial-loader__ring-progress"
              cx="120"
              cy="120"
              r="108"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - progress}
            />
          </svg>
          <svg className="initial-loader__boat-waves" viewBox="0 0 120 14" fill="none" aria-hidden="true">
            <path
              d="M7 4c8-4 16-4 24 0s16 4 24 0 16-4 24 0s16 4 24 0 8-2 11 0"
              stroke="var(--color-brand)"
              strokeLinecap="round"
              strokeWidth="2.5"
            />
            <path
              d="M15 11c6-3 12-3 18 0s12 3 18 0 12-3 18 0 12-3 18 0 12-3 18 0"
              stroke="var(--color-wave)"
              strokeLinecap="round"
              strokeWidth="1.8"
            />
          </svg>
          <img
            className="initial-loader__boat-image initial-loader__boat-float"
            src="/boat-loader.png"
            alt=""
            aria-hidden="true"
            draggable={false}
          />
          <img
            className="initial-loader__boat-image initial-loader__boat-float initial-loader__boat-bow"
            src="/boat-loader.png"
            alt=""
            aria-hidden="true"
            draggable={false}
          />
        </div>
        <p className="initial-loader__label" aria-hidden="true">chờ Tí xíu</p>
      </main>
    </div>
  );
}
