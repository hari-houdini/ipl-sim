import { type ReactNode, useId } from "react";
import type { CricketerView } from "../server/protocol/protocol.schema";
import { isOverseas } from "../server/protocol/squad-rules.service";
import Flag from "./country-flag.component";
import { ROLE_GROUPS, SquadIcon } from "./squad-wheel.component";
import Tip from "./tip.component";
import type { XiPicker } from "./xi-picks.service";
import { ARMBANDS, type Armband } from "./xi-selection.service";

/** Line drawings this screen needs beyond the Squad icons, on a 24 by 24 grid. */
const GLYPHS = {
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  flight:
    "M21 16v-2l-8-5V3.500a1.500 1.500 0 0 0-3 0V9l-8 5v2l8-2.500V19l-2 1.500V22l3.500-1 3.500 1v-1.500L13 19v-5.500z",
  impact: "M13 2L4 14h7l-1 8 9-12h-7z",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  unlock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.800-1.200",
  rules: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
} as const;

/**
 * A drawn icon. It is decoration: the words are in a tooltip or label.
 *
 * @param props - Which drawing.
 * @returns The icon.
 */
export function Glyph({ name }: { name: keyof typeof GLYPHS }) {
  return (
    <svg className="squad-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={GLYPHS[name]} />
    </svg>
  );
}

/**
 * Finds the Squad group a Role belongs to, for its plural name and icon.
 *
 * @param role - The Role, or anything else.
 * @returns The group, or undefined when it is not a Role.
 */
export function groupOf(role: string) {
  return ROLE_GROUPS.find((group) => group.role === role);
}

/**
 * A picture that names itself in a tooltip on hover or tap.
 *
 * @param props - The words and the picture.
 * @returns The picture and its tooltip.
 */
export function Named({ word, children }: { word: string; children: ReactNode }) {
  const id = useId();
  return (
    <Tip id={id} tip={word} className="tip-start">
      {/* Focusable by tap, so touch screens can show the tooltip, but not a Tab stop. */}
      <span className="xi-named" tabIndex={-1} aria-hidden="true">
        {children}
      </span>
    </Tip>
  );
}

/**
 * The Cricketer's marks: Overseas and Uncapped Indian. Capped Indians have none.
 *
 * @param cricketer - The Cricketer.
 * @returns The word and icon of each mark that applies.
 */
function marksOf(cricketer: CricketerView) {
  if (isOverseas(cricketer)) return [{ word: "Overseas", icon: "Overseas" as const }];
  return cricketer.capped ? [] : [{ word: "Uncapped Indian", icon: "Uncapped Indians" as const }];
}

/**
 * A Cricketer: flag, name, Role icon and marks. Screen readers hear name, Role, marks and country, in that order.
 *
 * @param props - The Cricketer.
 * @returns The description.
 */
export function Who({ cricketer }: { cricketer: CricketerView }) {
  const marks = marksOf(cricketer);
  const group = groupOf(cricketer.role);
  return (
    <span className="xi-who">
      <span className="xi-name">{cricketer.name}</span>
      <span className="visually-hidden">
        , {[cricketer.role, ...marks.map((mark) => mark.word), cricketer.country].join(", ")}
      </span>
      <span className="xi-pictures">
        <Named word={cricketer.country}>
          <Flag country={cricketer.country} />
        </Named>
        <Named word={cricketer.role}>
          <span className="squad-badge" data-role={cricketer.role}>
            <SquadIcon name={group?.plural ?? "Squad"} />
          </span>
        </Named>
        {marks.map((mark) => (
          <Named key={mark.word} word={mark.word}>
            <span className="squad-mark" data-kind={mark.icon}>
              {mark.icon === "Overseas" ? <Glyph name="flight" /> : <SquadIcon name={mark.icon} />}
            </span>
          </Named>
        ))}
      </span>
    </span>
  );
}

/** The inputs of a round action button. */
interface ActionProps {
  /** The spoken name. */
  label: string;
  /** What the tooltip says when the button works. */
  tip: string;
  /** Why it cannot be used, or null when it can. The reason replaces the tooltip. */
  refusal?: string | null;
  /** For switches: whether it is on. */
  pressed?: boolean;
  /** Extra class names. */
  className?: string;
  /** What pressing does. */
  onPress: () => void;
  /** The icon or letters. */
  children: ReactNode;
}

/**
 * A round button with a tooltip. A blocked one keeps focus, shows the not-allowed cursor and explains itself.
 *
 * @param props - The names, the reason it is blocked, and the press.
 * @returns The button and its tooltip.
 */
export function Action({
  label,
  tip,
  refusal = null,
  pressed,
  className = "",
  onPress,
  children,
}: ActionProps) {
  const id = useId();
  return (
    <Tip id={id} tip={refusal ?? tip} className="tip-end">
      <button
        type="button"
        className={`xi-action ${className}`}
        aria-label={label}
        aria-describedby={refusal ? id : undefined}
        aria-disabled={refusal ? true : undefined}
        aria-pressed={pressed}
        onClick={onPress}
      >
        {children}
      </button>
    </Tip>
  );
}

/**
 * The Captain and Vice captain switches for one Cricketer.
 *
 * @param props - The choices and the Cricketer's id.
 * @returns The two buttons.
 */
export function Armbands({ picker, id }: { picker: XiPicker; id: string }) {
  return (Object.keys(ARMBANDS) as Armband[]).map((band) => (
    <Action
      key={band}
      className={`xi-band xi-band-${band}`}
      label={`${ARMBANDS[band].short}, ${ARMBANDS[band].word} ${ARMBANDS[band].times}: ${picker.nameOf(id)}`}
      tip={`${ARMBANDS[band].word}, ${ARMBANDS[band].times} points`}
      refusal={picker.frozen}
      pressed={picker[band] === id}
      onPress={() => picker.wear(id, band)}
    >
      {ARMBANDS[band].short}
    </Action>
  ));
}
