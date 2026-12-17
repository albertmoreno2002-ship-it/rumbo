import type { ReactNode, SVGProps } from 'react';

const P: Record<string, ReactNode> = {
  goals: <><path d="M3 20 9.5 8l4 7 2.5-4L21 20z" /><path d="M9.5 8 8 10.5l1.5-.7 1 1" /></>,
  today: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
  recount: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M9 9h6M9 13h6" /></>,
  me: <><circle cx="12" cy="9" r="4" /><path d="M4 21c1.2-4 4-6 8-6s6.800 2 8 6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m4 12.500 5 5L20 6.500" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  flame: <path d="M12 2.500c.8 3.200 5.500 5.600 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 .9-3.400 2.200-4.600.1 1.600.8 2.600 1.800 2.900C9.800 8 10.500 5 12 2.500z" />,
  star: <path d="m12 3 2.700 5.800 6.300.7-4.700 4.300 1.300 6.200L12 16.800 6.400 20l1.300-6.200L3 9.500l6.300-.7z" />,
  dumbbell: <><rect x="4.500" y="6.500" width="3" height="11" rx="1" /><rect x="16.500" y="6.500" width="3" height="11" rx="1" /><path d="M7.500 12h9M2 9.500v5M22 9.500v5" /></>,
  home: <path d="M3 11 12 3l9 8M5 9.500V20h14V9.500M10 20v-6h4v6" />,
  shirt: <path d="M9 3 3 6l2.500 4L8 9v11h8V9l2.500 1L21 6l-6-3c-.5 1.500-1.500 2.500-3 2.500S9.500 4.500 9 3z" />,
  broom: <><path d="M20 4l-7 7" /><path d="M9.500 10.500l4 4-1.500 3c-1.800 1.800-4.500 2.500-8 2.500 0-3.500.7-6.200 2.500-8z" /><path d="M7.500 15.500l2 2M10 13l2 2" /></>,
  bath: <><path d="M3 12h18v3a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" /><path d="M6 12V6a2 2 0 0 1 4 0M6 19l-1 2M18 19l1 2" /></>,
  pot: <><path d="M5 10v6a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4v-6M3 10h18M1.500 12.500H3M21 12.500h1.500" /><path d="M9 6.500c0-1.500 1.500-1.500 1.500-3M14 6.500c0-1.500 1.500-1.500 1.500-3" /></>,
  bed: <><path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6" /><circle cx="7" cy="11.500" r="1.500" /></>,
  box: <><path d="M3 8l9-5 9 5v9l-9 5-9-5z" /><path d="M3 8l9 5 9-5M12 13v9" /></>,
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  video: <><rect x="3" y="6" width="13" height="12" rx="2.500" /><path d="m16 10 5-3v10l-5-3" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.500" /></>,
  send: <path d="M21 3 3 10.500l7 2.500 2.500 7zM10 13l11-10" />,
  left: <path d="m15 5-7 7 7 7" />,
  right: <path d="m9 5 7 7-7 7" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  bell: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" />,
  cloud: <path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.500 4.200 4.200 0 0 1 17.500 18z" />,
  download: <path d="M12 3v12m0 0-4-4m4 4 4-4M4 20h16" />,
  upload: <path d="M12 16V4m0 0-4 4m4-4 4 4M4 20h16" />,
  moon: <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" />,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
  undo: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  pulse: <path d="M3 12h4l2-6 4 12 2-6h6" />,
  flag: <path d="M5 21V4m0 0h12l-2 4 2 4H5" />,
  week: <><rect x="3" y="5" width="18" height="15" rx="2.500" /><path d="M3 10h18M8 3v4M16 3v4M7 14h2M11 14h2M15 14h2" /></>,
  month: <><rect x="3" y="5" width="18" height="15" rx="2.500" /><path d="M3 10h18M8 3v4M16 3v4M7 13.500h.01M12 13.500h.01M17 13.500h.01M7 17h.01M12 17h.01" /></>,
  more: <><circle cx="5.500" cy="12" r="1.600" /><circle cx="12" cy="12" r="1.600" /><circle cx="18.500" cy="12" r="1.600" /></>,
  gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8h14v-8M12 8v12M12 8c-2.500 0-4-1-4-2.500S9.500 3 12 8zM12 8c2.500 0 4-1 4-2.500S14.500 3 12 8z" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.400-1 .9-1 1.700M12 17h.01" /></>,
  cog: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 22, ...rest }: { name: IconName | string; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {P[name] ?? P.star}
    </svg>
  );
}
