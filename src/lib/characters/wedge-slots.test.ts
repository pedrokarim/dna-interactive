import { describe, expect, it } from "vitest";
import { wedgeSlotAt } from "./wedge-slots";

describe("wedgeSlotAt", () => {
  it("rend la case demandée, ou une case vide à la bonne position", () => {
    const slots = [{ position: 2, item: "mods-1", track: 3 }];
    expect(wedgeSlotAt(slots, 2)).toEqual({ position: 2, item: "mods-1", track: 3 });
    expect(wedgeSlotAt(slots, 7)).toEqual({ position: 7, item: null, track: null });
  });
});
