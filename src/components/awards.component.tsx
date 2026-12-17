import type { AwardsView, Snapshot } from "../server/protocol/protocol.schema";
import { awardsSvg, downloadSvg } from "./awards-image.service";
import { awardLines, pointsFormulaText } from "./awards-text.service";

/** The inputs the Awards screen accepts. */
interface AwardsProps {
  /** The Awards, the same for everyone. */
  awards: AwardsView;
  /** Everyone in the Lobby, to say who runs each Franchise. */
  participants: Snapshot["participants"];
  /** The viewer's public id. */
  youId: string;
  /** The Lobby code, shown on the saved image. */
  code: string;
  /** Saves the image of the results (the default downloads it on this device). */
  onSave?: (svg: string) => void;
}

/**
 * Shows the season's Awards with the figures behind each, the points formula, and a button that saves the results as an
 * image on this device. Everyone sees the same Awards; only the "You" marker differs.
 *
 * @param props - The Awards, the Participants, the viewer, the Lobby code and what to do on save.
 * @returns The Awards screen.
 */
export default function Awards({
  awards,
  participants,
  youId,
  code,
  onSave = (svg) => downloadSvg(svg, `ipl-sim-awards-${code}.svg`),
}: AwardsProps) {
  const me = participants.find((person) => person.id === youId);
  /**
   * Says who runs a Franchise, for the screen: "You", the owner's name, or nothing for a Bot.
   *
   * @param franchise - The Franchise code.
   * @returns The note, or null.
   */
  const noteFor = (franchise: string) => {
    if (me?.franchise === franchise) return "You";
    return (
      participants.find((person) => person.franchise === franchise && !person.isBot)?.name ?? null
    );
  };
  /**
   * Says who runs a Franchise, for the shared image (no "You", because the image is for everyone).
   *
   * @param franchise - The Franchise code.
   * @returns The owner's name, or null.
   */
  const ownerOf = (franchise: string) =>
    participants.find((person) => person.franchise === franchise && !person.isBot)?.name ?? null;
  return (
    <div className="awards">
      <ul className="award-list" aria-label="Awards">
        {awardLines(awards, noteFor).map((line) => (
          <li key={line.title}>
            <h3>{line.title}</h3>
            <p>{line.text}</p>
          </li>
        ))}
      </ul>
      <details>
        <summary>How points are scored</summary>
        <p>{pointsFormulaText()}</p>
      </details>
      <button type="button" onClick={() => onSave(awardsSvg(awards, code, ownerOf))}>
        Save results as image
      </button>
    </div>
  );
}
