/** One message to a browser: its kind, its delta number and its body. */
export interface Frame {
  /** The kind of message, such as `delta` or `snapshot`. */
  event: string;
  /** The delta number (the room's newest number for a snapshot). Browsers send it back as `Last-Event-ID` when they reconnect. */
  seq: number;
  /** The message body. */
  data: unknown;
}

/**
 * Formats one message as a server-sent event. JSON escapes line breaks, so the body always stays on one `data:` line.
 *
 * @param frame - The message.
 * @returns The text to write to the stream.
 */
export function sseFrame(frame: Frame): string {
  return `id: ${frame.seq}\nevent: ${frame.event}\ndata: ${JSON.stringify(frame.data)}\n\n`;
}

/**
 * Formats one message as a WebSocket text frame carrying the same three parts.
 *
 * @param frame - The message.
 * @returns The JSON text to send.
 */
export function wsFrame(frame: Frame): string {
  return JSON.stringify(frame);
}
