export type Role = "MAHASISWA" | "DOSEN" | "KAPRODI" | "BAAK";

export type DemoPage =
  | "Schedule"
  | "Changes"
  | "Other"
  | "Requests"
  | "Preferences"
  | "Approvals"
  | "Statistics"
  | "Home"
  | "Data"
  | "landing"
  | "login";

export type CalendarMode = "daily" | "weekly" | "agenda";

export type TicketStatus =
  | "Awaiting approval"
  | "Awaiting peer consent"
  | "Approved"
  | "Rejected"
  | "Cancelled by requester";

export interface Course {
  n: string;
  d: number;
  start: number;
  dur: number;
  r: string;
  code: string;
}

export interface Ticket {
  id: number;
  name: string;
  type: "Incidental" | "Permanent";
  status: TicketStatus;
  from: string;
  to: string;
}

export interface Preference {
  day: string;
  start: string;
  end: string;
}

export interface DemoState {
  role: Role | null;
  page: DemoPage;
  week: number;
  day: number;
  mode: CalendarMode;
  tickets: Ticket[];
  allocated: number;
  committed: string[];
  staged: string[];
  redo: string[];
  notesRead: boolean;
  job: boolean;
  review: boolean;
  published: boolean;
  notificationFilter: string;
  pref: string[];
  pending: Ticket | null;
}

export type DemoCommand =
  | "home"
  | "login"
  | "demo"
  | "demoLogin"
  | "nav"
  | "leave"
  | "motion"
  | "close"
  | "prev"
  | "next"
  | "mode"
  | "day"
  | "course"
  | "reschedule"
  | "swap"
  | "preview"
  | "send"
  | "ticket"
  | "decision"
  | "cancel"
  | "history"
  | "preference"
  | "notifications"
  | "read"
  | "profile"
  | "settings"
  | "saveSettings"
  | "export"
  | "print"
  | "csv"
  | "generator"
  | "generate"
  | "place"
  | "stage"
  | "undo"
  | "redo"
  | "saveDraft"
  | "commitDraft"
  | "submitMaster"
  | "masterReview"
  | "publish"
  | "revision"
  | "import"
  | "validateImport"
  | "importCommit"
  | "entity";
