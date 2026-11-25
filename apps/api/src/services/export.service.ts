import { eq } from "drizzle-orm";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import * as XLSX from "xlsx";
import { db } from "../db/index.ts";
import { courses, rooms } from "../db/schema/master.ts";
import { scheduleSlots } from "../db/schema/schedules.ts";

export interface ExportRow {
  sessionId: string;
  roomId: string;
  roomName: string;
  dayOfWeek: number;
  startMinute: number;
  durationMinutes: number;
  courseCode: string;
  courseName: string;
  lecturer: string;
}

const GOLD = rgb(0.855, 0.631, 0.275); // #C0A146
const INK = rgb(0.122, 0.102, 0.09); // #1F1A17
const RED = rgb(0.855, 0.145, 0.11); // #DA251C

async function loadRows(scheduleId: string): Promise<ExportRow[]> {
  const slots = await db
    .select()
    .from(scheduleSlots)
    .where(eq(scheduleSlots.scheduleId, scheduleId));

  const courseRows = await db.select().from(courses);
  const roomRows = await db.select().from(rooms);

  const courseMap = new Map(courseRows.map((c) => [`${c.kode_mk}|${c.nama_kelas}`, c]));
  const roomMap = new Map(roomRows.map((r) => [r.kode_ruang, r]));

  return slots.map((s) => {
    const base = s.sessionId.split("#")[0] ?? "";
    const course = courseMap.get(base);
    const room = roomMap.get(s.roomId);
    return {
      sessionId: s.sessionId,
      roomId: s.roomId,
      roomName: room?.nama_ruang ?? s.roomId,
      dayOfWeek: s.dayOfWeek,
      startMinute: s.startMinute,
      durationMinutes: s.durationMinutes,
      courseCode: course?.kode_mk ?? base,
      courseName: course?.nama_mk ?? "",
      lecturer: course?.nip_dosen ?? "",
    };
  });
}

function latin1(str: string): string {
  return str.replace(/[^\x20-\x7E]/g, "?");
}

export async function exportScheduleXlsx(scheduleId: string): Promise<Buffer> {
  const rows = await loadRows(scheduleId);
  const sheet = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Schedule");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return Buffer.from(buf);
}

export async function exportSchedulePdf(scheduleId: string): Promise<Buffer> {
  const rows = await loadRows(scheduleId);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  type DrawablePage = ReturnType<typeof doc.addPage>;
  const WIDTH = 595.28;
  const HEIGHT = 841.89;
  const headers = ["Day", "Room", "Start", "Dur", "Course", "Lecturer"];
  const cols = [40, 90, 230, 310, 370, 480];

  const drawPage = (page: DrawablePage, pageNumber: number) => {
    // Header band in gold with ink title.
    page.drawRectangle({ x: 0, y: HEIGHT - 90, width: WIDTH, height: 90, color: GOLD });
    page.drawText("ORBIT - Jadwal Perkuliahan", {
      x: 40,
      y: HEIGHT - 45,
      size: 20,
      font,
      color: INK,
    });
    page.drawText(`Schedule ID: ${scheduleId}  |  Hal. ${pageNumber}`, {
      x: 40,
      y: HEIGHT - 70,
      size: 10,
      font,
      color: INK,
    });
    page.drawRectangle({ x: 0, y: HEIGHT - 94, width: WIDTH, height: 4, color: RED });
    const y = HEIGHT - 120;
    headers.forEach((h, i) => {
      page.drawText(h, { x: cols[i]!, y, size: 9, font, color: INK });
    });
    return y - 16;
  };

  let page = doc.addPage([WIDTH, HEIGHT]);
  let y = drawPage(page, 1);
  let pageNumber = 1;

  for (const r of rows) {
    if (y < 60) {
      page = doc.addPage([WIDTH, HEIGHT]);
      pageNumber += 1;
      y = drawPage(page, pageNumber);
    }
    const values = [
      String(r.dayOfWeek),
      latin1(r.roomId),
      String(r.startMinute),
      String(r.durationMinutes),
      latin1(r.courseCode),
      latin1(r.lecturer),
    ];
    values.forEach((v, i) => {
      page.drawText(v, { x: cols[i]!, y, size: 8, font, color: INK });
    });
    y -= 12;
  }

  const bytes = await doc.save();
  return Buffer.from(bytes);
}
