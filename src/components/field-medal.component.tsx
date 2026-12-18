import { FIELDER_COUNT } from "./home-field.const";

/** The inputs the medallion accepts. */
interface FieldMedalProps {
  /** Which field to set: the attacking one for Create, the spread one for Join. */
  field: "create" | "join";
}

/** One number per fielder, used only as a stable key. */
const FIELDERS = Array.from({ length: FIELDER_COUNT }, (_unused, fielder) => fielder);

/**
 * The round cricket ground on top of the form card. The eleven fielders glide between an attacking and a spread field as
 * the rocker changes; where each one stands is set in the stylesheet, because the page's content security policy
 * blocks inline styles. It is decoration: hidden from screen readers, out of the tab order, and the caption beside it
 * says in words which field is set.
 *
 * @param props - Which field to set.
 * @returns The decorative ground.
 */
export default function FieldMedal({ field }: FieldMedalProps) {
  return (
    <div className="medal" data-field={field} aria-hidden="true">
      <span className="medal-pitch" />
      {FIELDERS.map((fielder) => (
        <span key={fielder} className="fielder" />
      ))}
    </div>
  );
}
