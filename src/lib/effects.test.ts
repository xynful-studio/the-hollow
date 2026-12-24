import { describe, it, expect } from "vitest";
import { computeBoons, boonLevel, type OwnedCard } from "./effects";

function owned(boonKey: string, level: number): OwnedCard {
  return { boonKey, level };
}

describe("computeBoons", () => {
  it("gives base boons with nothing owned", () => {
    const boons = computeBoons([]);
    expect(boons.peeks).toBe(0);
    expect(boons.lossBonus).toBe(0);
    expect(boons.clockSpeed).toBe(1);
    expect(boons.winMultiplier).toBe(1);
    expect(boons.jokers).toBe(0);
    expect(boons.undos).toBe(0);
  });

  it("scales every critter by its level (DESIGN.md section 4)", () => {
    expect(computeBoons([owned("peek", 1)]).peeks).toBe(1);
    expect(computeBoons([owned("forager", 1)]).lossBonus).toBe(2);
    expect(computeBoons([owned("deep_time", 1)]).clockSpeed).toBeCloseTo(0.95);
    expect(computeBoons([owned("glintsense", 1)]).winMultiplier).toBeCloseTo(1.05);

    expect(computeBoons([owned("peek", 4)]).peeks).toBe(4);
    expect(computeBoons([owned("forager", 4)]).lossBonus).toBe(8);
    expect(computeBoons([owned("deep_time", 4)]).clockSpeed).toBeCloseTo(0.8);
    expect(computeBoons([owned("glintsense", 4)]).winMultiplier).toBeCloseTo(1.2);
  });

  it("gives one Joker at L1-L3 and two at L4 (Soot)", () => {
    expect(computeBoons([owned("wildcard", 1)]).jokers).toBe(1);
    expect(computeBoons([owned("wildcard", 3)]).jokers).toBe(1);
    expect(computeBoons([owned("wildcard", 4)]).jokers).toBe(2);
  });

  it("gives Skein one free undo per level (DESIGN.md section 4)", () => {
    expect(computeBoons([owned("unweave", 1)]).undos).toBe(1);
    expect(computeBoons([owned("unweave", 2)]).undos).toBe(2);
    expect(computeBoons([owned("unweave", 4)]).undos).toBe(4);
  });

  it("combines the whole pack", () => {
    const boons = computeBoons([
      owned("peek", 2),
      owned("forager", 3),
      owned("deep_time", 1),
      owned("glintsense", 2),
      owned("wildcard", 4),
      owned("unweave", 2),
    ]);
    expect(boons.peeks).toBe(2);
    expect(boons.lossBonus).toBe(6);
    expect(boons.clockSpeed).toBeCloseTo(0.95);
    expect(boons.winMultiplier).toBeCloseTo(1.1);
    expect(boons.jokers).toBe(2);
    expect(boons.undos).toBe(2);
  });

  it("ignores item boon keys and takes the highest level", () => {
    const boons = computeBoons([owned("undo", 4), owned("extra_time", 2), owned("peek", 1), owned("peek", 3)]);
    expect(boons.peeks).toBe(3);
    expect(boons.jokers).toBe(0);
    expect(boons.undos).toBe(0);
  });

  it("treats level 0 as unowned", () => {
    expect(computeBoons([owned("wildcard", 0)]).jokers).toBe(0);
    expect(boonLevel([owned("peek", 0)], "peek")).toBe(0);
  });
});
