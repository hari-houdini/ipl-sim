/** The Cloudflare free-plan daily limits that matter to a Lobby (see docs/research/stack-and-hosting.md). */
export const FREE_QUOTA = {
  workerRequestsPerDay: 100_000,
  doRequestsPerDay: 100_000,
  rowsWrittenPerDay: 100_000,
  gbSecondsPerDay: 13_000,
} as const;

/** Memory a Durable Object is assumed to be billed for, in gigabytes (128 MB; not confirmed by Cloudflare's pages). */
export const DO_MEMORY_GB = 0.125;

/** What a load run counted, added up over all its Lobbies. */
export interface Measured {
  /** How many Lobbies ran at once. */
  lobbies: number;
  /** How long the run lasted. */
  seconds: number;
  /** Requests that reached the web Worker. */
  workerRequests: number;
  /** Requests that reached a room (Worker requests plus alarms). */
  doRequests: number;
  /** SQLite rows the rooms wrote. */
  rowsWritten: number;
  /** Seconds the rooms were awake and in memory, added over all Lobbies. */
  activeSeconds: number;
}

/** A quota the estimate checks. */
type QuotaName = "workerRequests" | "doRequests" | "rowsWritten" | "gbSeconds";

/** Usage of each quota by one Lobby over one hour. */
type PerLobbyHour = Record<QuotaName, number>;

/** The result of an estimate. */
export interface Estimate {
  perLobbyHour: PerLobbyHour;
  /** How many Lobby-hours a day each quota allows on its own. */
  lobbyHoursPerDay: PerLobbyHour;
  /** The quota that runs out first. */
  limitedBy: QuotaName;
  /** Lobby-hours a day before the first quota runs out. */
  maxLobbyHoursPerDay: number;
}

/**
 * Scales a short run up to what one Lobby would use in an hour, and says how many Lobby-hours a day the
 * free plan would allow. The scaling is linear, so it is only as good as the run was typical.
 *
 * @param m - The totals the load run counted.
 * @returns Per-Lobby-hour usage, the Lobby-hours each quota allows, and which quota binds first.
 * @throws When the run has no Lobbies or no duration, since nothing can be scaled from it.
 */
export function estimate(m: Measured): Estimate {
  if (m.lobbies <= 0) throw new Error("estimate needs at least one of lobbies");
  if (m.seconds <= 0) throw new Error("estimate needs a positive number of seconds");
  /** Scales a total counted over the whole run to one Lobby for one hour. */
  const toHour = (total: number) => (total / m.lobbies / m.seconds) * 3600;
  const perLobbyHour: PerLobbyHour = {
    workerRequests: toHour(m.workerRequests),
    doRequests: toHour(m.doRequests),
    rowsWritten: toHour(m.rowsWritten),
    gbSeconds: toHour(m.activeSeconds) * DO_MEMORY_GB,
  };
  const limit: PerLobbyHour = {
    workerRequests: FREE_QUOTA.workerRequestsPerDay,
    doRequests: FREE_QUOTA.doRequestsPerDay,
    rowsWritten: FREE_QUOTA.rowsWrittenPerDay,
    gbSeconds: FREE_QUOTA.gbSecondsPerDay,
  };
  const names = Object.keys(limit) as QuotaName[];
  const lobbyHoursPerDay = Object.fromEntries(
    names.map((n) => [
      n,
      perLobbyHour[n] === 0 ? Number.POSITIVE_INFINITY : limit[n] / perLobbyHour[n],
    ]),
  ) as PerLobbyHour;
  const limitedBy = names.reduce((a, b) => (lobbyHoursPerDay[b] < lobbyHoursPerDay[a] ? b : a));
  return {
    perLobbyHour,
    lobbyHoursPerDay,
    limitedBy,
    maxLobbyHoursPerDay: lobbyHoursPerDay[limitedBy],
  };
}
