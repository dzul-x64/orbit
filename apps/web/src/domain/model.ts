export type Role = 'DOSEN' | 'KAPRODI' | 'BAAK' | 'MAHASISWA';
export type DemoAccount = { id: string; role: Role; name: string; username: string };
export type Scope = 'INCIDENTAL' | 'PERMANENT';
export type TicketStatus = 'WAITING_KAPRODI_APPROVAL' | 'APPROVED' | 'REJECTED_BY_KAPRODI'
  | 'CANCELLED_BY_REQUESTER' | 'AUTO_EXPIRED' | 'OVERRIDE_APPROVED';
export type Semester = { id: string; name: string; startDate: string; weeks: 16; status: 'PUBLISHED'; seed: number };
export type CourseKind = 'TEORI' | 'LAB';
export type Room = { id: string; name: string; capacity: number; kind: CourseKind; ownership: 'PRODI' | 'GKU' };
export type Window = { weekday: number; start: number; end: number; week?: number };
export type Blackout = Window & { roomId?: string; label: string };
export type Placement = { weekday: number; start: number; roomId: string };
export type Session = {
  id: string; courseCode: string; courseName: string; className: string; lecturerId: string; lecturerName: string;
  sks: number; kind: CourseKind; base: Placement; siblingGroup?: string;
};
export type ScheduleEntry = Omit<Session, 'id' | 'base' | 'siblingGroup'> & Placement & {
  id: string; sessionId: string; week: number; date: string; end: number; duration: number; participants: number; changeId?: string;
};
export type KrsEntry = { studentId: string; sessionId: string };
export type ChangeSelection = { sessionId: string; week: number; scope: Scope };
export type ScheduleMove = { before: ScheduleEntry; after: ScheduleEntry };
export type ChangePreview = ScheduleMove & { weeks: number[]; participants: number; cutoff: string; moves: ScheduleMove[] };
export type ChangeRequest = {
  id: string; version: number; status: TicketStatus; requesterId: string; selection: ChangeSelection;
  target: Placement; preview: ChangePreview; createdAt: string; updatedAt: string; reason?: string;
};
export type Reservation = { ticketId: string; sessionId: string; week: number; weekday: number; start: number; end: number; roomId: string };
export type ScheduleNotice = {
  id: string; ticketId: string; recipientId: string; title: string; message: string;
  createdAt: string; read: boolean; actionNeeded: boolean;
};
export type ScheduleChange = ScheduleMove & { id: string; ticketId: string; publishedAt: string; scope: Scope };
export type AuditEntry = {
  id: string; ticketId: string; actorId: string; at: string; before: TicketStatus | null;
  after: TicketStatus; version: number; scope: Scope; reason?: string; moves: ScheduleMove[];
};
export type OrbitState = {
  version: number; semester: Semester; rooms: Room[]; blackouts: Blackout[]; sessions: Session[]; krs: KrsEntry[];
  unavailability: (Window & { lecturerId: string })[]; kaprodiId: string;
  tickets: ChangeRequest[]; notices: ScheduleNotice[]; history: ScheduleChange[]; audit: AuditEntry[];
};
export type DemoScenario = 'normal' | 'stale' | 'uncertain' | 'conflict' | 'expiry' | 'failed';
export type OrbitView = {
  account: DemoAccount | null; now: string; scenario: DemoScenario; version: number;
  semester: Semester; rooms: Room[]; blackouts: Blackout[]; schedule: ScheduleEntry[]; tickets: ChangeRequest[];
  locks: Reservation[]; notices: ScheduleNotice[]; krs: KrsEntry[]; history: ScheduleChange[]; audit: AuditEntry[];
};
export type IssueCode = 'AUTH_REQUIRED' | 'FORBIDDEN' | 'NOT_FOUND' | 'STALE' | 'INVALID_STATUS'
  | 'INVALID_SCOPE' | 'INVALID_SLOT' | 'UNCHANGED' | 'BLACKOUT' | 'ROOM_TYPE' | 'ROOM_CAPACITY' | 'ROOM_CONFLICT'
  | 'LECTURER_CONFLICT' | 'LECTURER_UNAVAILABLE' | 'KRS_CONFLICT' | 'SIBLING_CONFLICT' | 'SOFT_LOCK'
  | 'CUTOFF' | 'REASON_REQUIRED' | 'NOT_EMERGENCY_DAY' | 'CONFLICT';
export type Issue = { code: IssueCode; message: string; week?: number };
export type ResultCode = IssueCode | 'UNCERTAIN' | 'FAILED' | 'BUSY' | 'OPERATION_MISMATCH' | 'SESSION_CHANGED';
export type OrbitResult =
  | { ok: true; version: number; ticket?: ChangeRequest; expired?: number }
  | { ok: false; code: ResultCode; message: string; issues?: Issue[]; operationId?: string };
export type Evaluation = { ok: boolean; version: number; issues: Issue[]; preview?: ChangePreview };
export type Recommendation = { target: Placement; preview: ChangePreview };
export type OrbitCommand =
  | { kind: 'submit'; selection: ChangeSelection; target: Placement; expectedVersion: number }
  | { kind: 'approve' | 'reject' | 'cancel' | 'override'; ticketId: string; expectedVersion: number; reason?: string }
  | { kind: 'override-session'; selection: ChangeSelection; target: Placement; expectedVersion: number; reason: string }
  | { kind: 'expire' }
  | { kind: 'read-notice'; noticeId: string };
