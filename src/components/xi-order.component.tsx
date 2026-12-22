import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { Action, Armbands, Glyph, Named, Who } from "./xi-parts.component";
import type { XiPicker } from "./xi-picks.service";

/** How far a pointer must travel before a press becomes a drag, in pixels. */
const DRAG_START = 6;
/** How close to the top or bottom of the screen a drag starts to scroll the page, in pixels. */
const SCROLL_EDGE = 110;
/** How far the page scrolls on each pointer move near an edge, in pixels. */
const SCROLL_STEP = 14;

/** A pointer drag in progress. */
interface Drag {
  /** Who is being dragged. */
  id: string;
  /** Where the pointer went down, in page pixels. */
  start: { x: number; y: number };
  /** How far it has moved since. */
  offset: { x: number; y: number };
  /** The place it would land on. */
  over: number;
}

/**
 * The batting order. Drag a handle; or press it and then press another (no dragging needed); or press it and use the
 * arrow keys. Escape puts the Cricketer back.
 *
 * @param props - The choices.
 * @returns The numbered list and the Impact Player's place.
 */
export default function Order({ xi }: { xi: XiPicker }) {
  const root = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [held, setHeld] = useState<{ id: string; from: number } | null>(null);

  /**
   * Finds the place whose centre is nearest the pointer.
   *
   * @param event - The pointer move.
   * @returns The place, counted from 0.
   */
  const nearest = (event: PointerEvent) => {
    const distances = Array.from(root.current?.querySelectorAll("[data-row]") ?? []).map((row) => {
      const box = row.getBoundingClientRect();
      // The dragged row has moved with the pointer, so measure its own place from where it started.
      const moved = row.hasAttribute("data-held") && drag ? drag.offset : { x: 0, y: 0 };
      return Math.hypot(
        event.clientX - (box.left - moved.x + box.width / 2),
        event.clientY - (box.top - moved.y + box.height / 2),
      );
    });
    return distances.indexOf(Math.min(...distances));
  };

  /**
   * Follows the pointer while dragging, scrolling the page near its edges.
   *
   * @param event - The pointer move.
   */
  const follow = (event: PointerEvent) => {
    if (!drag) return;
    const offset = { x: event.pageX - drag.start.x, y: event.pageY - drag.start.y };
    if (!dragged.current && Math.hypot(offset.x, offset.y) < DRAG_START) return;
    dragged.current = true;
    if (event.clientY < SCROLL_EDGE) window.scrollBy(0, -SCROLL_STEP);
    else if (event.clientY > window.innerHeight - SCROLL_EDGE) window.scrollBy(0, SCROLL_STEP);
    setDrag({ ...drag, offset, over: nearest(event) });
  };

  /** Ends a drag, moving the Cricketer to where they were let go. */
  const release = () => {
    if (drag && dragged.current) xi.move(drag.id, drag.over);
    setDrag(null);
  };

  /**
   * Picks up, or drops what is held onto this place. A press covers mouse, touch and keyboard.
   *
   * @param id - The row's Cricketer.
   * @param index - The row's place.
   */
  const press = (id: string, index: number) => {
    if (dragged.current) return;
    if (xi.frozen) return xi.say(xi.frozen);
    // Whoever was picked up may have been removed since.
    if (!held || !xi.xi.includes(held.id)) {
      setHeld({ id, from: index });
      xi.say(`Picked up ${xi.nameOf(id)}. Press another place, or use the arrow keys.`);
      return;
    }
    if (held.id !== id) xi.move(held.id, index);
    else xi.say(`${xi.nameOf(id)} put down at ${index + 1}.`);
    setHeld(null);
  };

  /**
   * Arrow keys move a held Cricketer; Escape returns them.
   *
   * @param event - The key press.
   * @param id - The row's Cricketer.
   * @param index - The row's place.
   */
  const keys = (event: KeyboardEvent, id: string, index: number) => {
    if (held?.id !== id) return;
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
    if (step) {
      event.preventDefault();
      xi.move(id, index + step);
    } else if (event.key === "Escape") {
      xi.move(id, held.from);
      xi.say(`${xi.nameOf(id)} put back at ${held.from + 1}.`);
      setHeld(null);
    }
  };

  /**
   * Draws one row of the order.
   *
   * @param id - The row's Cricketer.
   * @param index - The row's place.
   * @returns The row.
   */
  const row = (id: string, index: number) => (
    <li
      key={id}
      data-row
      className="xi-row"
      data-held={drag?.id === id || held?.id === id || undefined}
      data-over={
        drag && dragged.current && drag.id !== id && drag.over === index ? true : undefined
      }
      style={{
        ...xi.slides(id),
        translate:
          drag?.id === id && dragged.current ? `${drag.offset.x}px ${drag.offset.y}px` : undefined,
      }}
    >
      <button
        type="button"
        className="drag-handle"
        aria-pressed={held?.id === id}
        aria-label={
          held && held.id !== id && xi.xi.includes(held.id)
            ? `Move ${xi.nameOf(held.id)} to number ${index + 1}`
            : `Reorder ${xi.nameOf(id)}, number ${index + 1}`
        }
        aria-disabled={xi.frozen ? true : undefined}
        aria-describedby="drag-help"
        onClick={() => press(id, index)}
        onKeyDown={(event) => {
          dragged.current = false;
          keys(event, id, index);
        }}
        onPointerDown={(event) => {
          dragged.current = false;
          if (event.button !== 0 || xi.frozen) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          setDrag({
            id,
            start: { x: event.pageX, y: event.pageY },
            offset: { x: 0, y: 0 },
            over: index,
          });
        }}
        onPointerMove={follow}
        onPointerUp={release}
        onPointerCancel={() => setDrag(null)}
      >
        <span aria-hidden="true">{index + 1}</span>
        <Glyph name="grip" />
      </button>
      <Who cricketer={xi.cricketerOf(id)} />
      <span className="xi-actions">
        <Armbands xi={xi} id={id} />
        <Action
          label={`Remove ${xi.nameOf(id)}`}
          tip="Remove from XI"
          refusal={xi.frozen}
          onPress={() => xi.toggle(id)}
        >
          <Glyph name="minus" />
        </Action>
      </span>
    </li>
  );

  return (
    <div ref={root} className="order">
      <p className="visually-hidden" id="drag-help">
        Drag, or press and then press another place. After pressing, arrow keys also move and Escape
        cancels.
      </p>
      {xi.xi.length === 0 ? (
        <p className="xi-empty">
          <Glyph name="plus" />
          No one in your XI yet. Add players from the bench with +.
        </p>
      ) : (
        <ol className="drag-list">{xi.xi.map(row)}</ol>
      )}
      <div className="impact-slot" data-filled={xi.impactPlayer ? true : undefined}>
        <Named word="Impact Player">
          <span className="impact-mark">
            <Glyph name="impact" />
          </span>
        </Named>
        {xi.impactPlayer ? (
          <>
            <span className="visually-hidden">Impact Player:</span>
            <Who cricketer={xi.cricketerOf(xi.impactPlayer)} />
            <Action
              label={`Clear Impact Player ${xi.nameOf(xi.impactPlayer)}`}
              tip="Clear Impact Player"
              refusal={xi.frozen}
              onPress={() => xi.setImpact(null)}
            >
              <Glyph name="minus" />
            </Action>
          </>
        ) : (
          <span className="muted">No Impact Player. Press the bolt on a bench player.</span>
        )}
      </div>
    </div>
  );
}
