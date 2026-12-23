import type {TimelineIconType} from '../types/weather';

interface Props {
  type: TimelineIconType;
  color: string;
  size?: number;
}

export function TimelineIcon({type, color, size = 24}: Props) {
  if (type === 'rain') {
    // Chunky pixel teardrop matching 00:03–00:04
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        <path
          d="M5 1h2v1h1v2h1v1h1v4H9v1H8v1H4v-1H3V9H2V5h1V4h1V2h1V1z"
          fill={color}
        />
      </svg>
    );
  }
  if (type === 'moon') {
    // Chunky pixel crescent moon matching 00:06–00:07
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        <path
          d="M4 1h3v1H5v1H4v2H3v3h1v1h1v1h3v-1h1v1H8v1H4v-1H3V9H2V4h1V2h1V1z"
          fill={color}
        />
        <rect x="4" y="2" width="1" height="1" fill={color} />
        <rect x="8" y="8" width="2" height="1" fill={color} />
      </svg>
    );
  }
  if (type === 'cloud') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        <path
          d="M4 3h4v1h1v1h2v4H1V6h1V4h2V3z"
          fill={color}
        />
      </svg>
    );
  }
  if (type === 'snow') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="5" y="1" width="2" height="10" fill={color} />
        <rect x="1" y="5" width="10" height="2" fill={color} />
        <rect x="3" y="3" width="2" height="2" fill={color} />
        <rect x="7" y="3" width="2" height="2" fill={color} />
        <rect x="3" y="7" width="2" height="2" fill={color} />
        <rect x="7" y="7" width="2" height="2" fill={color} />
      </svg>
    );
  }
  // Sun / sunset pixel disc matching 00:00, 00:01, 00:05
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      <path
        d="M4 1h4v1h1v1h1v1h1v4h-1v1H9v1H8v1H4v-1H3V9H2V8H1V4h1V3h1V2h1V1z"
        fill={color}
      />
    </svg>
  );
}
