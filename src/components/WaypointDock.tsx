import type { CameraWaypoint } from '../types';
import { Icon, type IconName } from './Icons';

interface WaypointDockProps {
  activeWaypoint: CameraWaypoint;
  onSelect: (waypoint: CameraWaypoint) => void;
}

const ITEMS: Array<{
  id: CameraWaypoint;
  label: string;
  icon: IconName;
}> = [
  { id: 'overview', label: 'Overview', icon: 'overview' },
  { id: 'waterfall', label: 'Waterfall & Buddha', icon: 'waterfall' },
  { id: 'treehouse', label: 'Treehouse', icon: 'treehouse' },
  { id: 'tennis', label: 'Table Tennis', icon: 'tennis' },
  { id: 'chess', label: 'Chess Pavilion', icon: 'chess' },
  { id: 'pier', label: 'Beach Pier', icon: 'pier' },
  { id: 'underwater', label: 'Underwater', icon: 'underwater' },
];

export function WaypointDock({ activeWaypoint, onSelect }: WaypointDockProps) {
  return (
    <nav className="dock glass" aria-label="Camera waypoints">
      {ITEMS.map((item) => {
        const active = activeWaypoint === item.id;
        const isUnderwater = item.id === 'underwater';
        const label = isUnderwater && active ? 'Surface' : item.label;
        const icon: IconName = isUnderwater && active ? 'surface' : item.icon;
        return (
          <button
            key={item.id}
            type="button"
            className={`dock-item ${active ? 'dock-item--active' : ''}`}
            onClick={() => onSelect(item.id)}
            aria-pressed={active}
            title={label}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
