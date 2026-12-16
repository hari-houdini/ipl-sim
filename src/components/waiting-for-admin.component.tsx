/** The inputs the waiting message accepts. */
interface WaitingForAdminProps {
  /** The name of the stage the Admin will move to, such as "Auction". */
  nextLabel: string;
  /** A short line about what that stage involves. */
  blurb: string;
}

/**
 * What everyone except the Admin sees at the end of a stage: that the Admin moves things on, and what comes next.
 *
 * @param props - The next stage's name and a line about it.
 * @returns The waiting message.
 */
export default function WaitingForAdmin({ nextLabel, blurb }: WaitingForAdminProps) {
  return (
    <div className="waiting">
      <p>Waiting for the Admin to move on to the {nextLabel}.</p>
      <p className="muted">{blurb}</p>
    </div>
  );
}
