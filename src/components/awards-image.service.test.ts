// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AwardsView } from "../server/protocol/protocol.schema";
import { awardsSvg, downloadSvg } from "./awards-image.service";

afterEach(() => vi.unstubAllGlobals());

const AWARDS: AwardsView = {
  champion: "MI",
  orangeCap: null,
  purpleCap: null,
  mostValuable: null,
  emerging: null,
  bestBuy: null,
  squadValue: null,
};

describe("the shareable image", () => {
  it("is a self-contained SVG with the Lobby code and the champion", () => {
    const svg = awardsSvg(AWARDS, "ABC234", (code) => (code === "MI" ? "Ann" : null));
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    expect(svg).toContain("Lobby ABC234");
    expect(svg).toContain("MI (Ann) won the Final.");
    expect(svg).toContain("Not awarded");
  });

  it("is saved on this device through a temporary link, and the link is cleaned up", () => {
    const create = vi.fn(() => "blob:fake");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    downloadSvg("<svg/>", "awards.svg");
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith("blob:fake");
  });
});
