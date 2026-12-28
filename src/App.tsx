import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CameraWaypoint,
  ChessStatus,
  QualityPreset,
  TennisStatus,
} from './types';
import { IslandScene } from './scene/IslandScene';
import { Soundscape } from './audio/Soundscape';
import { LoadingScreen } from './components/LoadingScreen';
import { ControlPanel, timeLabelFor } from './components/ControlPanel';
import { WaypointDock } from './components/WaypointDock';
import { Icon } from './components/Icons';

function nightForTime(t: number): number {
  if (t <= 0.35) return (t / 0.35) * 0.05;
  if (t <= 0.68) return 0.05 + ((t - 0.35) / 0.33) * 0.61;
  return 0.66 + ((t - 0.68) / 0.32) * 0.34;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<IslandScene | null>(null);
  const soundscapeRef = useRef<Soundscape | null>(null);
  if (!soundscapeRef.current) {
    soundscapeRef.current = new Soundscape();
  }

  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('Preparing the shore…');
  const [error, setError] = useState<string | null>(null);

  const [activeWaypoint, setActiveWaypoint] = useState<CameraWaypoint>('overview');
  const [timeOfDay, setTimeOfDay] = useState(35);
  const [quality, setQuality] = useState<QualityPreset>('balanced');
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [underwater, setUnderwater] = useState(false);

  const [chessStatus, setChessStatus] = useState<ChessStatus>({
    turn: 'white',
    selected: null,
    inCheck: false,
    message: 'White to move',
  });
  const [tennisStatus, setTennisStatus] = useState<TennisStatus>({
    playing: false,
    rally: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const soundscape = soundscapeRef.current;
    if (!soundscape) return;

    const scene = new IslandScene(
      canvas,
      {
        onProgress: (value, label) => {
          setProgress(value);
          setProgressLabel(label);
        },
        onReady: () => {
          setReady(true);
        },
        onChessUpdate: (status) => {
          setChessStatus(status);
        },
        onTennisUpdate: (status) => {
          setTennisStatus(status);
        },
        onAudioCue: (kind) => {
          if (kind === 'clack') soundscape.playClack();
          else soundscape.playPop();
        },
        onUnderwaterChange: (isUnderwater) => {
          setUnderwater(isUnderwater);
          soundscape.setUnderwater(isUnderwater);
        },
      },
      quality,
    );

    sceneRef.current = scene;
    let cancelled = false;

    scene.init().catch((initError: unknown) => {
      if (cancelled) return;
      console.error(initError);
      setError(
        initError instanceof Error
          ? initError.message
          : 'WebGL could not be initialised on this device.',
      );
    });

    return () => {
      cancelled = true;
      scene.dispose();
      sceneRef.current = null;
      soundscape.dispose();
    };
    // The scene is created once on mount; quality changes are applied through the scene API.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setLoading(false), 950);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (zenMode) setZenMode(false);
      else if (panelOpen) setPanelOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zenMode, panelOpen]);

  const handleWaypoint = useCallback(
    (waypoint: CameraWaypoint) => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (waypoint === 'underwater' && activeWaypoint === 'underwater') {
        scene.goTo('overview');
        setActiveWaypoint('overview');
        return;
      }
      scene.goTo(waypoint);
      setActiveWaypoint(waypoint);
    },
    [activeWaypoint],
  );

  const handleTimeChange = useCallback((value: number) => {
    setTimeOfDay(value);
    sceneRef.current?.setTimeOfDay(value / 100);
    soundscapeRef.current?.setNight(nightForTime(value / 100));
  }, []);

  const handleQualityChange = useCallback((next: QualityPreset) => {
    setQuality(next);
    sceneRef.current?.setQuality(next);
  }, []);

  const handleAudioToggle = useCallback(async () => {
    const soundscape = soundscapeRef.current;
    if (!soundscape) return;
    const enabled = await soundscape.toggle();
    setAudioEnabled(enabled);
    if (enabled) {
      soundscape.setUnderwater(underwater);
      soundscape.setNight(nightForTime(timeOfDay / 100));
    }
  }, [underwater, timeOfDay]);

  const handleTennisToggle = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (activeWaypoint !== 'tennis') {
      scene.goTo('tennis');
      setActiveWaypoint('tennis');
    } else {
      scene.toggleTennis();
    }
  }, [activeWaypoint]);

  const handleResetChess = useCallback(() => {
    sceneRef.current?.resetChess();
  }, []);

  const handleSurface = useCallback(() => {
    sceneRef.current?.goTo('overview');
    setActiveWaypoint('overview');
  }, []);

  const enterZenMode = useCallback(() => {
    setPanelOpen(false);
    setZenMode(true);
  }, []);

  const exitZenMode = useCallback(() => {
    setZenMode(false);
  }, []);

  return (
    <div className={`app ${zenMode ? 'app--zen' : ''}`}>
      <canvas
        ref={canvasRef}
        className="scene-canvas"
        aria-label="Interactive 3D tropical island sanctuary"
      />

      {!zenMode && (
        <>
          <header className="hud-top">
            <div className="brand glass">
              <span className="brand-mark" aria-hidden="true">
                <Icon name="overview" />
              </span>
              <div className="brand-copy">
                <h1>Zen Escape Island</h1>
                <p>A quiet island sanctuary</p>
              </div>
            </div>

            <div className="top-actions">
              <button
                type="button"
                className={`icon-button glass ${audioEnabled ? 'icon-button--active' : ''}`}
                onClick={handleAudioToggle}
                aria-label={audioEnabled ? 'Mute soundscape' : 'Unmute soundscape'}
                aria-pressed={audioEnabled}
                title={audioEnabled ? 'Mute soundscape' : 'Unmute soundscape'}
              >
                <Icon name={audioEnabled ? 'soundOn' : 'soundOff'} />
              </button>
              <button
                type="button"
                className={`icon-button glass ${panelOpen ? 'icon-button--active' : ''}`}
                onClick={() => setPanelOpen((open) => !open)}
                aria-label={panelOpen ? 'Close environment controls' : 'Open environment controls'}
                aria-expanded={panelOpen}
                title="Atmosphere & quality"
              >
                <Icon name="sliders" />
              </button>
              <button
                type="button"
                className="zen-button glass"
                onClick={enterZenMode}
                aria-label="Enter Zen Mode and hide all interface"
                title="Zen Mode — hide all interface"
              >
                <Icon name="eye" />
                <span>Zen Mode</span>
              </button>
            </div>
          </header>

          {panelOpen && (
            <ControlPanel
              timeOfDay={timeOfDay}
              onTimeChange={handleTimeChange}
              quality={quality}
              onQualityChange={handleQualityChange}
              audioEnabled={audioEnabled}
              onAudioToggle={handleAudioToggle}
            />
          )}

          {activeWaypoint === 'tennis' && (
            <div className="context-bar">
              <div className="context-pill glass">
                <span className="context-dot context-dot--tennis" aria-hidden="true" />
                <span>
                  {tennisStatus.playing
                    ? `Gentle rally · ${tennisStatus.rally} returns`
                    : 'Ambient rally paused'}
                </span>
                <button type="button" onClick={handleTennisToggle}>
                  <Icon name={tennisStatus.playing ? 'pause' : 'play'} />
                  {tennisStatus.playing ? 'Pause' : 'Play'}
                </button>
              </div>
              <p className="context-hint">
                Move your pointer to guide the paddle · click for a gentle return
              </p>
            </div>
          )}

          {activeWaypoint === 'chess' && (
            <div className="context-bar">
              <div className="context-pill glass">
                <span
                  className={`turn-dot turn-dot--${chessStatus.turn}`}
                  aria-hidden="true"
                />
                <span>{chessStatus.message}</span>
                <button type="button" onClick={handleResetChess}>
                  <Icon name="reset" />
                  Reset
                </button>
              </div>
              <p className="context-hint">
                Tap a piece, then a glowing square · castling and promotion included
              </p>
            </div>
          )}

          {activeWaypoint === 'underwater' && (
            <div className="context-bar">
              <div className="context-pill glass">
                <span className="context-dot context-dot--underwater" aria-hidden="true" />
                <span>Underwater reef · Snell&apos;s window above</span>
                <button type="button" onClick={handleSurface}>
                  <Icon name="surface" />
                  Surface
                </button>
              </div>
              <p className="context-hint">
                Drag to look up at the shimmering surface · scroll to drift closer
              </p>
            </div>
          )}

          <WaypointDock activeWaypoint={activeWaypoint} onSelect={handleWaypoint} />

          <div className="hint glass" aria-hidden="true">
            Drag to orbit · Scroll to zoom · Right-drag to pan
          </div>
        </>
      )}

      {zenMode && (
        <button
          type="button"
          className="zen-exit glass"
          onClick={exitZenMode}
          aria-label="Exit Zen Mode"
        >
          <Icon name="eyeOff" />
          <span>Exit Zen</span>
        </button>
      )}

      {loading && (
        <LoadingScreen
          progress={progress}
          label={progressLabel}
          done={ready && !error}
          error={error}
        />
      )}
    </div>
  );
}
