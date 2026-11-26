// @test:PORT-01
// @test:PORT-02
// @test:PORT-03
// @test:PORT-04
// @test:PORT-05
// @test:PORT-06
// @test:PORT-07
// @test:PORT-08
// @test:T-P6
import { describe, expect, it } from "bun:test";
import { COURSES } from "../../src/prototype/domain/data";
import {
  courseLabel,
  createDemoStore,
  formatMinute,
} from "../../src/prototype/services/demo-store";

describe("demo store", () => {
  it("login invalid keeps role null and sets username error", () => {
    const store = createDemoStore();
    store.dispatch("demoLogin", { username: "bukan" });
    expect(store.state().role).toBeNull();
    expect(store.errors().username).toContain("Use one of the demo account names");
  });

  it("valid demo entry goes to Home", () => {
    const store = createDemoStore();
    store.dispatch("demo", { role: "BAAK" });
    expect(store.state().page).toBe("Home");
  });

  it("decision requires reason before rejecting", () => {
    const store = createDemoStore();
    store.dispatch("decision", { ticketId: 1, decision: false });
    expect(store.errors().reason).toBeDefined();
    expect(store.state().tickets[0].status).toBe("Awaiting approval");
    store.dispatch("decision", { ticketId: 1, decision: false, reason: "alasan" });
    expect(store.state().tickets[0].status).toBe("Rejected");
  });

  it("preference rejects invalid minute tick", () => {
    const store = createDemoStore();
    store.dispatch("preference", { prefDay: "Monday", from: "08:33", to: "10:00" });
    expect(store.errors().from).toBeDefined();
    expect(store.state().pref).toHaveLength(0);
    store.dispatch("preference", { prefDay: "Monday", from: "08:30", to: "10:00" });
    expect(store.state().pref).toHaveLength(1);
  });

  it("undo/redo staged slots", () => {
    const store = createDemoStore();
    store.dispatch("stage", { unassigned: "Sample course A", placeSlot: "Monday 07.00" });
    store.dispatch("stage", { unassigned: "Sample course B", placeSlot: "Tuesday 09.00" });
    store.dispatch("stage", { unassigned: "Sample course C", placeSlot: "Wednesday 11.00" });
    expect(store.state().staged).toHaveLength(3);
    store.dispatch("undo");
    expect(store.state().staged).toHaveLength(2);
    expect(store.state().redo).toHaveLength(1);
    store.dispatch("redo");
    expect(store.state().staged).toHaveLength(3);
  });

  it("generate sets job then settles after 2200ms", async () => {
    const store = createDemoStore();
    store.dispatch("generate");
    expect(store.state().job).toBe(true);
    expect(store.sheet()?.kind).toBe("generating");
    await new Promise((r) => setTimeout(r, 2300));
    expect(store.state().allocated).toBe(297);
    expect(store.state().job).toBe(false);
    expect(store.sheet()).toBeNull();
  });

  it("stage and commit to 300 then submit for review", async () => {
    const store = createDemoStore();
    store.dispatch("generate");
    await new Promise((r) => setTimeout(r, 2300));
    store.dispatch("stage", { unassigned: "Sample course A", placeSlot: "commit slot 1" });
    store.dispatch("stage", { unassigned: "Sample course B", placeSlot: "commit slot 2" });
    store.dispatch("stage", { unassigned: "Sample course C", placeSlot: "commit slot 3" });
    store.dispatch("commitDraft");
    expect(store.state().allocated).toBe(300);
    expect(store.state().staged).toHaveLength(0);
    expect(store.state().committed).toHaveLength(3);
    store.dispatch("submitMaster");
    expect(store.state().review).toBe(true);
  });

  it("pure helpers", () => {
    expect(formatMinute(420)).toBe("07.00");
    expect(courseLabel(COURSES[0])).toBe("07.00–08.40");
  });
});
