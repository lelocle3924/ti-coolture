import "./InitialLoadingPage.css";

type InitialLoadingPageProps = {
  phase: "loading" | "leaving";
  progress: number;
};

export default function InitialLoadingPage({ phase, progress }: InitialLoadingPageProps) {
  return (
    <div className="initial-loader" data-phase={phase} role="status" aria-label="Đang tải">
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
          <svg className="initial-loader__boat" viewBox="0 0 120 90" fill="none" aria-hidden="true">
            <g className="initial-loader__boat-waves">
              <path
                d="M7 79c8-4 16-4 24 0s16 4 24 0 16-4 24 0 16 4 24 0 8-2 11 0"
                stroke="var(--color-brand)"
                strokeLinecap="round"
                strokeWidth="2.5"
              />
              <path
                d="M15 87c6-3 12-3 18 0s12 3 18 0 12-3 18 0 12 3 18 0 12-3 18 0"
                stroke="var(--color-wave)"
                strokeLinecap="round"
                strokeWidth="1.8"
              />
            </g>
            <g className="initial-loader__boat-float">
              <path
                d="M10 49q8 5 20 7l10 2h41c20-1 29-8 35-20-2 14-12 23-27 27H41c-14-1-24-6-31-16Z"
                fill="var(--color-wave)"
                stroke="var(--color-paper)"
                strokeLinejoin="round"
                strokeWidth="2"
              />
              <circle cx="39" cy="55" r="3.5" fill="var(--color-ink)" stroke="var(--color-paper)" strokeWidth="1.4" />
              <circle cx="39" cy="55" r="0.8" fill="var(--color-paper)" />
              <path d="M43 57V46l9-7h14l9 7v11" fill="var(--color-wave)" stroke="var(--color-paper)" strokeWidth="1.6" />
              <path d="M86 57V24" stroke="var(--color-paper)" strokeWidth="1.5" />
              <path d="M87 24h17v11H87Z" fill="#da251d" />
              <path
                d="m95.5 26.2.9 2h2.2l-1.8 1.4.7 2.1-2-1.3-2 1.3.7-2.1-1.8-1.4h2.2Z"
                fill="#ff0"
              />
            </g>
          </svg>
        </div>
        <p className="initial-loader__label" aria-hidden="true">loading</p>
      </main>
    </div>
  );
}
