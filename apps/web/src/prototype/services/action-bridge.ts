import type { CalendarMode, DemoPage, Role } from "../domain/models";
import type { DemoStore } from "./demo-store";

function value(id: string): string {
  if (typeof document === "undefined") {
    return "";
  }
  const el = document.querySelector(id);
  if (!el) {
    return "";
  }
  return (el as HTMLInputElement).value.trim();
}

function checked(id: string): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const el = document.querySelector(id);
  if (!el) {
    return false;
  }
  return (el as HTMLInputElement).checked === true;
}

export function runAction(store: DemoStore, action: string): void {
  const [cmd, x, y] = action.split(":");

  switch (cmd) {
    case "demo":
      store.dispatch("demo", { role: x as Role });
      break;
    case "demoLogin":
      store.dispatch("demoLogin", { username: value("#username") });
      break;
    case "nav":
    case "leave":
      store.dispatch(cmd, { page: x as DemoPage });
      break;
    case "mode":
      store.dispatch("mode", { mode: x as CalendarMode });
      break;
    case "day":
      store.dispatch("day", { day: Number(x) });
      break;
    case "course":
    case "reschedule":
    case "swap":
      store.dispatch(cmd, { courseIndex: Number(x) });
      break;
    case "preview": {
      const scope = value("#scope");
      const target = value("#target");
      store.dispatch("preview", {
        courseIndex: Number(x),
        ...(scope ? { scope: scope as "Incidental" | "Permanent" } : {}),
        ...(target ? { target } : {}),
        swap: y === "1",
      });
      break;
    }
    case "ticket":
      store.dispatch("ticket", { ticketId: Number(x) });
      break;
    case "decision": {
      const reason = value("#reason");
      store.dispatch("decision", {
        ticketId: Number(x),
        decision: y === "1",
        ...(reason ? { reason } : {}),
      });
      break;
    }
    case "preference": {
      const prefDay = value("#prefday");
      const from = value("#from");
      const to = value("#to");
      store.dispatch("preference", {
        ...(prefDay ? { prefDay } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      });
      break;
    }
    case "saveSettings":
      store.dispatch("saveSettings", {
        settings: { motion: checked("#motionSetting"), ambient: checked("#ambientSetting") },
      });
      break;
    case "stage": {
      const unassigned = value("#unassigned");
      const placeSlot = value("#placeSlot");
      store.dispatch("stage", {
        ...(unassigned ? { unassigned } : {}),
        ...(placeSlot ? { placeSlot } : {}),
      });
      break;
    }
    case "generate":
      store.dispatch("generate", { seed: Number(value("#seed")) });
      break;
    case "entity":
      store.dispatch("entity", { entityIndex: Number(x) });
      break;
    case "home":
    case "login":
    case "motion":
    case "close":
    case "prev":
    case "next":
    case "send":
    case "cancel":
    case "history":
    case "notifications":
    case "read":
    case "profile":
    case "settings":
    case "export":
    case "print":
    case "csv":
    case "generator":
    case "place":
    case "undo":
    case "redo":
    case "saveDraft":
    case "commitDraft":
    case "submitMaster":
    case "masterReview":
    case "publish":
    case "revision":
    case "import":
    case "validateImport":
    case "importCommit":
      store.dispatch(cmd);
      break;
    default:
      break;
  }
}
