import { useId } from "react";
import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import { MS_PER_SECOND } from "../server/protocol/phase-flow.const";
import type { AuctionView, Snapshot } from "../server/protocol/protocol.schema";
import { useCountdown } from "./countdown.service";
import { formatClock } from "./deadline.service";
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
        {me.squadSize} of {SQUAD_SIZE}
      </strong>
    </p>
  ) : null;
  if (!lot) {
    return (
      <div>
        <p>{auction.finished ? "All Lots are done." : "Waiting for the first Lot."}</p>
        {counters}
      </div>
    );
  }
  const leader = participants.find((person) => person.id === lot.leaderId);
  const previewing = (opensIn ?? 0) > 0;
  const closed = (endsIn ?? 0) === 0;
  let reason: string | null = null;
  if (previewing) reason = "Bidding opens when the preview ends.";
  else if (closed) reason = "Waiting for the next Lot.";
  else if (lot.leaderId === youId) reason = "You have the top bid.";
  else if (me && lot.nextBidLakh > me.purseLakh)
    reason = "You do not have enough Purse for that bid.";
  else if (me && me.squadSize >= SQUAD_SIZE) reason = "Your Squad is full.";
  const { cricketer } = lot;
  return (
    <div className="lot">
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
      <p className="clock" aria-hidden="true">
        {formatClock(endsIn ?? 0)}
      </p>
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
      {counters}
      <p className="muted">
        Lot {lot.lot} of {auction.lotsTotal}
      </p>
    </div>
  );
}
