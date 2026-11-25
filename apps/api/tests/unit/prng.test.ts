import { describe, expect, it } from "bun:test";
import { DeterministicPRNG } from "../../src/domain/solver/prng";

describe("DeterministicPRNG", () => {
  it("next() returns float in [0, 1)", () => {
    const prng = new DeterministicPRNG(12345);
    for (let i = 0; i < 1000; i++) {
      const v = prng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("same seed produces same sequence", () => {
    const a = new DeterministicPRNG(999);
    const b = new DeterministicPRNG(999);
    for (let i = 0; i < 50; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it("different seeds produce different sequences", () => {
    const a = new DeterministicPRNG(1);
    const b = new DeterministicPRNG(2);
    let differ = false;
    for (let i = 0; i < 50; i++) {
      if (a.next() !== b.next()) {
        differ = true;
      }
    }
    expect(differ).toBe(true);
  });

  it("shuffle returns new array without mutating input", () => {
    const prng = new DeterministicPRNG(7);
    const input = [1, 2, 3, 4, 5];
    const before = [...input];
    const shuffled = prng.shuffle(input);
    expect(shuffled).not.toBe(input);
    expect(input).toEqual(before);
    expect([...shuffled].sort()).toEqual(before);
  });

  it("shuffle is deterministic for same seed", () => {
    const input = ["a", "b", "c", "d", "e"];
    const a = new DeterministicPRNG(42).shuffle(input);
    const b = new DeterministicPRNG(42).shuffle(input);
    expect(a).toEqual(b);
  });
});
