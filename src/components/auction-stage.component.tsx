import type { CSSProperties } from "react";
import { ACCELERATED_ROUND } from "../server/protocol/auction-rules.const";
import { MS_PER_SECOND } from "../server/protocol/phase-flow.const";
import type {
  AuctionLotView,
  CricketerView,
  LotResult,
  ParticipantView,
} from "../server/protocol/protocol.schema";
import { TeamChip } from "./auction-drawers.component";
import {
  type ClockAnchor,
  isBidWar,
  type StageMode,
  soldEntries,
  useFreshBid,
} from "./auction-stage.service";
import { LOT_MILESTONES } from "./auction-text.const";
import DeadlineCountdown from "./deadline-countdown.component";
import { formatLakh } from "./money.service";

/** The word on the sash for each mode that has one. */
const SASH_WORDS = { sold: "Sold", unsold: "Unsold", done: "Complete" } as const;

/** The inputs the stage accepts. */
interface StageProps {
  /** What the stage is showing. */
  mode: StageMode;
  /** The Lot on the block, or null. */
  lot: AuctionLotView | null;
  /** The result being held on the stage, or null. */
  held: LotResult | null;
  /** Everyone in the Lobby. */
  participants: readonly ParticipantView[];
  /** The viewer's id. */
  youId: string;
  /** Milliseconds until bidding opens (0 once open), or null when there is no Lot. */
  opensIn: number | null;
  /** Milliseconds left on the Lot, or null when there is no Lot. */
  endsIn: number | null;
  /** The draining bar's steady numbers. */
  anchor: ClockAnchor;
  /** Lots done and in total, for the label. */
  lotsDone: number;
}

/**
 * Splits a Cricketer's name into the first name and the rest, for the two-tone hero name.
 *
 * @param name - The full name.
 * @returns The first word and everything after it.
 */
function splitName(name: string): [string, string] {
  const [first = "", ...rest] = name.split(" ");
  return [first, rest.join(" ")];
}

/**
 * The permitted facts as chips only: Role, country, capped status, Base Price and overall rating.
 *
 * @param props - The Cricketer.
 * @returns The chips.
 */
function FactChips({ cricketer }: { cricketer: CricketerView }) {
  return (
    <ul className="chips" aria-label="Facts">
      <li data-strong>{cricketer.role}</li>
      <li>{cricketer.country}</li>
      <li>{cricketer.capped ? "Capped" : "Uncapped"}</li>
      <li data-strong>Base {formatLakh(cricketer.basePriceLakh)}</li>
      <li>
        Overall rating <strong>{cricketer.overall}</strong>
      </li>
    </ul>
  );
}

/**
 * The Lot stage. One fixed layout (clock or verdict, hero name, facts, price, lower line) holds every state, so a
 * live Lot turning into Sold, Unsold or the end of the Auction changes the words and a corner sash, and never moves
 * the page. The edge bar drains with the clock; the ring-free countdown digits are hidden from screen readers.
 *
 * @param props - The mode, the Lot, the held result, the clock and the Lobby.
 * @returns The stage.
 */
export default function AuctionStage({
  mode,
  lot,
  held,
  participants,
  youId,
  opensIn,
  endsIn,
  anchor,
  lotsDone,
}: StageProps) {
  const done = mode === "done";
  const live = mode === "live";
  const cricketer = held?.cricketer ?? lot?.cricketer;
  const title = done ? "Auction Complete" : (cricketer?.name ?? "Waiting for the first Lot");
  const [first, rest] = splitName(title);
  const leader = participants.find(
    (person) => person.id === (live ? lot?.leaderId : held?.winnerId),
  );
  const admin = participants.find((person) => person.isAdmin);
  const sales = soldEntries(participants);
  const top = sales[0];
  const total = sales.reduce((sum, entry) => sum + entry.priceLakh, 0);
  const previewing = (opensIn ?? 0) > 0;
  const you = participants.find((person) => person.id === youId);
  const set = lot?.set;
  const war = lot !== null && isBidWar(lot.currentBidLakh, lot.cricketer.basePriceLakh);
  const freshBid = useFreshBid(lot?.lot ?? null, lot?.currentBidLakh ?? null);
  const sash = mode in SASH_WORDS ? SASH_WORDS[mode as keyof typeof SASH_WORDS] : null;
  return (
    <section
      className="stage"
      data-franchise={leader?.franchise ?? undefined}
      data-mode={mode}
      data-previewing={previewing && live ? "" : undefined}
      data-war={war && live ? "" : undefined}
      aria-label={done ? "Auction complete" : "Current Lot"}
    >
      <div className="stage-poster">
        <div className="stage-edge" aria-hidden="true">
          <div
            className="stage-edge-fill"
            key={live ? anchor.key : mode}
            style={
              live
                ? ({
                    "--remain": `${anchor.remainMs}ms`,
                    "--frac": anchor.frac,
                    "--now": anchor.nowFrac,
                  } as CSSProperties)
                : undefined
            }
          />
        </div>
        {live && freshBid !== null ? (
          // Keyed on the price, so each new top bid starts the sweep again.
          <span className="stage-sweep" aria-hidden="true" key={freshBid} />
        ) : null}
        {sash ? (
          <span className="sash" aria-hidden="true" key={mode}>
            {sash}
          </span>
        ) : null}
        <div className="stage-body">
          <div className="stage-secs tabular">
            {live ? (
              <>
                <DeadlineCountdown
                  label="Time left on this Lot"
                  remainingMs={endsIn ?? 0}
                  milestones={LOT_MILESTONES}
                />
                <span className="stage-set">
                  {set === ACCELERATED_ROUND ? ACCELERATED_ROUND : `${set} Set`}
                </span>
                <span className="stage-state">
                  {previewing
                    ? `Bidding opens in ${Math.ceil((opensIn ?? 0) / MS_PER_SECOND)} seconds.`
                    : "Bidding is open."}
                </span>
              </>
            ) : null}
          </div>
          <h3 className="stage-name">
            <span>{first}</span> <span className="outline">{rest}</span>
          </h3>
          {done ? (
            <ul className="chips" aria-label="Totals">
              <li data-strong>{sales.length} Sold</li>
              <li>{Math.max(0, lotsDone - sales.length)} Unsold</li>
              {top ? (
                <li data-strong>
                  <span className="visually-hidden">{top.cricketer.name}, </span>Top buy{" "}
                  {formatLakh(top.priceLakh)}
                </li>
              ) : null}
            </ul>
          ) : cricketer ? (
            <FactChips cricketer={cricketer} />
          ) : (
            <ul className="chips" aria-label="Facts" />
          )}
          <p className="stage-price" key={`${mode}${lot?.currentBidLakh ?? "none"}`}>
            {done ? (
              <>
                <span className="visually-hidden">Total spent </span>
                <strong className="price tabular">{formatLakh(total)}</strong>
                <span className="stage-suffix" aria-hidden="true">
                  spent
                </span>
              </>
            ) : mode === "sold" ? (
              <>
                <span className="visually-hidden">Sold for </span>
                <strong className="price tabular">{formatLakh(held?.amountLakh ?? 0)}</strong>
              </>
            ) : mode === "unsold" ? (
              <strong className="price price-void">No sale</strong>
            ) : lot && lot.currentBidLakh !== null ? (
              <>
                <span className="visually-hidden">Top bid </span>
                <strong className="price tabular">{formatLakh(lot.currentBidLakh)}</strong>
              </>
            ) : lot ? (
              <span className="stage-nobid">No bids. Opens at {formatLakh(lot.nextBidLakh)}.</span>
            ) : null}
          </p>
          <p className="stage-lower" data-quiet={live && leader ? undefined : ""}>
            {live && lot ? (
              leader?.franchise ? (
                <>
                  <TeamChip code={leader.franchise} />
                  <span>{leader.id === youId ? "You lead." : `Led by ${leader.name}.`}</span>
                </>
              ) : (
                <span>No bids yet</span>
              )
            ) : mode === "sold" && leader?.franchise ? (
              <>
                <TeamChip code={leader.franchise} />
                <span>{leader.id === youId ? "You win" : `${leader.name} wins`}</span>
              </>
            ) : mode === "unsold" ? (
              <span>Goes to the Unsold pool</span>
            ) : done ? (
              <span>
                All Lots are done. Waiting for {admin?.name ?? "the Admin"} (Admin)
                {you?.isAdmin ? " to move on." : "."}
              </span>
            ) : (
              <span>Waiting for the first Lot.</span>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
