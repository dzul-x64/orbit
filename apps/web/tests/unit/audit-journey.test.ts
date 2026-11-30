import { expect, test } from "bun:test";
import { durationFor, poseFor, stageFor } from "../../src/public/journey";

test("public signatures move at distinct speeds and start from the interrupted pose", () => {
  const routes = ["/tentang-sistem", "/ekosistem", "/cara-kerja", "/demo"] as const;
  expect(new Set(routes.map(path => durationFor(path, "satellite", "full"))).size).toBe(4);
  const interrupted = { dive: .46, planes: .28, cue: .11 };
  expect(poseFor("/demo", interrupted, 0)).toEqual(interrupted);
  expect(poseFor("/", interrupted, 1)).toEqual({ dive: 0, planes: 0, cue: 0 });
  expect(stageFor("/", .5)).toBe("reintegrate");
});
