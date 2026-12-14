import { defineWorker, exports } from "cf/config";

/** The game Worker: one Durable Object room per Lobby, no public address. */
export const gameWorker = defineWorker({
  name: "ipl-sim-game",
  compatibilityDate: "2026-12-01",
  entrypoint: "./src/server/game/game.worker.ts",
  exports: { default: exports.worker(), GameRoom: exports.durableObject({ storage: "sqlite" }) },
});
