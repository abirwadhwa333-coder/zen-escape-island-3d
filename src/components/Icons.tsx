import type { SVGProps } from 'react';

export type IconName =
  | 'overview'
  | 'waterfall'
  | 'treehouse'
  | 'tennis'
  | 'chess'
  | 'pier'
  | 'underwater'
  | 'surface'
  | 'soundOn'
  | 'soundOff'
  | 'sliders'
  | 'eye'
  | 'eyeOff'
  | 'play'
  | 'pause'
  | 'reset';

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
}

export function Icon({ name, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {name === 'overview' && (
        <>
          <circle cx="17.2" cy="6.8" r="2.1" />
          <path d="M2.5 16.5c2.6-4.2 5.6-5.2 8.2-2.2 2.5-3.5 6.2-3.2 10.8 1.2" />
          <path d="M2.5 19.6c2 1.2 4 1.2 6 0s4-1.2 6 0 4 1.2 6 0" />
        </>
      )}
      {name === 'waterfall' && (
        <>
          <path d="M3.5 20V8.2L8.8 4l5 4.4V20" />
          <path d="M13.8 9.2v10.6" />
          <path d="M17.2 4.6c1.6 2.1 2.7 3.8 2.7 5.4a2.7 2.7 0 0 1-5.4 0c0-1.6 1.1-3.3 2.7-5.4z" />
          <path d="M2.5 20h19" />
        </>
      )}
      {name === 'treehouse' && (
        <>
          <path d="M3.5 11.2 12 4l8.5 7.2" />
          <path d="M5.8 10.2V20h12.4v-9.8" />
          <path d="M9.8 20v-5.2h4.4V20" />
          <path d="M12 4V2.2" />
          <path d="M17.8 14.2c1.5-.4 2.6-1.5 3.2-3" />
        </>
      )}
      {name === 'tennis' && (
        <>
          <circle cx="9.2" cy="9.2" r="5.2" />
          <path d="m13 13 6.8 6.8" />
          <circle cx="18.2" cy="5.8" r="1.5" />
        </>
      )}
      {name === 'chess' && (
        <>
          <path d="M4.2 17.4h15.6l1.1-9.2-4.8 3.8L12 5.2 7.9 12 3.1 8.2l1.1 9.2z" />
          <path d="M5.2 20.2h13.6" />
        </>
      )}
      {name === 'pier' && (
        <>
          <path d="M2.8 9.8h18.4" />
          <path d="M5.2 9.8v5.4M9.4 9.8v5.4M14.6 9.8v5.4M18.8 9.8v5.4" />
          <path d="M2.5 19.2c2 1.1 4 1.1 6 0s4-1.1 6 0 4 1.1 6 0" />
        </>
      )}
      {name === 'underwater' && (
        <>
          <path d="M2.8 11.8c3-4 7.2-4 10.2 0-3 4-7.2 4-10.2 0z" />
          <path d="m13 11.8 5.2-3.2v6.4L13 11.8z" />
          <circle cx="6.4" cy="10.8" r=".7" fill="currentColor" stroke="none" />
          <path d="M2.5 19.2c2 1.1 4 1.1 6 0s4-1.1 6 0 4 1.1 6 0" />
        </>
      )}
      {name === 'surface' && (
        <>
          <path d="M12 19V6" />
          <path d="m7.2 10.6 4.8-4.8 4.8 4.8" />
          <path d="M2.8 20c2 1.1 4 1.1 6 0s4-1.1 6 0 4 1.1 6 0" />
        </>
      )}
      {name === 'soundOn' && (
        <>
          <path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z" />
          <path d="M15.4 9.2a4 4 0 0 1 0 5.6" />
          <path d="M18 6.8a7.4 7.4 0 0 1 0 10.4" />
        </>
      )}
      {name === 'soundOff' && (
        <>
          <path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z" />
          <path d="m15.6 9.4 5 5.2M20.6 9.4l-5 5.2" />
        </>
      )}
      {name === 'sliders' && (
        <>
          <path d="M4 7h7M15 7h5M4 12h3M11 12h9M4 17h10M18 17h2" />
          <circle cx="13" cy="7" r="2" />
          <circle cx="9" cy="12" r="2" />
          <circle cx="16" cy="17" r="2" />
        </>
      )}
      {name === 'eye' && (
        <>
          <path d="M2.6 12s3.4-6 9.4-6 9.4 6 9.4 6-3.4 6-9.4 6-9.4-6-9.4-6z" />
          <circle cx="12" cy="12" r="2.6" />
        </>
      )}
      {name === 'eyeOff' && (
        <>
          <path d="M4 4l16 16" />
          <path d="M9.8 6.4A9.7 9.7 0 0 1 12 6c6 0 9.4 6 9.4 6a17 17 0 0 1-3 3.7" />
          <path d="M6.2 8.2A17.5 17.5 0 0 0 2.6 12s3.4 6 9.4 6c1.3 0 2.5-.3 3.6-.7" />
        </>
      )}
      {name === 'play' && <path d="M8 5.5v13l10.5-6.5L8 5.5z" fill="currentColor" stroke="none" />}
      {name === 'pause' && (
        <>
          <path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth={2.4} />
        </>
      )}
      {name === 'reset' && (
        <>
          <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" />
          <path d="M4.2 4.8v4.4h4.4" />
        </>
      )}
    </svg>
  );
}
