import { bindings, defineConfig } from "cf/config";
import { gameWorker } from "./cloudflare.game.config.ts";

export default defineConfig({
  worker: {
    name: "ipl-sim",
    compatibilityDate: "2026-12-01",
    env: { GAME: bindings.worker({ worker: gameWorker }) },
  },
});
