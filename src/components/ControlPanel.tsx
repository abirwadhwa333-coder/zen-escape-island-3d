import type { QualityPreset } from '../types';

interface ControlPanelProps {
  timeOfDay: number;
  onTimeChange: (value: number) => void;
  quality: QualityPreset;
  onQualityChange: (quality: QualityPreset) => void;
  audioEnabled: boolean;
  onAudioToggle: () => void;
}

const TIME_STOPS = [
  { value: 0, label: 'Sunrise' },
  { value: 35, label: 'Golden Hour' },
  { value: 68, label: 'Twilight' },
  { value: 100, label: 'Starry Night' },
];

export function timeLabelFor(value: number): string {
  if (value < 18) return 'Sunrise';
  if (value < 52) return 'Golden Hour';
  if (value < 84) return 'Twilight';
  return 'Starry Night';
}

function nearestStop(value: number): number {
  let nearest = TIME_STOPS[0];
  let best = Number.POSITIVE_INFINITY;
  for (const stop of TIME_STOPS) {
    const distance = Math.abs(stop.value - value);
    if (distance < best) {
      best = distance;
      nearest = stop;
    }
  }
  return nearest.value;
}

export function ControlPanel({
  timeOfDay,
  onTimeChange,
  quality,
  onQualityChange,
  audioEnabled,
  onAudioToggle,
}: ControlPanelProps) {
  const activeStop = nearestStop(timeOfDay);

  return (
    <aside className="control-panel glass" aria-label="Environment controls">
      <div className="panel-heading">
        <span className="panel-eyebrow">Atmosphere</span>
        <h2>Shape the moment</h2>
      </div>

      <div className="control-block">
        <div className="control-row">
          <span className="control-label">Time of day</span>
          <span className="control-value">{timeLabelFor(timeOfDay)}</span>
        </div>
        <input
          className="time-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={timeOfDay}
          onChange={(event) => onTimeChange(Number(event.target.value))}
          aria-label="Time of day"
          aria-valuetext={timeLabelFor(timeOfDay)}
        />
        <div className="time-stops">
          {TIME_STOPS.map((stop) => (
            <button
              key={stop.label}
              type="button"
              className={`time-stop ${activeStop === stop.value ? 'time-stop--active' : ''}`}
              onClick={() => onTimeChange(stop.value)}
            >
              {stop.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-divider" />

      <div className="control-row control-row--switch">
        <div>
          <span className="control-label">Soundscape</span>
          <p className="control-note">Ocean, waterfall, birds &amp; soft night crickets</p>
        </div>
        <button
          type="button"
          className={`switch ${audioEnabled ? 'switch--on' : ''}`}
          role="switch"
          aria-checked={audioEnabled}
          aria-label="Toggle soundscape"
          onClick={onAudioToggle}
        >
          <span />
        </button>
      </div>

      <div className="control-divider" />

      <div className="control-block">
        <div className="control-row">
          <span className="control-label">Render quality</span>
          <span className="control-value">{quality === 'ultra' ? 'Ultra' : 'Balanced'}</span>
        </div>
        <div className="segmented" role="group" aria-label="Render quality">
          <button
            type="button"
            className={quality === 'balanced' ? 'segmented--active' : ''}
            onClick={() => onQualityChange('balanced')}
          >
            Balanced
          </button>
          <button
            type="button"
            className={quality === 'ultra' ? 'segmented--active' : ''}
            onClick={() => onQualityChange('ultra')}
          >
            Ultra
          </button>
        </div>
        <p className="control-note">Ultra raises resolution, shadow detail and bloom softness.</p>
      </div>
    </aside>
  );
}
