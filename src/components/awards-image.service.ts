import type { AwardsView } from "../server/protocol/protocol.schema";
import { awardLines } from "./awards-text.service";

/** The width of the shared image, in pixels. */
const IMAGE_WIDTH = 900;
/** Space around the edge of the image, in pixels. */
const MARGIN = 40;
/** The height of the heading block, in pixels. */
const HEADING_HEIGHT = 90;
/** The height given to each Award (its title and one line of text), in pixels. */
const ROW_HEIGHT = 64;
/** Where the Award text sits below its title, in pixels. */
const TEXT_OFFSET = 26;
/** The heading text sits this fraction of its font size below the top margin. */
const TITLE_BASELINE_RATIO = 0.5;
/** Font sizes in pixels. */
const FONT = { title: 30, award: 22, text: 18 } as const;
/** The dark colours of the image, in the game's night-stadium look. */
const COLOURS = {
  background: "#0b1020",
  heading: "#f5f5f5",
  award: "#ffb84d",
  text: "#d6dbe8",
} as const;

/**
 * Makes text safe to place inside an SVG, so a name can never break the image.
 *
 * @param text - Any text.
 * @returns The text with &, <, > and quotes escaped.
 */
function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Draws the Awards as an SVG image that can be saved and shared. It is made entirely in the browser; nothing is sent to
 * any server.
 *
 * @param awards - The Awards.
 * @param code - The Lobby code, shown on the image.
 * @param noteFor - Says who runs a Franchise (an owner's name), or null for a Bot's Franchise.
 * @returns The SVG source.
 */
export function awardsSvg(
  awards: AwardsView,
  code: string,
  noteFor: (franchise: string) => string | null,
): string {
  const lines = awardLines(awards, noteFor);
  const height = HEADING_HEIGHT + lines.length * ROW_HEIGHT + MARGIN;
  const rows = lines
    .map((line, index) => {
      const top = HEADING_HEIGHT + index * ROW_HEIGHT;
      return `<text x="${MARGIN}" y="${top}" font-size="${FONT.award}" font-weight="bold" fill="${COLOURS.award}">${escapeXml(line.title)}</text><text x="${MARGIN}" y="${top + TEXT_OFFSET}" font-size="${FONT.text}" fill="${COLOURS.text}">${escapeXml(line.text)}</text>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${IMAGE_WIDTH}" height="${height}" viewBox="0 0 ${IMAGE_WIDTH} ${height}" font-family="system-ui, sans-serif"><rect width="100%" height="100%" fill="${COLOURS.background}"/><text x="${MARGIN}" y="${MARGIN + FONT.title * TITLE_BASELINE_RATIO}" font-size="${FONT.title}" font-weight="bold" fill="${COLOURS.heading}">IPL Sim Awards (Lobby ${escapeXml(code)})</text>${rows}</svg>`;
}

/**
 * Saves an SVG as a file on this device, using the browser alone (no server).
 *
 * @param svg - The SVG source.
 * @param filename - The name to save it under.
 */
export function downloadSvg(svg: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
