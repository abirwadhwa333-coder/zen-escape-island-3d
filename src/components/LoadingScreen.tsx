interface LoadingScreenProps {
  progress: number;
  label: string;
  done: boolean;
  error: string | null;
}

export function LoadingScreen({ progress, label, done, error }: LoadingScreenProps) {
  return (
    <div
      className={`loading-screen ${done ? 'loading-screen--done' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="loading-orb" aria-hidden="true" />
      <div className="loading-content">
        <p className="loading-kicker">A quiet place, rendered in real time</p>
        <h1 className="loading-title">Zen Escape Island</h1>
        <p className="loading-subtitle">
          Waterfall · Koi Lagoon · Treehouse · Coral Reef
        </p>

        {error ? (
          <div className="loading-error">
            <p>We couldn&apos;t start the 3D island.</p>
            <span>{error}</span>
            <button type="button" onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="loading-bar" aria-hidden="true">
              <div
                className="loading-bar-fill"
                style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
              />
            </div>
            <div className="loading-meta">
              <span>{label}</span>
              <span>{Math.round(progress)}%</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
