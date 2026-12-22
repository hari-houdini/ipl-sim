import type { ReactNode } from "react";

/** The small Union Flag in the corner of the Australian and New Zealand flags. */
const UNION = (
  <>
    <path stroke="#fff" strokeWidth="1.8" d="M0 0l12 8M12 0L0 8" />
    <path stroke="#fff" strokeWidth="2.600" d="M6 0v8M0 4h12" />
    <path stroke="#c8102e" strokeWidth="1.3" d="M6 0v8M0 4h12" />
  </>
);

/** A simplified drawing of each country in the data pack, on a 24 by 16 grid. */
const FLAGS: Record<string, ReactNode> = {
  India: (
    <>
      <path fill="#fff" d="M0 0h24v16H0z" />
      <path fill="#f93" d="M0 0h24v5.300H0z" />
      <path fill="#138808" d="M0 10.700h24V16H0z" />
      <circle cx="12" cy="8" r="2.100" fill="none" stroke="#000080" strokeWidth="0.8" />
    </>
  ),
  Australia: (
    <>
      <path fill="#012169" d="M0 0h24v16H0z" />
      {UNION}
      <path
        fill="#fff"
        d="M7 9.500l1 2 2 .3-1.500 1.3.5 2-2-1-2 1 .5-2L4 11.800l2-.3zM14 2h2v2h-2zM15.500 6h1.500v1.500h-1.500zM11.500 9h1.500v1.500h-1.500zM13.500 12h2v2h-2z"
      />
    </>
  ),
  "New Zealand": (
    <>
      <path fill="#012169" d="M0 0h24v16H0z" />
      {UNION}
      <path
        fill="#c8102e"
        stroke="#fff"
        strokeWidth="0.6"
        d="M13.500 2h2v2h-2zM15.500 6h2v2h-2zM11 8.500h2v2h-2zM13.500 11.500h2v2h-2z"
      />
    </>
  ),
  England: (
    <>
      <path fill="#fff" d="M0 0h24v16H0z" />
      <path fill="#ce1124" d="M10.400 0h3.200v16h-3.200zM0 6.400h24v3.200H0z" />
    </>
  ),
  "South Africa": (
    <>
      <path fill="#de3831" d="M0 0h24v8H0z" />
      <path fill="#002395" d="M0 8h24v8H0z" />
      <path fill="none" stroke="#fff" strokeWidth="5.500" d="M0 0l10 8L0 16M10 8h14" />
      <path fill="none" stroke="#007a4d" strokeWidth="3.300" d="M0 0l10 8L0 16M10 8h14" />
      <path fill="#000" stroke="#ffb612" strokeWidth="1.2" d="M0 3.500L5.600 8 0 12.500z" />
    </>
  ),
  "West Indies": (
    <>
      <path fill="#7b1734" d="M0 0h24v16H0z" />
      <path
        fill="none"
        stroke="#f2c14e"
        strokeWidth="1.3"
        d="M12 13V6M12 6C10 3 7 4 6 6M12 6c2-3 5-2 6 0M12 6c-2 0-4 2-4 4M12 6c2 0 4 2 4 4M7 13h10"
      />
    </>
  ),
  Afghanistan: (
    <>
      <path fill="#000" d="M0 0h8v16H0z" />
      <path fill="#d32011" d="M8 0h8v16H8z" />
      <path fill="#007a36" d="M16 0h8v16h-8z" />
      <circle cx="12" cy="8" r="2.500" fill="none" stroke="#fff" />
    </>
  ),
  Bangladesh: (
    <>
      <path fill="#006a4e" d="M0 0h24v16H0z" />
      <circle cx="11" cy="8" r="4.500" fill="#f42a41" />
    </>
  ),
  Ireland: (
    <>
      <path fill="#169b62" d="M0 0h8v16H0z" />
      <path fill="#fff" d="M8 0h8v16H8z" />
      <path fill="#ff883e" d="M16 0h8v16h-8z" />
    </>
  ),
  Nepal: (
    <>
      <path fill="#fff" d="M0 0h24v16H0z" />
      <path fill="#dc143c" stroke="#003893" strokeWidth="1" d="M7 2l9 6h-5l6 6H7z" />
      <path fill="#fff" d="M8.500 6h2.500v1.200H8.500zM8.500 10.500h2.500v1.700H8.500z" />
    </>
  ),
  "Sri Lanka": (
    <>
      <path fill="#ffbe29" d="M0 0h24v16H0z" />
      <path fill="#00534e" d="M1.500 1.500h3v13h-3z" />
      <path fill="#eb7400" d="M4.500 1.500h3v13h-3z" />
      <path fill="#8d153a" d="M9 1.500h13.500v13H9z" />
      <path fill="#ffbe29" d="M12 11l1-5 3-1 2 2 2-1-1 3 1 3-2-1-1 2-1-2z" />
    </>
  ),
};

/** Which square of each flag the circle shows; the middle one unless listed. */
const CROPS: Record<string, string> = {
  Australia: "2 0 16 16",
  "New Zealand": "2 0 16 16",
  "South Africa": "0 0 16 16",
  Bangladesh: "3 0 16 16",
};
/** The middle square of a 24 by 16 flag. */
const MIDDLE = "4 0 16 16";
/** Flags whose upright bands would be cut off, so they are squeezed into the circle instead. */
const SQUEEZED = new Set(["Ireland", "Afghanistan", "Sri Lanka"]);

/**
 * A country's flag. It is decoration: the country's name is in the tooltip and in the words screen readers hear.
 *
 * @param props - The country.
 * @returns The flag.
 */
export default function Flag({ country }: { country: string }) {
  return (
    <svg
      className="xi-flag"
      viewBox={SQUEEZED.has(country) ? "0 0 24 16" : (CROPS[country] ?? MIDDLE)}
      preserveAspectRatio={SQUEEZED.has(country) ? "none" : undefined}
      aria-hidden="true"
      focusable="false"
    >
      {FLAGS[country]}
    </svg>
  );
}
