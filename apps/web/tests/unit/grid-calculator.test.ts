import { describe, expect, it } from "bun:test";
import { toGridRow } from "../../src/services/grid-calculator";

describe("toGridRow", () => {
  it("maps 07:00-07:05 (row 1) to rows 1-2", () => {
    expect(toGridRow(0, 5)).toEqual({ rowStart: 1, rowEnd: 2 });
  });

  it("maps 07:05-07:10 (row 2) to rows 2-3", () => {
    expect(toGridRow(5, 5)).toEqual({ rowStart: 2, rowEnd: 3 });
  });

  it("maps 07:00-07:30 to rows 1-7", () => {
    expect(toGridRow(0, 30)).toEqual({ rowStart: 1, rowEnd: 7 });
  });

  it("maps 08:00-08:10 to rows 13-15", () => {
    expect(toGridRow(60, 10)).toEqual({ rowStart: 13, rowEnd: 15 });
  });

  it("maps 17:55-18:00 (last tick) to rows 131-132", () => {
    expect(toGridRow(650, 5)).toEqual({ rowStart: 131, rowEnd: 132 });
  });
});
