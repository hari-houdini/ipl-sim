import { useId } from "react";
import { ACCELERATED_ROUND, SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import { MS_PER_SECOND } from "../server/protocol/phase-flow.const";
import type { AuctionView, Snapshot } from "../server/protocol/protocol.schema";
import { ALL_LOTS_DONE_TEXT, LOT_MILESTONES } from "./auction-text.const";
import { bidBlockReason } from "./bid-rule.service";
import { useCountdown } from "./countdown.service";
import DeadlineCountdown from "./deadline-countdown.component";
import { formatLakh } from "./money.service";

/** The inputs the Auction Lot accepts. */
interface AuctionLotProps {
  /** The Auction as the server last described it. */
  auction: AuctionView;
  /** What the server's clock said when it described it. */
  serverNow: number;
  /** Everyone in the Lobby, to name the leader and show the viewer's Purse and Squad. */
  participants: Snapshot["participants"];
  /** The viewer's own public id. */
  youId: string;
  /** Called with the Lot number and the price when the viewer bids. */
  onBid: (lot: number, amountLakh: number) => void;
  /** Reads this device's clock in milliseconds (tests pass a controllable one). */
  now?: () => number;
  /** How often the countdown refreshes, in milliseconds. */
  tickMs?: number;
}

/**
 * The live Auction: the Cricketer on the block with only the permitted facts, the countdown, the top bid and leader, a
 * Bid button for the next price on the ladder, and the viewer's Purse and Squad. The ticking digits are hidden from
 * assistive technology; bids and sales are announced politely by the screen instead. The Bid button stays in place and
 * reachable by keyboard, and is marked unavailable (with the reason) rather than removed.
 *
 * @param props - The Auction, the server's time, the Participants, the viewer's id and the bid callback.
 * @returns The Auction Lot.
 */
export default function AuctionLot({
  auction,
  serverNow,
  participants,
  youId,
  onBid,
  now,
  tickMs,
}: AuctionLotProps) {
  const reasonId = useId();
  const lot = auction.lot;
  const opensIn = useCountdown(lot?.opensAt ?? null, serverNow, { now, tickMs });
  const endsIn = useCountdown(lot?.endsAt ?? null, serverNow, { now, tickMs });
  const me = participants.find((person) => person.id === youId);
  const counters = me ? (
    <p>
      <span className="muted">Your Purse</span> <strong>{formatLakh(me.purseLakh)}</strong>{" "}
      <span className="muted">Squad</span>{" "}
      <strong>
        {me.squad.length} of {SQUAD_SIZE}
      </strong>
    </p>
  ) : null;
  const winner = participants.find((person) => person.id === auction.lastResult?.winnerId);
  const result = auction.lastResult ? (
    <p className="muted">
      {auction.lastResult.amountLakh
        ? `${auction.lastResult.cricketerName} sold to ${winner?.name ?? "a Participant"} for ${formatLakh(auction.lastResult.amountLakh)}.`
        : `${auction.lastResult.cricketerName} went unsold.`}
    </p>
  ) : null;
  if (!lot) {
    return (
      <div>
        <p>{auction.finished ? ALL_LOTS_DONE_TEXT : "Waiting for the first Lot."}</p>
        {result}
        {counters}
      </div>
    );
  }
  const leader = participants.find((person) => person.id === lot.leaderId);
  const previewing = (opensIn ?? 0) > 0;
  const closed = (endsIn ?? 0) === 0;
  const reason = bidBlockReason({
    previewing,
    closed,
    leading: lot.leaderId === youId,
    nextBidLakh: lot.nextBidLakh,
    purseLakh: me?.purseLakh ?? 0,
    squad: (me?.squad ?? []).map((entry) => entry.cricketer),
    cricketer: lot.cricketer,
  });
  const { cricketer } = lot;
  return (
    <div className="lot">
      <p className="muted">
        {lot.set === ACCELERATED_ROUND ? ACCELERATED_ROUND : `${lot.set} Set`}
      </p>
      <h3>{cricketer.name}</h3>
      <dl className="facts">
        <dt>Role</dt>
        <dd>{cricketer.role}</dd>
        <dt>Country</dt>
        <dd>{cricketer.country}</dd>
        <dt>Status</dt>
        <dd>{cricketer.capped ? "Capped" : "Uncapped"}</dd>
        <dt>Base Price</dt>
        <dd>{formatLakh(cricketer.basePriceLakh)}</dd>
        <dt>Overall rating</dt>
        <dd>{cricketer.overall}</dd>
      </dl>
      <p>
        {previewing
          ? `Bidding opens in ${Math.ceil((opensIn ?? 0) / MS_PER_SECOND)} seconds.`
          : "Bidding is open."}
      </p>
      <DeadlineCountdown
        label="Time left on this Lot"
        remainingMs={endsIn ?? 0}
        milestones={LOT_MILESTONES}
      />
      <p key={lot.currentBidLakh ?? 0} className="price flash">
        {lot.currentBidLakh === null ? (
          <>No bids yet. Bidding starts at {formatLakh(lot.nextBidLakh)}.</>
        ) : (
          <>
            Top bid <strong>{formatLakh(lot.currentBidLakh)}</strong>{" "}
            {lot.leaderId === youId ? "You lead." : `Led by ${leader?.name ?? "a Participant"}.`}
          </>
        )}
      </p>
      <button
        type="button"
        className="button"
        aria-disabled={reason ? "true" : undefined}
        aria-describedby={reason ? reasonId : undefined}
        onClick={() => {
          if (!reason) onBid(lot.lot, lot.nextBidLakh);
        }}
      >
        Bid {formatLakh(lot.nextBidLakh)}
      </button>
      {reason ? (
        <p id={reasonId} className="muted">
          {reason}
        </p>
      ) : null}
      {result}
      {counters}
      <p className="muted">
        Lot {lot.lot} of {auction.lotsTotal}
      </p>
      {auction.upcoming.length > 0 ? (
        <>
          <h4>Coming up</h4>
          <ol aria-label="Upcoming Lots" className="queue">
            {auction.upcoming.map((next) => (
              <li key={next.cricketer.id}>
                <span>{next.cricketer.name}</span>{" "}
                <span className="muted">
                  {next.cricketer.role}, {next.set}
                </span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </div>
  );
}
