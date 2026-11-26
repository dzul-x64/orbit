// @impl:PORT-05
import { type Accessor, createSignal } from "solid-js";
import { COURSES, DAYS, INITIAL_STATE, ROLES } from "../domain/data";
import type { CalendarMode, Course, DemoPage, DemoState, Role, Ticket } from "../domain/models";
import { getPref, setPref } from "../infrastructure/preferences";

export type SheetKind =
  | "course"
  | "proposalReschedule"
  | "proposalSwap"
  | "preview"
  | "ticket"
  | "history"
  | "notifications"
  | "profile"
  | "settings"
  | "export"
  | "generator"
  | "generating"
  | "place"
  | "saveDraft"
  | "unsaved"
  | "import"
  | "validateImport"
  | "entity"
  | "masterReview";

export interface SheetState {
  kind: SheetKind;
  title: string;
  courseIndex?: number;
  ticketId?: number;
  swap?: boolean;
  entityIndex?: number;
}

export interface DispatchPayload {
  role?: Role;
  username?: string;
  page?: DemoPage;
  mode?: CalendarMode;
  day?: number;
  courseIndex?: number;
  swap?: boolean;
  scope?: "Incidental" | "Permanent";
  target?: string;
  ticketId?: number;
  decision?: boolean;
  reason?: string;
  prefDay?: string;
  from?: string;
  to?: string;
  settings?: { motion: boolean; ambient: boolean };
  unassigned?: string;
  placeSlot?: string;
  seed?: number;
  entityIndex?: number;
}

export interface DemoStore {
  state: Accessor<DemoState>;
  sheet: Accessor<SheetState | null>;
  errors: Accessor<Record<string, string>>;
  toastMessage: Accessor<string>;
  motionOff: Accessor<boolean>;
  ambientOff: Accessor<boolean>;
  dispatch: (command: string, payload?: DispatchPayload) => void;
  clearError: (field: string) => void;
}

function fmt(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
}

export function formatMinute(minutes: number): string {
  return fmt(minutes);
}

export function courseLabel(course: Course): string {
  return `${fmt(course.start)}–${fmt(course.start + course.dur)}`;
}

function cloneInitial(): DemoState {
  return {
    ...INITIAL_STATE,
    tickets: [...INITIAL_STATE.tickets],
    committed: [...INITIAL_STATE.committed],
    staged: [...INITIAL_STATE.staged],
    redo: [...INITIAL_STATE.redo],
    pref: [...INITIAL_STATE.pref],
  };
}

export function createDemoStore(): DemoStore {
  const [state, setState] = createSignal<DemoState>(cloneInitial());
  const [sheet, setSheet] = createSignal<SheetState | null>(null);
  const [errors, setErrors] = createSignal<Record<string, string>>({});
  const [toastMessage, setToastMessage] = createSignal<string>("");
  const [motionOff, setMotionOff] = createSignal<boolean>(getPref("orbit-motion"));
  const [ambientOff, setAmbientOff] = createSignal<boolean>(getPref("orbit-ambient"));

  const toast = (message: string): void => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(""), 3500);
  };

  if (typeof document !== "undefined") {
    document.body.classList.toggle("no-motion", motionOff());
    document.body.classList.toggle("no-ambient", ambientOff());
  }

  function dispatch(command: string, payload?: DispatchPayload): void {
    switch (command) {
      case "home":
        setSheet(null);
        setState((prev) => ({ ...prev, page: "landing", role: null }));
        break;
      case "login":
        setState((prev) => ({ ...prev, page: "login" }));
        break;
      case "demo": {
        const role = payload?.role;
        if (!role || !(role in ROLES)) {
          break;
        }
        setState((prev) => ({ ...prev, role, page: ROLES[role].nav[0]!, week: 5, day: 0 }));
        break;
      }
      case "demoLogin": {
        const username = (payload?.username ?? "").trim().toUpperCase();
        if (!(username in ROLES)) {
          setErrors({
            ...errors(),
            username:
              "Use one of the demo account names: student, lecturer, study program head, or baak.",
          });
          break;
        }
        const role = username as Role;
        setState((prev) => ({ ...prev, role, page: ROLES[role].nav[0]!, week: 5, day: 0 }));
        break;
      }
      case "nav": {
        const page = payload?.page;
        if (page === undefined) {
          break;
        }
        const cur = state();
        const hasUnsaved =
          cur.role === "BAAK" &&
          cur.page === "Schedule" &&
          cur.staged.length > 0 &&
          page !== "Schedule";
        if (!hasUnsaved) {
          setState((prev) => ({ ...prev, page }));
          break;
        }
        setSheet({ kind: "unsaved", title: "Changes not saved" });
        break;
      }
      case "leave": {
        const page = payload?.page;
        if (page === undefined) {
          break;
        }
        setSheet(null);
        setState((prev) => ({ ...prev, page }));
        break;
      }
      case "motion": {
        const next = !motionOff();
        setMotionOff(next);
        setPref("orbit-motion", next);
        if (typeof document !== "undefined") {
          document.body.classList.toggle("no-motion", next);
        }
        break;
      }
      case "close":
        setSheet(null);
        break;
      case "prev":
        setState((prev) => ({ ...prev, week: Math.max(1, prev.week - 1) }));
        break;
      case "next":
        setState((prev) => ({ ...prev, week: Math.min(16, prev.week + 1) }));
        break;
      case "mode": {
        const mode = payload?.mode;
        if (mode === undefined) {
          break;
        }
        setState((prev) => ({ ...prev, mode }));
        break;
      }
      case "day": {
        const day = payload?.day;
        if (day === undefined) {
          break;
        }
        setState((prev) => ({ ...prev, day }));
        break;
      }
      case "course": {
        const i = payload?.courseIndex;
        if (i === undefined) {
          break;
        }
        const c = COURSES[i];
        if (!c) {
          break;
        }
        setSheet({ kind: "course", title: c.n, courseIndex: i });
        break;
      }
      case "reschedule":
      case "swap": {
        const i = payload?.courseIndex;
        const isSwap = command === "swap";
        if (i === undefined) {
          break;
        }
        const c = COURSES[i];
        if (!c) {
          break;
        }
        setSheet({
          kind: isSwap ? "proposalSwap" : "proposalReschedule",
          title: isSwap ? "Schedule swap" : "Schedule change",
          courseIndex: i,
          swap: isSwap,
        });
        break;
      }
      case "preview": {
        const i = payload?.courseIndex;
        if (i === undefined) {
          break;
        }
        const c = COURSES[i];
        if (!c) {
          break;
        }
        const pending: Ticket = {
          id: Date.now(),
          name: `${c.n} — RA`,
          type: (payload?.scope ?? "Incidental") as "Incidental" | "Permanent",
          status: payload?.swap ? "Awaiting peer consent" : "Awaiting approval",
          from: `${DAYS[c.d]} · ${courseLabel(c)} · ${c.r}`,
          to: payload?.target ?? "",
        };
        setState((prev) => ({ ...prev, pending }));
        setSheet({ kind: "preview", title: "Review request" });
        break;
      }
      case "send": {
        const pending = state().pending;
        if (!pending) {
          break;
        }
        setState((prev) => ({
          ...prev,
          tickets: [pending, ...prev.tickets],
          pending: null,
          page: "Requests",
        }));
        setSheet(null);
        toast("Demo request created.");
        break;
      }
      case "ticket": {
        const id = payload?.ticketId;
        if (id === undefined) {
          break;
        }
        const t = state().tickets.find((x) => x.id === id);
        if (!t) {
          break;
        }
        setSheet({ kind: "ticket", title: t.name, ticketId: t.id });
        break;
      }
      case "decision": {
        const id = payload?.ticketId;
        if (id === undefined) {
          break;
        }
        const t = state().tickets.find((x) => x.id === id);
        if (!t) {
          break;
        }
        if (payload?.decision === false && !payload?.reason?.trim()) {
          setErrors({
            ...errors(),
            reason: "Enter a rejection reason before rejecting the request.",
          });
          break;
        }
        if (t.status === "Awaiting peer consent") {
          toast("Ticket still awaiting peer consent.");
          break;
        }
        setState((prev) => ({
          ...prev,
          tickets: prev.tickets.map((x) =>
            x.id === id ? { ...x, status: payload?.decision ? "Approved" : "Rejected" } : x,
          ),
        }));
        setSheet(null);
        toast("Demo decision recorded.");
        break;
      }
      case "cancel": {
        const id = payload?.ticketId;
        if (id === undefined) {
          break;
        }
        const t = state().tickets.find((x) => x.id === id);
        if (!t) {
          break;
        }
        setState((prev) => ({
          ...prev,
          tickets: prev.tickets.map((x) =>
            x.id === id ? { ...x, status: "Cancelled by requester" } : x,
          ),
        }));
        setSheet(null);
        toast("Demo request cancelled.");
        break;
      }
      case "history":
        setSheet({ kind: "history", title: "Change history" });
        break;
      case "preference": {
        const f = payload?.from;
        const t = payload?.to;
        if (
          !f ||
          !t ||
          f >= t ||
          f < "07:00" ||
          t > "18:00" ||
          Number(f.slice(3, 5)) % 5 !== 0 ||
          Number(t.slice(3, 5)) % 5 !== 0
        ) {
          setErrors({
            ...errors(),
            from: "Range must be valid: 07.00–18.00, 5-minute intervals, and start before end.",
          });
          break;
        }
        setState((prev) => ({
          ...prev,
          pref: [...prev.pref, `${payload.prefDay ?? ""} · ${f}–${t}`],
        }));
        toast("Demo preferences saved.");
        break;
      }
      case "notifications":
        setSheet({ kind: "notifications", title: "Notifications" });
        break;
      case "read":
        setState((prev) => ({ ...prev, notesRead: true }));
        setSheet(null);
        toast("Notifications marked as read.");
        break;
      case "profile":
        setSheet({ kind: "profile", title: "Profile" });
        break;
      case "settings":
        setSheet({ kind: "settings", title: "Settings" });
        break;
      case "saveSettings": {
        const s = payload?.settings;
        if (s) {
          setPref("orbit-motion", s.motion);
          setPref("orbit-ambient", s.ambient);
          setMotionOff(s.motion);
          setAmbientOff(s.ambient);
        }
        if (s && typeof document !== "undefined") {
          document.body.classList.toggle("no-motion", s.motion);
          document.body.classList.toggle("no-ambient", s.ambient);
        }
        setSheet(null);
        toast("Browser preferences saved.");
        break;
      }
      case "export":
        setSheet({ kind: "export", title: "Export schedule" });
        break;
      case "print": {
        setSheet(null);
        if (typeof window !== "undefined") {
          window.print();
        }
        break;
      }
      case "csv": {
        setSheet(null);
        if (typeof document === "undefined") {
          break;
        }
        const rows = COURSES.map((c) => [c.n, DAYS[c.d], courseLabel(c), c.r].join(","));
        const content = `Course,Day,Time,Room\n${rows.join("\n")}`;
        const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "orbit-demo.csv";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        break;
      }
      case "generator":
        setSheet({ kind: "generator", title: "Schedule generator" });
        break;
      case "generate": {
        if (state().job) {
          break;
        }
        setState((prev) => ({ ...prev, job: true }));
        setSheet({ kind: "generating", title: "Building schedule" });
        setTimeout(() => {
          setState((prev) => ({
            ...prev,
            job: false,
            allocated: 297,
            committed: [],
            staged: [],
            redo: [],
            review: false,
            published: false,
            ...(prev.role === "BAAK" ? { page: "Home" } : {}),
          }));
          setSheet(null);
          toast("Simulation finished: 297 of 300 sessions.");
        }, 2200);
        break;
      }
      case "place": {
        const cur = state();
        if (cur.allocated + cur.staged.length >= 300) {
          toast("All sessions already placed in the sample.");
          break;
        }
        setSheet({ kind: "place", title: "Session placement" });
        break;
      }
      case "stage": {
        const n = payload?.unassigned;
        const s = payload?.placeSlot;
        const cur = state();
        if (!n) {
          toast("Select a session.");
          break;
        }
        if (s === undefined) {
          break;
        }
        if (cur.committed.includes(s) || cur.staged.includes(s)) {
          toast("Slot already used in local draft.");
          break;
        }
        setState((prev) => ({ ...prev, staged: [...prev.staged, `${n} → ${s}`], redo: [] }));
        setSheet(null);
        break;
      }
      case "undo": {
        setState((prev) => {
          const last = prev.staged[prev.staged.length - 1];
          if (!last) {
            return prev;
          }
          return { ...prev, staged: prev.staged.slice(0, -1), redo: [...prev.redo, last] };
        });
        break;
      }
      case "redo": {
        setState((prev) => {
          const last = prev.redo[prev.redo.length - 1];
          if (!last) {
            return prev;
          }
          return { ...prev, redo: prev.redo.slice(0, -1), staged: [...prev.staged, last] };
        });
        break;
      }
      case "saveDraft": {
        if (state().staged.length === 0) {
          toast("No local changes.");
          break;
        }
        setSheet({ kind: "saveDraft", title: "Save draft" });
        break;
      }
      case "commitDraft": {
        setState((prev) => ({
          ...prev,
          allocated: Math.min(300, prev.allocated + prev.staged.length),
          committed: [...prev.committed, ...prev.staged],
          staged: [],
          redo: [],
        }));
        setSheet(null);
        toast("Local draft saved.");
        break;
      }
      case "submitMaster": {
        const cur = state();
        if (cur.allocated === 300 && cur.staged.length === 0) {
          setState((prev) => ({ ...prev, review: true }));
          toast("Demo schedule submitted.");
        }
        break;
      }
      case "masterReview":
        setSheet({ kind: "masterReview", title: "Review master schedule" });
        break;
      case "publish":
      case "revision": {
        setState((prev) => ({ ...prev, published: command === "publish", review: false }));
        setSheet(null);
        toast(
          command === "publish" ? "Demo schedule marked as published." : "Demo draft returned.",
        );
        break;
      }
      case "import":
        setSheet({ kind: "import", title: "Atomic import" });
        break;
      case "validateImport":
        setSheet({ kind: "validateImport", title: "Demo validation result" });
        break;
      case "importCommit":
        setSheet(null);
        toast("Commit simulation succeeded.");
        break;
      case "entity": {
        const idx = payload?.entityIndex;
        if (idx === undefined) {
          break;
        }
        const titles = ["Room", "Lecturer", "Courses & classes", "Student KRS"];
        if (idx < 0 || idx >= titles.length) {
          break;
        }
        const title = titles[idx];
        if (!title) {
          break;
        }
        setSheet({ kind: "entity", title, entityIndex: idx });
        break;
      }
      default:
        break;
    }
  }

  function clearError(field: string): void {
    setErrors((prev) => {
      const rest = { ...prev };
      delete rest[field];
      return rest;
    });
  }

  return {
    state,
    sheet,
    errors,
    toastMessage,
    motionOff,
    ambientOff,
    dispatch,
    clearError,
  };
}
