// [ND13-ONL] — PII của E-learning Online (`Onl*`) trong luồng xoá (ẩn danh) NĐ13.
//
// Vì sao cần lưới: `OnlCertificate.studentName` (migration 20261203160000:116) chụp lại tên học viên; luồng xoá
// trước đây KHÔNG nhắc `Onl*` ⇒ «đã xoá» mà tên em vẫn in trên chứng nhận + tra cứu công khai. Thêm một cột PII
// vào `Onl*` mà quên luồng xoá là lỗi CÂM — lưới dưới làm nó ĐỎ.
//
// Ba vế: (1) PHÂN LOẠI — mọi cột chuỗi/JSON của mọi bảng `Onl*` (đọc từ schema.prisma) phải có trong sổ
// `erasure-online.ts`; (2) MÃ GHI ↔ SỔ — cột nào sổ ghi AN_DANH thì `applyStudentErasure` phải ghi đúng cột đó, và
// ngược lai; (3) HÀNH VI — giá trị ghi, phạm vi `where`, không chạm sổ bất biến, tương thích khi không có dòng Onl.
// Test cần Postgres thật (trigger bất biến, FK RESTRICT, rollback tx): KHÔNG nằm ở đây — xem W8-F2-ONL-PII.md (NOT RUN).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";

type Ghi = { bang: string; viec: "update" | "updateMany"; where: unknown; data: Record<string, unknown> };

const h = vi.hoisted(() => ({
  ghi: [] as Ghi[],
  audit: [] as Array<Record<string, unknown>>,
  truyCap: [] as string[],
  hang: {
    chungNhan: [] as Array<{ id: string; renderSnapshotJson: unknown }>,
    soChungNhan: 0,
    soBaiNop: 0,
    soNhap: 0,
  },
}));

vi.mock("@/lib/audit/audit-log", () => ({
  writeAudit: vi.fn(async (p: Record<string, unknown>) => {
    h.audit.push(p);
  }),
}));

vi.mock("@/lib/db", () => {
  const ghiLai = (bang: string, viec: Ghi["viec"]) => async (a: { where: unknown; data: Record<string, unknown> }) => {
    h.ghi.push({ bang, viec, where: a.where, data: a.data });
    return { count: bang === "onlCertificate" ? h.hang.soChungNhan : bang === "onlSubmission" ? h.hang.soBaiNop : h.hang.soNhap };
  };
  const bangCoPhep: Record<string, Record<string, unknown>> = {
    student: { update: ghiLai("student", "update") },
    studentSkillAssessment: { updateMany: ghiLai("studentSkillAssessment", "updateMany") },
    enrollment: { findMany: async () => [] },
    conversationMessage: { updateMany: ghiLai("conversationMessage", "updateMany") },
    onlCertificate: {
      updateMany: ghiLai("onlCertificate", "updateMany"),
      update: ghiLai("onlCertificate", "update"),
      findMany: async () => h.hang.chungNhan,
    },
    onlSubmission: { updateMany: ghiLai("onlSubmission", "updateMany") },
    onlAttemptDraft: { updateMany: ghiLai("onlAttemptDraft", "updateMany") },
  };
  // Chạm bảng KHÁC (vd `onlEntitlementEvent` — sổ bất biến) ⇒ ném: lượt xoá thật sẽ ROLLBACK.
  const tx = new Proxy(bangCoPhep, {
    get(t, k: string) {
      h.truyCap.push(k);
      if (!(k in t)) throw new Error(`CHAM_BANG_NGOAI_SO: ${k}`);
      return t[k];
    },
  });
  return {
    db: {
      student: { findUnique: async () => ({ id: "stu_abcdef123", name: "Nguyễn Văn Tèo", centerId: "ctr_1" }) },
      $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
    },
  };
});

import { applyStudentErasure, buildErasureData } from "./erasure";
import {
  ONL_AN_DANH,
  ONL_BANG_DANH_MUC,
  ONL_GIU,
  ONL_KHONG_PII,
  TEN_TEP_DA_XOA,
  anDanhSnapshotChungNhan,
} from "./erasure-online";
import { tenLaDaAnDanh } from "@/lib/students/da-an-danh";

// ───────── Đọc schema.prisma (văn bản, không dùng dmmf — client sinh sẵn có thể lệch schema) ─────────

type Cot = { ten: string; kieu: string; mang: boolean };
function docSchemaOnl(): { bang: Map<string, Cot[]>; enums: Set<string>; fk: Map<string, Set<string>> } {
  const text = readFileSync(resolve(__dirname, "../../prisma/schema.prisma"), "utf8");
  const enums = new Set<string>();
  for (const m of text.matchAll(/^enum (\w+) \{/gm)) enums.add(m[1]!);
  const bang = new Map<string, Cot[]>();
  const fk = new Map<string, Set<string>>();
  for (const m of text.matchAll(/^model (Onl\w+) \{\r?\n([\s\S]*?)^\}/gm)) {
    const cot: Cot[] = [];
    const khoaNgoai = new Set<string>();
    for (const r of m[2]!.matchAll(/@relation\([^)]*fields:\s*\[([^\]]+)\]/g)) for (const f of r[1]!.split(",")) khoaNgoai.add(f.trim());
    fk.set(m[1]!, khoaNgoai);
    for (const dong of m[2]!.split(/\r?\n/)) {
      const t = dong.trim();
      if (!t || t.startsWith("//") || t.startsWith("@@")) continue;
      const k = /^(\w+)\s+(\w+)(\[\])?(\?)?/.exec(t);
      if (k) cot.push({ ten: k[1]!, kieu: k[2]!, mang: Boolean(k[3]) });
    }
    bang.set(m[1]!, cot);
  }
  return { bang, enums, fk };
}

const COT_LIEN_KET_HOC_VIEN = ["studentId", "entitlementId", "attemptId", "interruptionId"];
const laChuoiHoacJson = (c: Cot) => c.kieu === "String" || c.kieu === "Json";
/**
 * Id "trần" (không khai @relation) đã duyệt là mã mờ do HỆ THỐNG sinh (cuid/khoá ngẫu nhiên), không do người gõ.
 * KHÔNG dùng hậu tố `Id` để miễn chung — `OnlAttemptDraft.deviceId` là mã do MÁY KHÁCH gửi và đã lọt qua cách đó
 * (lưới [ND13-ONL-04] bắt được ngay lần chạy đầu). Cột `…Id` trần MỚI chưa có trong danh sách này ⇒ lưới ĐỎ tới khi phân loại.
 */
const ID_TRAN_DA_DUYET = new Set([
  "lessonStableId", "revokeEventId", "grantEventId", "usedAttemptId", "orderId", "orderItemId", "transferredEntitlementId", "supersedesId",
  "actorUserId", "revokedByUserId", "gradedByUserId", "issuedByUserId", "reviewedByUserId", "grantedByUserId", "createdByUserId", "approvedByUserId", "publishedByUserId",
  "prerequisiteCourseId", "publishedVersionId", "parentId", "stableId",
  // Khoá tham chiếu bản sao (không khai @relation) — trỏ về Student/khoá/bài/câu hỏi; Student đã ẩn danh nên cuid không còn nối tới danh tính.
  "studentId", "courseId", "assessmentId", "questionId",
]);

const { bang: ONL, enums: ENUMS, fk: KHOA_NGOAI } = docSchemaOnl();
/** Tự miễn: khoá chính / khoá ngoại khai @relation / id trần đã duyệt. */
const laCotDinhDanhMo = (b: string, c: Cot) => c.ten === "id" || (KHOA_NGOAI.get(b)?.has(c.ten) ?? false) || ID_TRAN_DA_DUYET.has(c.ten);
const CAN_PHAN_LOAI = (ten: string) => {
  const cot = ONL.get(ten) ?? [];
  return cot.filter((c) => laChuoiHoacJson(c) && !ENUMS.has(c.kieu) && !laCotDinhDanhMo(ten, c));
};
const coLienKetHocVien = (ten: string) => (ONL.get(ten) ?? []).some((c) => COT_LIEN_KET_HOC_VIEN.includes(c.ten));
const khoa = (b: string, c: string) => `${b}.${c}`;

describe("[ND13-ONL] lưới phân loại cột `Onl*` (đọc schema.prisma)", () => {
  it("[ND13-ONL-01] đọc được schema: có bảng Onl* và có cột studentName của OnlCertificate", () => {
    expect(ONL.size).toBeGreaterThanOrEqual(21);
    expect(ONL.get("OnlCertificate")?.some((c) => c.ten === "studentName")).toBe(true);
  });

  it("[ND13-ONL-02] mọi bảng Onl* hoặc nằm trong DANH MỤC (không liên kết học viên) hoặc có liên kết ⇒ phải phân loại cột", () => {
    for (const b of ONL.keys()) {
      const danhMuc = b in ONL_BANG_DANH_MUC;
      if (danhMuc) {
        expect(coLienKetHocVien(b), `${b} được khai là DANH MỤC nhưng có cột liên kết học viên`).toBe(false);
      } else {
        expect(coLienKetHocVien(b), `${b} không liên kết học viên mà chưa khai vào ONL_BANG_DANH_MUC`).toBe(true);
      }
    }
    for (const b of Object.keys(ONL_BANG_DANH_MUC)) expect(ONL.has(b), `ONL_BANG_DANH_MUC nhắc bảng không tồn tại: ${b}`).toBe(true);
  });

  it("[ND13-ONL-03] mọi cột chuỗi/JSON (không phải id) của bảng liên kết học viên có trong ĐÚNG MỘT nhóm: AN_DANH | GIU | KHONG_PII", () => {
    const thieu: string[] = [];
    const nhieu: string[] = [];
    for (const b of ONL.keys()) {
      if (b in ONL_BANG_DANH_MUC) continue;
      for (const c of CAN_PHAN_LOAI(b)) {
        const k = khoa(b, c.ten);
        const n = [k in ONL_AN_DANH, k in ONL_GIU, k in ONL_KHONG_PII].filter(Boolean).length;
        if (n === 0) thieu.push(k);
        if (n > 1) nhieu.push(k);
      }
    }
    expect(thieu, `cột CHƯA phân loại — thêm vào ONL_AN_DANH (và ghi trong applyStudentErasure) hoặc ONL_GIU (kèm lý do) hoặc ONL_KHONG_PII: ${thieu.join(", ")}`).toEqual([]);
    expect(nhieu, `cột nằm trong NHIỀU nhóm: ${nhieu.join(", ")}`).toEqual([]);
  });

  it("[ND13-ONL-04] sổ không nhắc cột đã biến mất / không phải chuỗi-JSON (chống sổ cũ)", () => {
    const hopLe = new Set<string>();
    for (const b of ONL.keys()) {
      if (b in ONL_BANG_DANH_MUC) continue;
      for (const c of CAN_PHAN_LOAI(b)) hopLe.add(khoa(b, c.ten));
    }
    for (const nhom of [ONL_AN_DANH, ONL_GIU, ONL_KHONG_PII]) {
      for (const k of Object.keys(nhom)) expect(hopLe.has(k), `sổ nhắc cột không còn trong schema (hoặc không cần phân loại): ${k}`).toBe(true);
    }
  });

  it("[ND13-ONL-05] mỗi mục GIU có lý do không rỗng; mục choOwner KHÔNG được coi là đã xử lý", () => {
    for (const [k, v] of Object.entries(ONL_GIU)) {
      expect(v.lyDo.trim().length, k).toBeGreaterThan(15);
    }
    // Hai cột Owner đã nêu đích danh phải nằm ở AN_DANH, không được lặng lẽ chuyển sang GIU.
    expect("OnlCertificate.studentName" in ONL_AN_DANH).toBe(true);
    expect("OnlCertificate.renderSnapshotJson" in ONL_AN_DANH).toBe(true);
  });
});

// ───────── Hành vi của luồng xoá ─────────

const SNAPSHOT_MAU = {
  v: 1,
  templateId: "tpl_1",
  background: { key: "online/cn/c1/abc.png", sha256: "a".repeat(64), mime: "image/png", widthPx: 3000, heightPx: 2121 },
  fields: { hoTen: { x: 27.5 } },
  texts: { hoTen: "Nguyễn Văn Tèo", tenKhoa: "RoboSim 1", ketQua: "Hoàn thành khoá học", ngayMa: "Ngày cấp 01/12/2026" },
};

beforeEach(() => {
  h.ghi.length = 0;
  h.audit.length = 0;
  h.truyCap.length = 0;
  h.hang.chungNhan = [];
  h.hang.soChungNhan = 0;
  h.hang.soBaiNop = 0;
  h.hang.soNhap = 0;
});

const cotDaGhi = () => {
  const s = new Set<string>();
  const anh: Record<string, string> = { onlCertificate: "OnlCertificate", onlSubmission: "OnlSubmission", onlAttemptDraft: "OnlAttemptDraft" };
  for (const g of h.ghi) if (anh[g.bang]) for (const c of Object.keys(g.data)) s.add(khoa(anh[g.bang]!, c));
  return [...s].sort();
};

describe("[ND13-ONL] applyStudentErasure — phần Online", () => {
  it("[ND13-ONL-10] tập cột Onl* mà mã GHI == tập AN_DANH trong sổ (hai chiều)", async () => {
    h.hang.soChungNhan = 1;
    h.hang.soBaiNop = 2;
    h.hang.soNhap = 3;
    h.hang.chungNhan = [{ id: "cert_1", renderSnapshotJson: structuredClone(SNAPSHOT_MAU) }];
    const r = await applyStudentErasure("stu_abcdef123", { id: "u1", name: "Admin" }, "yêu cầu phụ huynh");
    expect(r.ok).toBe(true);
    expect(cotDaGhi()).toEqual(Object.keys(ONL_AN_DANH).sort());
  });

  it("[ND13-ONL-11] studentName = đúng tên ẩn danh của học viên; mọi ghi Onl* chỉ trong phạm vi studentId này", async () => {
    h.hang.chungNhan = [{ id: "cert_1", renderSnapshotJson: structuredClone(SNAPSHOT_MAU) }];
    await applyStudentErasure("stu_abcdef123", { id: "u1", name: "Admin" }, "yêu cầu phụ huynh");
    const ten = buildErasureData("stu_abcdef123").name;
    expect(tenLaDaAnDanh(ten)).toBe(true);
    const cn = h.ghi.find((g) => g.bang === "onlCertificate" && g.viec === "updateMany");
    expect(cn?.data).toEqual({ studentName: ten });
    expect(cn?.where).toEqual({ studentId: "stu_abcdef123" });
    const bn = h.ghi.find((g) => g.bang === "onlSubmission");
    expect(bn?.data).toEqual({ fileName: TEN_TEP_DA_XOA });
    expect(bn?.where).toEqual({ studentId: "stu_abcdef123" });
    const nl = h.ghi.find((g) => g.bang === "onlAttemptDraft");
    expect(nl?.data).toEqual({ deviceId: null });
    expect(nl?.where).toEqual({ studentId: "stu_abcdef123" });
  });

  it("[ND13-ONL-12] bản chụp PDF: chỉ texts.hoTen đổi, phôi/mã băm/bố cục/dòng chữ khác giữ nguyên; tên cũ không còn", async () => {
    h.hang.chungNhan = [{ id: "cert_1", renderSnapshotJson: structuredClone(SNAPSHOT_MAU) }];
    await applyStudentErasure("stu_abcdef123", { id: "u1", name: "Admin" }, "yêu cầu phụ huynh");
    const ten = buildErasureData("stu_abcdef123").name;
    const up = h.ghi.find((g) => g.bang === "onlCertificate" && g.viec === "update");
    expect(up?.where).toEqual({ id: "cert_1" });
    const snap = up?.data.renderSnapshotJson as typeof SNAPSHOT_MAU;
    expect(snap.texts.hoTen).toBe(ten);
    expect(snap.texts.tenKhoa).toBe(SNAPSHOT_MAU.texts.tenKhoa);
    expect(snap.background).toEqual(SNAPSHOT_MAU.background);
    expect(snap.fields).toEqual(SNAPSHOT_MAU.fields);
    expect(snap.templateId).toBe("tpl_1");
    expect(JSON.stringify(snap)).not.toContain("Nguyễn Văn Tèo");
  });

  it("[ND13-ONL-13] KHÔNG chạm sổ bất biến OnlEntitlementEvent (trigger sẽ ROLLBACK cả lượt xoá, kể cả Student)", async () => {
    h.hang.chungNhan = [{ id: "cert_1", renderSnapshotJson: structuredClone(SNAPSHOT_MAU) }];
    await applyStudentErasure("stu_abcdef123", { id: "u1", name: "Admin" }, "yêu cầu phụ huynh");
    expect(h.truyCap).not.toContain("onlEntitlementEvent");
    for (const g of h.ghi) expect(g.bang).not.toBe("onlEntitlementEvent");
  });

  it("[ND13-ONL-14] học viên KHÔNG có dòng Online ⇒ không ghi dòng Onl* nào, đếm 0, phần Student như cũ", async () => {
    const r = await applyStudentErasure("stu_abcdef123", { id: "u1", name: "Admin" }, "yêu cầu phụ huynh");
    expect(r.ok).toBe(true);
    expect(h.ghi.filter((g) => g.bang === "onlCertificate" && g.viec === "update")).toHaveLength(0);
    const sv = h.ghi.find((g) => g.bang === "student");
    expect(sv?.data).toEqual(buildErasureData("stu_abcdef123"));
    const audit = h.audit[0]!;
    expect((audit.newValues as { online: Record<string, number> }).online).toEqual({
      chungNhan: 0, banChupChungNhan: 0, banChupHong: 0, baiNop: 0, nhapLuot: 0,
    });
  });

  it("[ND13-ONL-15] chứng nhận cấp trước V10.0 (bản chụp NULL) ⇒ không ghi đè bản chụp; cột studentName vẫn ẩn danh", async () => {
    h.hang.soChungNhan = 1;
    h.hang.chungNhan = [{ id: "cert_cu", renderSnapshotJson: null }];
    await applyStudentErasure("stu_abcdef123", { id: "u1", name: "Admin" }, "yêu cầu phụ huynh");
    expect(h.ghi.filter((g) => g.bang === "onlCertificate" && g.viec === "update")).toHaveLength(0);
    expect(h.ghi.some((g) => g.bang === "onlCertificate" && g.viec === "updateMany" && "studentName" in g.data)).toBe(true);
  });

  it("[ND13-ONL-16] AuditLog chỉ mang SỐ ĐẾM Online, không mang tên mới/giá trị PII Online", async () => {
    h.hang.soChungNhan = 1;
    h.hang.soBaiNop = 2;
    h.hang.soNhap = 3;
    h.hang.chungNhan = [{ id: "cert_1", renderSnapshotJson: structuredClone(SNAPSHOT_MAU) }];
    await applyStudentErasure("stu_abcdef123", { id: "u1", name: "Admin" }, "yêu cầu phụ huynh");
    const nv = h.audit[0]!.newValues as Record<string, unknown>;
    expect(nv.online).toEqual({ chungNhan: 1, banChupChungNhan: 1, banChupHong: 0, baiNop: 2, nhapLuot: 3 });
    expect(JSON.stringify(nv)).not.toContain("Nguyễn Văn Tèo");
  });
});

describe("[ND13-ONL] anDanhSnapshotChungNhan (thuần)", () => {
  it("[ND13-ONL-20] không sửa đối tượng đầu vào", () => {
    const vao = structuredClone(SNAPSHOT_MAU);
    anDanhSnapshotChungNhan(vao, "[Đã xoá abc123]");
    expect(vao).toEqual(SNAPSHOT_MAU);
  });

  it("[ND13-ONL-21] NULL ⇒ không đổi; hình dạng lạ ⇒ bỏ bản chụp (fail-closed) và đánh dấu hỏng", () => {
    expect(anDanhSnapshotChungNhan(null, "x")).toEqual({ doi: false });
    for (const la of ["chuỗi", 42, [], {}, { texts: null }, { texts: { tenKhoa: "a" } }, { texts: { hoTen: 5 } }]) {
      expect(anDanhSnapshotChungNhan(la, "x"), JSON.stringify(la)).toEqual({ doi: true, snapshot: null, hong: true });
    }
  });
});
