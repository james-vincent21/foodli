import type { SVGProps } from "react";

/** App Store app icon: blue gradient tile with the white "A". */
export function AppStoreIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <defs>
        <linearGradient id="app-store-gradient" x1="12" y1="0" x2="12" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#18BFFB" />
          <stop offset="1" stopColor="#2072F3" />
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="5.4" fill="url(#app-store-gradient)" />
      <g stroke="#fff" strokeWidth="1.7" strokeLinecap="round" fill="none">
        <path d="M13.3 5.6 7.9 15" />
        <path d="M10.7 5.6 16.1 15" />
        <path d="M5.6 15h7.3" />
        <path d="M15.4 15h3" />
        <path d="M7.2 16.4 6.5 17.6" />
      </g>
    </svg>
  );
}

/** Google Play logo: the four-colour play triangle. */
export function GooglePlayIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <g strokeLinejoin="round">
        <path d="M4 2.5 13.2 12 4 21.5c-.5-.3-.8-.9-.8-1.6V4.1c0-.7.3-1.3.8-1.6Z" fill="#00C3FF" />
        <path d="M4 2.5c.5-.3 1.2-.3 1.8 0l11.6 6.7L13.2 12 4 2.5Z" fill="#00E676" />
        <path d="M4 21.5c.5.3 1.2.3 1.8 0l11.6-6.7L13.2 12 4 21.5Z" fill="#FF3D57" />
        <path d="m17.4 9.2 3 1.7c.9.5.9 1.7 0 2.2l-3 1.7L13.2 12l4.2-2.8Z" fill="#FFC400" />
      </g>
    </svg>
  );
}
