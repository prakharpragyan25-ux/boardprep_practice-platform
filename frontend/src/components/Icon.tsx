import type { ReactNode } from "react";

const paths = {
  study: (<><path d="M5 4h10l4 4v12H5z" /><path d="M15 4v4h4" /><path d="M8 13h8M8 16.5h5" /></>),
  questions: (<><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.7a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.6" /><path d="M12 16.8v.2" /></>),
  mock: (<><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1" /><path d="M8.5 13l2.2 2.2 4.8-4.7" /></>),
  revision: (<><path d="M5 12a7 7 0 0 1 12-4.9L19 9" /><path d="M19 4v5h-5" /><path d="M19 12a7 7 0 0 1-12 4.9L5 15" /><path d="M5 20v-5h5" /></>),
  results: (<path d="M5 20V10M12 20V4M19 20v-7" />),
  target: (<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><path d="M12 12h.01" /></>),
  flame: (<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.2.8 1.8 1.5 2C10.4 8.2 11 5.5 12 3z" />),
  play: (<path d="M8 6l10 6-10 6z" />),
  close: (<path d="M6 6l12 12M18 6L6 18" />),
  chevron: (<path d="M9 6l6 6-6 6" />),
  funnel: (<path d="M4 5h16l-6.2 7.4V19l-3.6 1.8v-8.4z" />),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

export default function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}