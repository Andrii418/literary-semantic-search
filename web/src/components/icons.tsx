import type { ReactNode } from "react";
import type { Verdict } from "../engine/types";

function Icon({ size = 18, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function Quill() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <path
        d="M27.5 3.5C17 4 9.3 10.2 7.4 19.6L4 28.5l1.7.7 2.7-6.1c8.7.6 15.6-4.3 17.6-11.2l-4.1.5 5-3.5c.5-1.8.7-3.6.6-5.4Z"
        fill="currentColor"
      />
      <path d="M8.6 21.8C11.5 16 16 11.5 21.5 8.7" fill="none" stroke="var(--cloth)" strokeWidth="1.3" />
    </svg>
  );
}

export const Look = () => (
  <Icon>
    <circle cx="10" cy="10" r="7.2" />
    <path d="M10 2.8a7.2 7.2 0 0 1 0 14.4Z" fill="currentColor" stroke="none" />
  </Icon>
);

export const Copy = () => (
  <Icon size={17}>
    <rect x="7" y="7" width="10" height="10" rx="1.8" />
    <path d="M13 7V4.8A1.8 1.8 0 0 0 11.2 3H4.8A1.8 1.8 0 0 0 3 4.8v6.4A1.8 1.8 0 0 0 4.8 13H7" />
  </Icon>
);

export const Done = () => (
  <Icon size={17}>
    <path d="m4 10.6 4 4 8-9" />
  </Icon>
);

export const Sliders = () => (
  <Icon size={17}>
    <path d="M3 6h7M14.5 6H17M3 14h2.5M10 14h7" />
    <circle cx="12.2" cy="6" r="2.1" />
    <circle cx="7.8" cy="14" r="2.1" />
  </Icon>
);

export const Cross = () => (
  <Icon size={16}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);

export const Back = () => (
  <Icon size={17}>
    <path d="M16.5 10h-13M8.5 5l-5 5 5 5" />
  </Icon>
);

const signs: Record<Verdict, ReactNode> = {
  exact: <path d="m6 10.4 2.8 2.8L14 7.4" />,
  close: <path d="M5.8 11.2c1.4-2 2.8-2 4.2-.8s2.8 1.2 4.2-.8" />,
  partial: <path d="M10 2.4a7.6 7.6 0 0 1 0 15.2Z" fill="currentColor" stroke="none" />,
  missing: <path d="m7.2 7.2 5.6 5.6M12.8 7.2l-5.6 5.6" />,
};

export const Sign = ({ verdict }: { verdict: Verdict }) => (
  <Icon size={34}>
    <circle cx="10" cy="10" r="7.6" strokeWidth="1.3" />
    {signs[verdict]}
  </Icon>
);
