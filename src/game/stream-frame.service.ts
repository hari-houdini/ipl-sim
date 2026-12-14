/**
 * Formats one message as a server-sent event. JSON escapes line breaks, so the body always stays on one `data:` line.
 *
 * @param event - The kind of message, such as `delta` or `snapshot`.
 * @param seq - The delta number (the room's head number for a snapshot). Browsers send it back as `Last-Event-ID` when they reconnect.
 * @param data - The message body.
 * @returns The text to write to the stream.
 */
export function sseFrame(event: string, seq: number, data: unknown): string {
  return `id: ${seq}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * Formats one message as a WebSocket text frame carrying the same three parts.
 *
 * @param event - The kind of message.
 * @param seq - The delta number.
 * @param data - The message body.
 * @returns The JSON text to send.
 */
export function wsFrame(event: string, seq: number, data: unknown): string {
  return JSON.stringify({ event, seq, data });
}
