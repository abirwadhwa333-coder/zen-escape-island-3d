export type QualityPreset = 'balanced' | 'ultra';

export type CameraWaypoint =
  | 'overview'
  | 'waterfall'
  | 'treehouse'
  | 'tennis'
  | 'chess'
  | 'pier'
  | 'underwater';

export type InteractionMode = 'none' | 'chess' | 'tennis';

export interface ChessStatus {
  turn: 'white' | 'black';
  selected: string | null;
  inCheck: boolean;
  message: string;
}

export interface TennisStatus {
  playing: boolean;
  rally: number;
}

export interface SceneCallbacks {
  onProgress: (progress: number, label: string) => void;
  onReady: () => void;
  onChessUpdate: (status: ChessStatus) => void;
  onTennisUpdate: (status: TennisStatus) => void;
  onAudioCue: (kind: 'clack' | 'pop') => void;
  onUnderwaterChange: (underwater: boolean) => void;
}
