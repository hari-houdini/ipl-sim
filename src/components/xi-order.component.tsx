import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from "react";
import Tip from "./tip.component";
import { Action, Armbands, Glyph, Named, Who } from "./xi-parts.component";
import type { XiPicker } from "./xi-picks.service";

/** How far a pointer must travel before a press becomes a drag, in pixels. */
const DRAG_START = 6;
/** How close to the top or bottom of the screen a drag starts to scroll the page, in pixels. */
const SCROLL_EDGE = 110;
/** How far the page scrolls on each pointer move near an edge, in pixels. */
const SCROLL_STEP = 14;
/** How far outside the list a drop still counts, in pixels. */
const DROP_MARGIN = 40;

/** A pointer drag in progress. */
interface Drag {
  /** Who is being dragged. */
  id: string;
  /** The place it came from. */
  from: number;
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
export default function Order({ picker }: { picker: XiPicker }) {
  const root = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [held, setHeld] = useState<{ id: string; from: number } | null>(null);
  const tipBase = useId();
  // Nothing stays picked up once it has left the XI or the XI can no longer change.
  if (held && (picker.frozen || !picker.xi.includes(held.id))) setHeld(null);

  const dragging = drag !== null;
  const say = useRef(picker.say);
  say.current = picker.say;
  // Escape cancels a drag wherever focus is (not every browser focuses a pressed button).
  useEffect(() => {
    if (!dragging) return;
    /**
     * Drops the drag, leaving the order as it was.
     *
     * @param event - The key press.
     */
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDrag(null);
      say.current("Drag cancelled.");
    };
    document.addEventListener("keydown", cancel);
    return () => document.removeEventListener("keydown", cancel);
  }, [dragging]);

  /**
   * Says whether the pointer is still over the batting order.
   *
   * @param event - The pointer move.
   * @returns True when letting go here would move the Cricketer.
   */
  const overList = (event: PointerEvent) => {
    const box = root.current?.querySelector(".drag-list")?.getBoundingClientRect();
    return (
      !!box &&
      event.clientX >= box.left - DROP_MARGIN &&
      event.clientX <= box.right + DROP_MARGIN &&
      event.clientY >= box.top - DROP_MARGIN &&
      event.clientY <= box.bottom + DROP_MARGIN
    );
  };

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
    setHeld(null);
    if (event.clientY < SCROLL_EDGE) window.scrollBy(0, -SCROLL_STEP);
    else if (event.clientY > window.innerHeight - SCROLL_EDGE) window.scrollBy(0, SCROLL_STEP);
    setDrag({ ...drag, offset, over: overList(event) ? nearest(event) : drag.from });
  };

  /** Ends a drag, moving the Cricketer to where they were let go. */
  const release = () => {
    if (drag && dragged.current) picker.move(drag.id, drag.over);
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
    if (picker.frozen) return picker.say(picker.frozen);
    if (!held) {
      setHeld({ id, from: index });
      picker.say(`Picked up ${picker.nameOf(id)}. Press another place, or use the arrow keys.`);
      return;
    }
    if (held.id !== id) picker.move(held.id, index);
    else picker.say(`${picker.nameOf(id)} put down at ${index + 1}.`);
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
      picker.move(id, index + step);
    } else if (event.key === "Escape") {
      picker.move(id, held.from, `${picker.nameOf(id)} put back at ${held.from + 1}.`);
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
        ...picker.slides(id),
        translate:
          drag?.id === id && dragged.current ? `${drag.offset.x}px ${drag.offset.y}px` : undefined,
      }}
    >
      <Tip
        id={`${tipBase}-${index}`}
        tip={picker.frozen ?? ""}
        quiet={!picker.frozen}
        className="tip-start"
      >
        <button
          type="button"
          className="drag-handle"
          aria-pressed={held?.id === id}
          aria-label={
            held && held.id !== id
              ? `Move ${picker.nameOf(held.id)} to number ${index + 1}`
              : `Reorder ${picker.nameOf(id)}, number ${index + 1}`
          }
          aria-disabled={picker.frozen ? true : undefined}
          aria-describedby={picker.frozen ? `drag-help ${tipBase}-${index}` : "drag-help"}
          onClick={() => press(id, index)}
          onKeyDown={(event) => {
            dragged.current = false;
            keys(event, id, index);
          }}
          onPointerDown={(event) => {
            dragged.current = false;
            if (event.button !== 0 || picker.frozen) return;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            setDrag({
              id,
              from: index,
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
      </Tip>
      <Who cricketer={picker.cricketerOf(id)} />
      <span className="xi-actions">
        <Armbands picker={picker} id={id} />
        <Action
          label={`Remove ${picker.nameOf(id)}`}
          tip="Remove from XI"
          refusal={picker.frozen}
          onPress={() => picker.toggle(id)}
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
      {picker.xi.length === 0 ? (
        <p className="xi-empty">
          <Glyph name="plus" />
          No one in your XI yet. Add Cricketers from the bench with +.
        </p>
      ) : (
        <ol className="drag-list">{picker.xi.map(row)}</ol>
      )}
      <div className="impact-slot" data-filled={picker.impactPlayer ? true : undefined}>
        <Named word="Impact Player">
          <span className="impact-mark">
            <Glyph name="impact" />
          </span>
        </Named>
        {picker.impactPlayer ? (
          <>
            <span className="visually-hidden">Impact Player:</span>
            <Who cricketer={picker.cricketerOf(picker.impactPlayer)} />
            <Action
              label={`Clear Impact Player ${picker.nameOf(picker.impactPlayer)}`}
              tip="Clear Impact Player"
              refusal={picker.frozen}
              onPress={() => picker.setImpact(null)}
            >
              <Glyph name="minus" />
            </Action>
          </>
        ) : (
          <span className="muted">No Impact Player. Press the bolt on a bench Cricketer.</span>
        )}
      </div>
    </div>
  );
}
