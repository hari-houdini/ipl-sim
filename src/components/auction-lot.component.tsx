import { useId, useState } from "react";
import {
  ACCELERATED_COUNTDOWN_MS,
  ACCELERATED_ROUND,
  COUNTDOWN_MS,
  SQUAD_SIZE,
} from "../server/protocol/auction-rules.const";
import type { AuctionView, Snapshot } from "../server/protocol/protocol.schema";
import { LeftList, SoldList } from "./auction-drawers.component";
import AuctionRail, { type DrawerSpec, franchiseName, Glyph, Pips } from "./auction-rail.component";
import AuctionStage from "./auction-stage.component";
import {
  outReasonOf,
  purseFractionOf,
  soldEntries,
  stageModeOf,
  useClockAnchor,
  useHeldResult,
} from "./auction-stage.service";
import { bidBlockReason } from "./bid-rule.service";
import { useCountdown } from "./countdown.service";
import Drawer from "./drawer.component";
import { formatLakh } from "./money.service";
import SquadTeam from "./squad-team.component";

/** The inputs the Auction Lot accepts. */
interface AuctionLotProps {
  /** The Auction as the server last described it. */
  auction: AuctionView;
  /** What the server's clock said when it described it. */
  serverNow: number;
  /** Everyone in the Lobby, to name the leader and show each Purse and Squad. */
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
 * The live Auction: the score bug (Sold, Unsold, Left), the Lot stage with its sash and draining bar, the bid bar,
 * and the rail of Franchise plaques. Squads, the Sold list and the Lots left open in drawers that leave the Bid
 * button reachable. The ticking digits are hidden from assistive technology; bids and sales are announced politely
 * by the screen, and the Bid button stays in place, marked unavailable (with the reason) rather than removed.
 *
 * @param props - The Auction, the server's time, the Participants, the viewer's id and the bid callback.
 * @returns The Auction view.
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
  const [drawer, setDrawer] = useState<DrawerSpec>(null);
  const lot = auction.lot;
  const opensIn = useCountdown(lot?.opensAt ?? null, serverNow, { now, tickMs });
  const endsIn = useCountdown(lot?.endsAt ?? null, serverNow, { now, tickMs });
  const anchor = useClockAnchor(
    `${lot?.lot}:${lot?.endsAt}:${serverNow}`,
    endsIn ?? 0,
    lot?.set === ACCELERATED_ROUND ? ACCELERATED_COUNTDOWN_MS : COUNTDOWN_MS,
  );
  const held = useHeldResult(auction.lastResult);
  const mode = stageModeOf({ hasLot: lot !== null, finished: auction.finished, held });
  const me = participants.find((person) => person.id === youId);
  const out = me ? outReasonOf(me) : null;
  const sold = soldEntries(participants);
  const left = Math.max(0, auction.lotsTotal - auction.lotsDone);
  const winner = participants.find((person) => person.id === auction.lastResult?.winnerId);
  const previewing = (opensIn ?? 0) > 0;
  const closed = (endsIn ?? 0) === 0;
  const reason =
    lot && mode === "live"
      ? bidBlockReason({
          previewing,
          closed,
          leading: lot.leaderId === youId,
          nextBidLakh: lot.nextBidLakh,
          purseLakh: me?.purseLakh ?? 0,
          squad: (me?.squad ?? []).map((entry) => entry.cricketer),
          cricketer: lot.cricketer,
        })
      : null;
  const drawerPerson =
    drawer?.kind === "seat" ? participants.find((person) => person.id === drawer.id) : undefined;
  const drawerTitle =
    drawer?.kind === "sold"
      ? "Sold"
      : drawer?.kind === "left"
        ? "Lots left"
        : drawerPerson?.franchise
          ? franchiseName(drawerPerson.franchise)
          : "Squad";
  /** Opens a drawer. */
  const open = (spec: DrawerSpec) => setDrawer(spec);
  const leaderPerson = participants.find(
    (person) => person.id === (mode === "live" ? lot?.leaderId : held?.winnerId),
  );
  return (
    <div className="auction" data-franchise={leaderPerson?.franchise ?? undefined}>
      <ul className="bug" aria-label="Auction status">
        <li className="bug-lot">
          Lot {lot ? lot.lot : auction.lotsDone} of {auction.lotsTotal}
        </li>
        <li>
          <button type="button" aria-haspopup="dialog" onClick={() => open({ kind: "sold" })}>
            <strong className="tabular">{sold.length}</strong> Sold
          </button>
        </li>
        <li className="bug-stat">
          <strong className="tabular">{Math.max(0, auction.lotsDone - sold.length)}</strong> Unsold
        </li>
        <li>
          <button type="button" aria-haspopup="dialog" onClick={() => open({ kind: "left" })}>
            <strong className="tabular">{left}</strong> Left
          </button>
        </li>
      </ul>
      <div className="auction-grid">
        <div className="auction-main">
          <AuctionStage
            mode={mode}
            lot={lot}
            held={held}
            participants={participants}
            youId={youId}
            opensIn={opensIn}
            endsIn={endsIn}
            anchor={anchor}
            lotsDone={auction.lotsDone}
          />
          <div
            className="bidbar"
            data-franchise={me?.franchise ?? undefined}
            data-out={out ? "" : undefined}
            data-idle={mode === "live" ? undefined : ""}
          >
            {out && me ? (
              <div className="halt" data-kind={out === "Squad full" ? "squad" : "purse"}>
                <Glyph kind={out === "Squad full" ? "lock" : "coin"} />
                {out === "Squad full" ? (
                  <Pips count={me.squad.length} />
                ) : (
                  <span
                    className="halt-meter"
                    aria-hidden="true"
                    style={{ "--fill": purseFractionOf(me.purseLakh) } as React.CSSProperties}
                  />
                )}
                <strong className="tabular" aria-hidden="true">
                  {out === "Squad full"
                    ? `${me.squad.length}/${SQUAD_SIZE}`
                    : formatLakh(me.purseLakh)}
                </strong>
                <span className="visually-hidden">
                  You are out of this Auction.{" "}
                  {out === "Squad full"
                    ? `Your Squad is full: ${me.squad.length} of ${SQUAD_SIZE} Cricketers.`
                    : `Your Purse is empty: ${formatLakh(me.purseLakh)} left, below the cheapest Base Price.`}{" "}
                  You can keep watching every bid.
                </span>
              </div>
            ) : lot && mode === "live" ? (
              <>
                <button
                  type="button"
                  className="button bid"
                  aria-disabled={reason ? "true" : undefined}
                  aria-describedby={reason ? reasonId : undefined}
                  onClick={() => {
                    if (!reason) onBid(lot.lot, lot.nextBidLakh);
                  }}
                >
                  Bid {formatLakh(lot.nextBidLakh)}
                </button>
                {reason ? (
                  <p id={reasonId} className="muted bid-reason">
                    {reason}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="wait">{mode === "done" ? "Auction over" : "Next Lot coming up"}</p>
            )}
          </div>
          {auction.lastResult ? (
            <p className="muted">
              {auction.lastResult.amountLakh
                ? `${auction.lastResult.cricketerName} sold to ${winner?.name ?? "a Participant"} for ${formatLakh(auction.lastResult.amountLakh)}.`
                : `${auction.lastResult.cricketerName} went unsold.`}
            </p>
          ) : null}
          {me ? (
            <p>
              <span className="muted">Your Purse</span> <strong>{formatLakh(me.purseLakh)}</strong>{" "}
              <span className="muted">Squad</span>{" "}
              <strong>
                {me.squad.length} of {SQUAD_SIZE}
              </strong>
            </p>
          ) : null}
        </div>
        <AuctionRail
          participants={participants}
          youId={youId}
          leaderId={mode === "live" ? (lot?.leaderId ?? null) : null}
          onOpen={(id) => open({ kind: "seat", id })}
        />
      </div>
      <Drawer
        open={drawer !== null}
        title={drawerTitle}
        modal={mode === "done"}
        onClose={() => setDrawer(null)}
      >
        {drawer?.kind === "sold" ? <SoldList entries={sold} /> : null}
        {drawer?.kind === "left" ? <LeftList upcoming={auction.upcoming} leftCount={left} /> : null}
        {drawerPerson ? <SquadTeam key={drawerPerson.id} squad={drawerPerson.squad} /> : null}
      </Drawer>
    </div>
  );
}
