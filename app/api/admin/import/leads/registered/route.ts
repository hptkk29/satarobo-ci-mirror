// Task #07 Việc 1 — POST /api/admin/import/leads/registered
// Import danh sách "khách ĐÃ ĐĂNG KÝ" (file Excel thật của Sale, 3 sheet theo
// tháng) → Lead status DA_DANG_KY (convertedAt vẫn null) + LeadChild per học viên.
//
// - multipart/form-data: file (.xlsx) + mode ("dry-run" | "confirm").
// - Dry-run BẮT BUỘC trước: trả preview {tổng, hợp lệ, lỗi, sẽ gộp, bỏ qua} —
//   KHÔNG ghi DB. Chỉ ghi khi mode=confirm.
// - Idempotent: import lại cùng file → 0 record mới (dedupe SĐT + tên con,
//   note đã có marker thì không append lại).
// - Parse/plan thuần ở lib/lead/import-registered.ts (unit-tested).
import { duocVaoTuyenSinh } from "@/lib/goc-gia-dinh/hop-dong";
import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { auth } from "@/lib/auth";
import { canonicalPhone, expandPhoneVariants, phoneKey } from "@/lib/phone";
import { resolveActor } from "@/lib/auth/actor";
import {
  scopedDb,
  passesScope,
  getModelVisibleCenterIds,
  logScopeBypass,
} from "@/lib/db-scope";
import { revalidatePath } from "next/cache";
import { getAuditActor } from "@/lib/audit/log";
import type { Prisma } from "@prisma/client";
import { setLeadStatus } from "@/lib/leads/set-status";
import { randomUUID } from "node:crypto";
import { cotThuaKe, ghiVetThuaKe, xetThuaKeBacTheoLo } from "@/lib/goc-gia-dinh/server/ke-thua-bac";
import { checkPermission } from "@/lib/auth/check-permission";
import { db } from "@/lib/db";
import { laQuanLyNguonBat } from "@/lib/nguon/feature";
import { docVaEpNguonCaFile, loiNguonCaFile } from "@/lib/nguon/nguon-ca-file";
import { leadSourceTuNhanExcel } from "@/lib/nguon/anh-xa-nhan-cu";
import { KHONG_CO_TIN_HIEU_NGUON, type MaNvSai } from "@/lib/nguon/tin-hieu";
import { cacMaGocKhacNhau, gopMaCungSdt, maNvSaiKhacMa, maNvSaiTuKetQua, ngayGiaiMaTuDongDangKy } from "@/lib/nguon/ma-nv-gioi-thieu";
import { lyDoHangChoCuaKetQua, phanLoaiDongNhap } from "@/lib/nguon/ket-qua-nhap";
import { giaiMaNvGioiThieuTheoLo } from "@/lib/nguon/ma-nv-gioi-thieu-db";
import {
  chuanBiQuyNguon,
  ghiQuyNguonTheoLo,
  ghiTinHieuDenSauTheoLo,
  type NguonDaChuanBi,
} from "@/lib/nguon/noi-day";
import { getNonEnrollableCenterIds } from "@/lib/enrollment-flow";
import { planRowFee, detectSameStudent } from "@/lib/lead/import-fee-plan";
import {
  parseRegisteredSheets,
  type RegisteredRowOverride,
  planRegisteredImport,
  splitMergesByScope,
  buildCourseKeyMap,
  compactKey,
  normalizeVi,
  parentDisplayName,
  planStudentSync,
  CROSS_SHEET_FEE_WARNING,
  type SheetAoA,
  type CellValue,
  type ExistingLead,
} from "@/lib/lead/import-registered";

// File thật của Sale: 11.071 dòng / 75 lead / 81 học viên. Ghi tuần tự từng lead
// vượt 60s và transaction bị đóng giữa chừng (đo 05/08: "60123 ms passed") ⇒ rollback
// sạch, không ghi được gì. Nới hạn + ghi theo lô song song (xem inBatches).
export const maxDuration = 300;

/**
 * Chạy `fn` cho từng phần tử, mỗi lô `size` cái CHẠY SONG SONG.
 *
 * Vì sao cần: mỗi lệnh ghi là một vòng đi-về Supabase (~300ms từ máy dev). 75 lead
 * nối đuôi nhau = quá 60s và transaction chết. Gửi song song thì độ trễ chồng lên
 * nhau thay vì cộng dồn. Vẫn giới hạn theo lô để không mở quá nhiều lệnh cùng lúc
 * trên một connection. Mỗi lead là một row riêng nên không có nguy cơ khoá chéo.
 */
async function inBatches<T>(items: T[], fn: (item: T) => Promise<unknown>, size = 10) {
  for (let i = 0; i < items.length; i += size) {
    await Promise.all(items.slice(i, i + size).map(fn));
  }
}

/** Một dòng của `plan.creates` (kiểu suy từ `planRegisteredImport`, không import thêm tên kiểu). */
type LeadCreatePlanNguon = ReturnType<typeof planRegisteredImport>["creates"][number];

function err(status: number, code: string, message: string) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

const OVERRIDABLE = new Set([
  "grade", "course", "tuition", "center",
  "parentName", "parentCccd", "address", "note", "source", "sales",
  "payIn2", "discountKind", "discountValue", "discountReason", "dueDate2",
]);

/**
 * Đọc danh sách ô đã sửa từ form. Bỏ qua im lặng những gì không hợp lệ thay vì
 * 400: một ô sửa hỏng không đáng làm hỏng cả lượt import 100 dòng — và cột không
 * nằm trong allowlist thì KHÔNG được đè (SĐT/tên học viên là định danh gộp trùng).
 */
function parseOverrides(raw: FormDataEntryValue | null): RegisteredRowOverride[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  let arr: unknown;
  try {
    arr = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  const out: RegisteredRowOverride[] = [];
  for (const it of arr.slice(0, 2000)) {
    if (!it || typeof it !== "object") continue;
    const o = it as Record<string, unknown>;
    const sheet = typeof o.sheet === "string" ? o.sheet : null;
    const row = typeof o.row === "number" && Number.isInteger(o.row) ? o.row : null;
    if (!sheet || row === null || row < 1) continue;
    const vals = o.values;
    if (!vals || typeof vals !== "object") continue;
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(vals as Record<string, unknown>)) {
      if (!OVERRIDABLE.has(k)) continue;
      if (typeof v !== "string") continue;
      values[k] = v.slice(0, 300);
    }
    if (Object.keys(values).length > 0) {
      out.push({ sheet, row, values } as RegisteredRowOverride);
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return err(401, "UNAUTHORIZED", "Chưa đăng nhập");
  // Guard leads:import (đã thêm vào registry lib/auth/permissions.ts —
  // SUPER_ADMIN/CENTER_MANAGER, pattern students:import).
  if (!(await checkPermission("leads:import"))) {
    return err(403, "FORBIDDEN", "Không có quyền import lead");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return err(400, "INVALID_BODY", "Body phải là multipart/form-data");
  }
  const file = form.get("file");
  const mode = String(form.get("mode") ?? "dry-run");
  if (!(file instanceof File)) return err(400, "MISSING_FILE", "Thiếu file Excel");
  if (mode !== "dry-run" && mode !== "confirm") {
    return err(400, "INVALID_MODE", "mode phải là dry-run hoặc confirm");
  }
  if (file.size > 15 * 1024 * 1024) return err(400, "FILE_TOO_LARGE", "File quá 15MB");

  // ── «NGUỒN CỦA CẢ FILE» (chủ dự án chốt 28/10/2026) — xem `lib/nguon/nguon-ca-file.ts` ─────────────────────────────────────────
  // Module Nguồn BẬT ⇒ MỌI lượt (xem thử LẪN ghi thật) phải mang lựa chọn: bản xem thử đo `nguonBiChan`/`choDuyetNguon` THEO lựa chọn, nên xem thử một đằng
  // ghi một nẻo là cho người nhập đọc số của bản khác. Thiếu ⇒ từ chối cả lô, 0 lead, TRƯỚC khi đọc workbook hay chạm DB. Module TẮT ⇒ `nguonChon = null`, đường cũ y nguyên.
  const nguonCaFile = await docVaEpNguonCaFile(form.get("nguonChon"));
  if (!nguonCaFile.ok) return err(400, "NGUON_CA_FILE", nguonCaFile.error);
  const nguonChon = nguonCaFile.nguonChon;

  // ── Đọc workbook → AoA (KHÔNG cellDates: serial number giữ nguyên, parser tự
  // làm tròn về ngày — tránh lệch timezone).
  let sheets: SheetAoA[];
  try {
    const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
    sheets = wb.SheetNames.map((name) => ({
      name,
      rows: XLSX.utils.sheet_to_json<CellValue[]>(wb.Sheets[name], {
        header: 1,
        defval: null,
        raw: true,
      }),
    }));
  } catch (e) {
    return err(400, "INVALID_XLSX", `Không đọc được file Excel: ${e instanceof Error ? e.message : "Unknown"}`);
  }

  // 04/08 — sửa tay ở màn xem thử. Nhận danh sách ô đã sửa, đè vào lúc phân tích
  // để MỌI suy diễn (tuổi, tiền, cơ sở, gộp trùng, cảnh báo) tính lại theo giá trị
  // người nhập nhìn thấy — không có khoảng lệch giữa bản xem và bản ghi.
  const overrides = parseOverrides(form.get("overrides"));
  const parsed = parseRegisteredSheets(sheets, overrides);

  // ── Context resolve từ DB (center/orgUnit theo code — dual-write 2-phase như
  // route import leads sự kiện; course theo tên/slug; user active cho fuzzy Sales).
  // Cách ly cơ sở: Center/OrgUnit/User exempt, Course global → sdb pass-through.
  // Lead trùng SĐT phải tra TOÀN HỆ THỐNG (câu 34 BGĐ: gộp về record CŨ NHẤT bất kể
  // cơ sở — sdb sẽ ẩn lead cơ sở khác và gây TẠO TRÙNG) → bypass HẸP cho đúng truy
  // vấn này + ghi audit AC10 khi actor không phải HO/SUPER_ADMIN.
  const actor = await resolveActor(session.user.id);
  const sdb = scopedDb(actor);
  const phones = parsed.parents.map((p) => p.phone);
  if (phones.length > 0 && getModelVisibleCenterIds("Lead", actor) !== "ALL") {
    await logScopeBypass(actor, "import/leads/registered: dedupe+gộp lead theo SĐT toàn hệ thống");
  }
  const [centers, orgUnits, courses, users, existingLeads] = await Promise.all([
    sdb.center.findMany({ where: { code: { not: null } }, select: { id: true, code: true } }),
    sdb.orgUnit.findMany({ where: { deletedAt: null }, select: { id: true, code: true, type: true } }),
    sdb.course.findMany({ select: { id: true, name: true, slug: true, price: true } }),
    sdb.user.findMany({
      where: { deletedAt: null, isActive: true },
      select: { id: true, name: true, role: true, roles: true },
    }),
    phones.length > 0
      ? scopedDb(actor, { bypass: true }).lead.findMany({
          // AUTH-SĐT P1 — tìm cả bản ghi `0…` cũ chưa backfill, nếu không thì
          // đường GỘP ngừng thấy lead cũ và import sẽ tạo lead trùng.
          where: { phone: { in: expandPhoneVariants(phones) }, deletedAt: null },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            parentName: true,
            phone: true,
            status: true,
            note: true,
            centerId: true,
            orgUnitId: true,
            courseId: true,
            assignedToId: true,
            familyConsentStage: true,
            children: {
              select: {
                id: true,
                fullName: true,
                gradeLevel: true,
                ageYears: true,
                note: true,
                interestedCourseId: true,
                interestedCenterId: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  // DB có thể chứa lead trùng SĐT (data cũ) → GỘP vào lead CŨ NHẤT (câu 34: giữ record cũ).
  const existingByPhone = new Map<string, ExistingLead>();
  for (const l of existingLeads) {
    // Key theo canonical: query trên trả về cả 2 dạng, key thô sẽ tra trượt.
    const k = phoneKey(l.phone);
    if (!existingByPhone.has(k)) existingByPhone.set(k, l as ExistingLead);
  }

  const courseKeyMap = buildCourseKeyMap(courses);
  const priceByCourseId = new Map(courses.map((c) => [c.id, c.price ?? 0]));

  /** Giá niêm yết của dòng (0 nếu chưa khớp được khoá). */
  const listPriceOf = (c: {
    courseRaw: string | null;
  }): number => {
    const id =
      (c.courseRaw &&
        (courseKeyMap.get(normalizeVi(c.courseRaw)) ?? courseKeyMap.get(compactKey(c.courseRaw)))) ||
      null;
    return id ? (priceByCourseId.get(id) ?? 0) : 0;
  };

  /**
   * Chia phần chênh giữa giá niêm yết và tiền đã thu thành giảm giá / công nợ.
   * Luật ở lib/lead/import-fee-plan.ts (thuần, test bằng chính dòng thật trong file).
   * Ô người nhập tự sửa ở màn xem thử THẮNG suy đoán của máy.
   */
  const feePlanFor = (
    c: {
      paidAmount: number | null;
      noteRaw: string | null;
      payIn2: boolean;
      discountKind: "PERCENT" | "AMOUNT" | null;
      discountValue: number | null;
      discountReason: string | null;
    },
    listPrice: number,
  ) =>
    planRowFee({
      listPrice,
      paid: c.paidAmount ?? 0,
      note: c.noteRaw,
      payIn2: c.payIn2,
      manualDiscountAmount:
        c.discountValue === null || !c.discountKind
          ? null
          : c.discountKind === "PERCENT"
            ? Math.round((listPrice * c.discountValue) / 100)
            : Math.min(c.discountValue, listPrice),
      manualDiscountReason: c.discountReason,
    });

  // Hội sở KHÔNG nhận lead → loại khỏi bảng tra ngay từ đầu. File Excel ghi mã HO thì
  // rơi vào `unmatchedCenters` (cảnh báo ở màn xem thử) chứ KHÔNG âm thầm gắn vào HO.
  const nonEnrollable = await getNonEnrollableCenterIds();
  const plan = planRegisteredImport(parsed, {
    centerByCode: new Map(
      centers
        .filter((c) => c.code && !nonEnrollable.includes(c.id))
        .map((c) => [c.code as string, c.id]),
    ),
    orgUnitByCode: new Map(
      orgUnits.filter((o) => o.code && o.type === "CENTER").map((o) => [o.code, o.id]),
    ),
    courseByKey: buildCourseKeyMap(courses),
    salesUsers: users.map((u) => ({
      id: u.id,
      name: u.name,
      roles: [...new Set([u.role, ...u.roles])],
    })),
    existingByPhone,
  });

  // ── Câu 34 (user chốt 09/07/2026): CHẶN gộp cross-center ──────────────────
  // Trước đây đường GỘP là dedupe SĐT toàn hệ thống: Sale CS1 import một SĐT đang thuộc
  // lead của CS2 thì ghi đè/bổ sung thẳng vào lead CS2 — vượt qua cách ly cơ sở, và
  // đường ghi KHÔNG được scopedDb bảo vệ (scopedDb chỉ scope READ).
  // Nay: existing lead có centerId ngoài phạm vi actor → KHÔNG gộp, KHÔNG tạo mới, chỉ
  // báo SĐT. Không trả tên phụ huynh / trạng thái / người phụ trách (không lộ cơ sở khác).
  // Lead untagged (centerId null) vẫn gộp — không phải dữ liệu của cơ sở nào.
  const { allowed: scopedMerges, rejectedPhones } = splitMergesByScope(
    plan.merges,
    new Map([...existingByPhone].map(([phone, l]) => [phone, l.centerId])),
    (centerId) => passesScope("Lead", { centerId }, actor),
  );
  const mergeRejected = rejectedPhones.map((sdt) => ({ sdt }));

  const changedMerges = scopedMerges.filter((m) => m.changed);

  // ── Đồng bộ ngược sang HỒ SƠ HỌC VIÊN (chốt 05/08). Con của lead đã được chốt
  // thành học viên từ đợt trước thì import lại phải đắp luôn cho học viên đó, chứ
  // không dừng ở Lead. Đường đi: LeadChild → Enrollment.leadChildId → Student.
  // CCCD là PII → chỉ ghi khi actor có quyền, giống màn hồ sơ học viên.
  const canWritePii = await checkPermission("payments:view-pii");
  const childIdsInMerge = scopedMerges.flatMap((m) => [
    ...m.childUpdates.map((cu) => cu.childId),
    ...(existingByPhone.get(m.phone)?.children.map((c) => c.id) ?? []),
  ]);
  const studentSyncs: { studentId: string; set: ReturnType<typeof planStudentSync> }[] = [];
  if (childIdsInMerge.length > 0) {
    const links = await sdb.enrollment.findMany({
      where: { leadChildId: { in: [...new Set(childIdsInMerge)] } },
      select: { leadChildId: true, studentId: true },
    });
    const studentIdByChild = new Map(
      links.filter((l) => l.leadChildId).map((l) => [l.leadChildId as string, l.studentId]),
    );
    const students = await sdb.student.findMany({
      where: { id: { in: [...new Set([...studentIdByChild.values()])] }, deletedAt: null },
      select: { id: true, parentName: true, parentPhone: true, parentNationalId: true, address: true },
    });
    const studentById = new Map(students.map((s) => [s.id, s]));

    for (const m of scopedMerges) {
      const p = parsed.parents.find((x) => x.phone === m.phone);
      if (!p) continue;
      const info = {
        parentName: p.parentName,
        parentPhone: canonicalPhone(p.phone) ?? p.phone,
        cccd: p.parentCccd,
        address: p.address,
      };
      const childIds = [
        ...m.childUpdates.map((cu) => cu.childId),
        ...(existingByPhone.get(m.phone)?.children.map((c) => c.id) ?? []),
      ];
      for (const sid of new Set(
        childIds.map((cid) => studentIdByChild.get(cid)).filter((x): x is string => !!x),
      )) {
        const s = studentById.get(sid);
        if (!s) continue;
        const set = planStudentSync(s, info, { canWritePii });
        if (Object.keys(set).length > 0) studentSyncs.push({ studentId: sid, set });
      }
    }
  }

  // ── Cách ly cơ sở trên đường TẠO lead (DoD#4). scopedDb chỉ scope READ, KHÔNG
  // scope WRITE → chốt WRITE bằng passesScope per-lead như route import sự kiện
  // (app/api/admin/import/leads/route.ts): actor center-level KHÔNG được tạo lead
  // cho cơ sở NGOÀI phạm vi (vd Sale CS1 gặp dòng gắn CS2 → loại, không tạo lead CS2).
  // Lead untagged (centerId null) KHÔNG phải leak cross-center → giữ (tạo như hiện trạng;
  // gán cơ sở sau). Đường GỘP nay cũng bị chặn cross-center — xem `mergeRejected` bên dưới.
  const scopeRejected: { sdt: string; tenPH: string; coSo: string }[] = [];
  const scopedCreates = plan.creates.filter((c) => {
    if (c.centerId == null || passesScope("Lead", { centerId: c.centerId }, actor)) {
      return true;
    }
    scopeRejected.push({ sdt: c.phone, tenPH: c.parentName, coSo: c.centerId });
    return false;
  });

  // ── QUY NGUỒN (PR2, đường E — đường nhập LỚN NHẤT, chạy hằng ngày) ───────────────────────────────────────────
  // MỘT lượt cho cả lô, TRƯỚC transaction, bằng `db` KHÔNG scope (T11/T12). `sdb`/`txRaw` là client ĐÃ BỌC phạm vi: tra
  // kế thừa theo SĐT hay SĐT nhân viên qua chúng là bỏ sót im lặng dữ liệu cơ sở khác. Transaction ghi 180 giây từng chết
  // ở 60 giây ⇒ KHÔNG có N+1 trong đó: trong `tx` chỉ còn hai câu `createMany`. Cờ master TẮT ⇒ `{ bat: false }` ×N.
  const nguonBat = await laQuanLyNguonBat();
  // F1 (19/10/2026): `Lead.source` là khoá định tuyến, không phải ô tự do — xem chú thích cùng tên ở `import/leads/route.ts`. Cờ BẬT ⇒ nhãn ngoài 28 nhãn đã chốt ghi «Import Excel» (KHÔNG phải
  // «Import Excel ĐK»: đó là nhãn #26, nhóm nhân sự — di trú sẽ đọc lại `Lead.source` và đổi nguồn lead âm thầm); chuỗi gốc đi tiếp ở `nhanKhai` ⇒ `signals.nhanGoc`. Ô trống vẫn là «Import Excel ĐK» như cũ.
  // 28/10/2026 — CÓ «Nguồn của cả file» ⇒ nhãn kỹ thuật cố định: nguồn nghiệp vụ do lựa chọn đó quyết, nhãn trong file (cột «Nguồn» của file Sale) KHÔNG được quyết nhóm,
  // kể cả qua `Lead.source` mà vét/di trú đọc lại. Chuỗi gốc vẫn còn ở `nhanKhai` ⇒ `signals.nhanGoc`.
  const sourceGhiLead = (nhan: string): string => (nguonChon ? "Import Excel" : nguonBat ? leadSourceTuNhanExcel(nhan, "Import Excel") : nhan);

  // ── MÃ NV GIỚI THIỆU (cột tuỳ chọn, 09/10/2026) ───────────────────────────────────────────────────────────────────────────────
  // Cùng luật với đường Excel sự kiện (`app/api/admin/import/leads/route.ts`): giải TRƯỚC `chuanBiQuyNguon`, bằng `db` KHÔNG scope, không
  // dòng nào có mã ⇒ 0 truy vấn thêm. Khác ở MỘT điểm: file đăng ký CÓ cột "Ngày" ⇒ mã giải theo ngày trên phiếu (mã đã bị hoán vị 04/09).
  // Mã không dùng được ⇒ CẢNH BÁO ở màn xem thử, lead vẫn tạo KHÔNG có người giới thiệu — không bao giờ đoán người.
  const bayGioNhap = new Date();
  const parentTheoSdt = new Map(parsed.parents.map((p) => [p.phone, p] as const));
  const gopMa = scopedCreates.map((c) => gopMaCungSdt(parentTheoSdt.get(c.phone)?.referrerCodes ?? []));
  // 28/10/2026 — CÓ «Nguồn của cả file» ⇒ cột «Mã NV giới thiệu» KHÔNG áp dụng (người giới thiệu do lựa chọn đó quyết): bỏ hẳn bước giải mã (0 truy vấn), từng phụ huynh có mã được
  // liệt kê ở `maNvGioiThieuBoQua` (loại `CHON_NGUON`). Không có `nguonChon` (module TẮT) ⇒ đường cũ y nguyên.
  const maNvKq = nguonChon
    ? null
    : await giaiMaNvGioiThieuTheoLo(db, {
        nguonBat,
        bayGio: bayGioNhap,
        dong: scopedCreates.map((c, i) => ({
          maTho: gopMa[i]!.goc,
          nhanKhai: c.source,
          ngayGiaiMa: ngayGiaiMaTuDongDangKy((parentTheoSdt.get(c.phone)?.children ?? []).map((ch) => ch.dateRegistered), bayGioNhap),
        })),
      });
  // `loai` (11/10/2026) = vì sao mã không dùng được (`LoaiMaNvSai`) hoặc `DA_CO_LEAD` (SĐT đã có lead ⇒ first-claim, mã không có tác dụng). Mã SAI không chỉ là cảnh báo
  // ở màn xem thử: nó đi tiếp vào quy nguồn (`maNvSai`) để lead mang dấu «mã NV giới thiệu sai» vào hàng chờ nguồn thay vì rơi UNKNOWN và mất mã.
  const maNvBoQua: { sdt: string; lyDo: string; loai: string }[] = [];
  let maNvTat = false;
  const maNvSaiCuaDong: (MaNvSai | null)[] = [];
  const nhanSuCuaDong: (string | null)[] = scopedCreates.map((c, i) => {
    maNvSaiCuaDong[i] = null;
    if (maNvKq === null) {
      if ((parentTheoSdt.get(c.phone)?.referrerCodes.length ?? 0) > 0) {
        maNvBoQua.push({ sdt: c.phone, lyDo: "người giới thiệu do ô «Nguồn của cả file» quyết; cột Mã NV giới thiệu không áp dụng", loai: "CHON_NGUON" });
      }
      return null;
    }
    if (gopMa[i]!.khacNhau) {
      maNvBoQua.push({ sdt: c.phone, lyDo: "các dòng cùng SĐT ghi mã nhân viên KHÁC NHAU — không ghi người giới thiệu cho lead này", loai: "KHAC_MA" });
      maNvSaiCuaDong[i] = maNvSaiKhacMa(cacMaGocKhacNhau(parentTheoSdt.get(c.phone)?.referrerCodes ?? []));
      return null;
    }
    const kq = maNvKq[i]!;
    if (kq.kieu === "TAT") {
      maNvTat = true;
      return null;
    }
    if (kq.kieu === "BO_QUA") {
      maNvBoQua.push({ sdt: c.phone, lyDo: kq.lyDo, loai: kq.phanLoai });
      maNvSaiCuaDong[i] = maNvSaiTuKetQua(kq);
      return null;
    }
    return kq.kieu === "DUNG" ? kq.employeeId : null;
  });
  // SĐT ĐÃ CÓ lead ⇒ GỘP, nguồn gốc giữ nguyên (first-claim, D3): mã trong file KHÔNG có tác dụng — nói ra, đừng để người nhập tưởng đã ghi.
  for (const m of scopedMerges) {
    if ((parentTheoSdt.get(m.phone)?.referrerCodes.length ?? 0) > 0) {
      maNvBoQua.push({ sdt: m.phone, lyDo: 'SĐT đã có lead nên nguồn gốc giữ nguyên; cần đổi người giới thiệu thì dùng "Đổi nguồn" trên lead', loai: "DA_CO_LEAD" });
    }
  }

  const chuanBiTao: NguonDaChuanBi[] = await chuanBiQuyNguon(
    db,
    scopedCreates.map((c, i) => ({
      bayGio: new Date(),
      duongVao: "import-dang-ky",
      conversionEntry: sourceGhiLead(c.source),
      nhanKhai: c.source,
      laNhapExcel: true,
      sdtKhach: c.phone,
      maNvNguoiNhap: null,
      nguoiNhapUserId: session.user.id ?? null,
      nhanSuGioiThieuEmployeeId: nhanSuCuaDong[i] ?? null,
      // «Nguồn của cả file»: MỘT lựa chọn cho mọi phụ huynh mới ⇒ luật `CHON_NGUON` thắng mọi luật tự động. `null` (module TẮT) = hành vi cũ.
      nguonChon,
      maNvSai: maNvSaiCuaDong[i] ?? null,
      phuHuynhGioiThieu: null,
      ref: null,
      refSau: [],
      quangCao: KHONG_CO_TIN_HIEU_NGUON.quangCao,
      utm: KHONG_CO_TIN_HIEU_NGUON.utm,
      pageId: null,
      orgUnitId: c.orgUnitId,
      centerId: c.centerId,
    })),
  );
  // Lựa chọn «Nguồn của cả file» KHÔNG ghi được (nhóm đã ngừng · người đã nghỉ · giải trình ngắn…) ⇒ lỗi của CẢ FILE: MỘT câu, 0 lead — thay vì một bảng «KHÔNG được tạo» N dòng giống hệt.
  const loiCaFile = nguonChon ? loiNguonCaFile(chuanBiTao) : null;
  if (loiCaFile) return err(400, "NGUON_CA_FILE", loiCaFile);
  // Cơ sở ĐÃ ép chọn nguồn + nhãn lạ ⇒ dòng LỖI ở dry-run và KHÔNG tạo lead ở confirm ([NHH-SRC-22b]); cơ sở chưa ép chọn
  // thì không chặn (attribution UNKNOWN + signals.nhanGoc — đường máy, T4).
  const nguonBiChan: { sdt: string; nhan: string; lyDo: string }[] = [];
  const taoDuoc: { c: LeadCreatePlanNguon; cb: NguonDaChuanBi }[] = [];
  // Lead SẼ tạo mà nguồn ĐANG CHỜ NGƯỜI DUYỆT (`phanLoaiDongNhap` = SUCCESS_WITH_REVIEW): màn hình KHÔNG được nói «đã ghi nguồn» cho chúng. `sdt` có mã NV sai đi kèm để liệt kê.
  const choDuyetSdt = new Set<string>();
  scopedCreates.forEach((c, i) => {
    const cb = chuanBiTao[i]!;
    if (cb.bat && cb.chanNhap) {
      nguonBiChan.push({ sdt: c.phone, nhan: c.source, lyDo: cb.chanNhap });
      return;
    }
    taoDuoc.push({ c, cb });
    const loai = phanLoaiDongNhap({ loi: false, daCoLead: false, lyDoHangCho: cb.bat ? lyDoHangChoCuaKetQua(cb.ketQua) : null, canXemKhac: false });
    if (loai === "SUCCESS_WITH_REVIEW") choDuyetSdt.add(c.phone);
  });

  // Phụ huynh KHÔNG được ghi lượt này: nguồn lạ ở cơ sở ép chọn nguồn · cơ sở ngoài phạm vi quyền · SĐT thuộc lead cơ sở khác.
  // `phuHuynh`/`hocVien` ở dưới là số TRONG FILE (gồm cả họ); `*SeGhi` trừ họ ra — màn xem thử phải in được số THẬT SỰ sẽ vào hệ thống,
  // và phía client không tự trừ được vì `nguonBiChan` không mang số con của từng phụ huynh.
  const khongDuocGhi = new Set<string>([
    ...nguonBiChan.map((r) => r.sdt),
    ...scopeRejected.map((r) => r.sdt),
    ...mergeRejected.map((r) => r.sdt),
  ]);
  const phuHuynhSeGhi = parsed.parents.filter((p) => !khongDuocGhi.has(p.phone));

  const summary = {
    // PR2 — dòng bị chặn vì nhãn nguồn lạ ở cơ sở đã ép chọn (không tạo lead). Rỗng khi cờ TẮT hoặc cơ sở chưa ép chọn.
    nguonBiChan,
    // Cột "Mã NV giới thiệu": dòng có mã mà mã KHÔNG được áp dụng (lead vẫn tạo/gộp). `maNvGioiThieuTat` = quản lý nguồn đang TẮT nên KHÔNG mã nào được ghi.
    // Dòng bị CHẶN (nguồn lạ) không được tạo ⇒ không nói "mã NV không áp dụng" cho nó (cùng lớp lỗi với `warnings` của đường Excel sự kiện).
    maNvGioiThieuBoQua: maNvBoQua.filter((r) => !khongDuocGhi.has(r.sdt)),
    maNvGioiThieuTat: maNvTat,
    // Kết quả NGUỒN (11/10/2026): `choDuyetNguon` = lead MỚI mà nguồn còn chờ duyệt (hàng chờ nguồn) — KHÔNG phải lỗi; `nguonGiuNguyen` = phụ huynh gộp vào lead có sẵn (first-claim, nguồn gốc không đổi).
    choDuyetNguon: choDuyetSdt.size,
    nguonGiuNguyen: scopedMerges.length,
    // Lỗi hệ thống ở bước quy nguồn (bị nuốt, lead vẫn tạo): số dòng sẽ KHÔNG có quy nguồn — để người nhập thấy, không im lặng.
    nguonThieu: chuanBiTao.filter((c) => !c.bat && c.loi !== undefined).length,
    // Số hồ sơ HỌC VIÊN đã tồn tại sẽ được đắp thêm thông tin từ file này.
    seDongBoHocVien: studentSyncs.length,
    // Preview dry-run theo spec task #07.
    tongDongDoc: parsed.totalDataRows,
    boQua: parsed.skippedEmpty,
    hopLe: parsed.validRows,
    gopTrongFile: parsed.mergedDuplicateRows,
    loi: parsed.errors.map((e) => ({ sheet: e.sheet, dong: e.row, lyDo: e.reason })),
    phuHuynh: parsed.parents.length,
    hocVien: parsed.parents.reduce((n, p) => n + p.children.length, 0),
    // Số THẬT SỰ sẽ được ghi (trừ phụ huynh bị chặn / ngoài phạm vi / trùng cơ sở khác) — xem `khongDuocGhi`.
    phuHuynhSeGhi: phuHuynhSeGhi.length,
    hocVienSeGhi: phuHuynhSeGhi.reduce((n, p) => n + p.children.length, 0),
    seTao: taoDuoc.map(({ c }) => ({
      sdt: c.phone,
      tenPH: c.parentName,
      soCon: c.children.length,
    })),
    ngoaiPhamVi: scopeRejected,
    seGop: scopedMerges.map((m) => ({
      sdt: m.phone,
      tenPH: m.parentName,
      soConMoi: m.newChildren.length,
      coThayDoi: m.changed,
    })),
    // Câu 34 — SĐT trùng lead cơ sở khác: không gộp, không tạo. Chỉ SĐT (không lộ tên).
    trungCoSoKhac: mergeRejected,
    salesKhongKhop: plan.unmatchedSales,
    khoaKhongKhop: plan.unmatchedCourses,
    coSoKhongKhop: plan.unmatchedCenters,
    // 04/08 — DÒNG CẦN KIỂM TRA: vẫn import được, nhưng thiếu/mờ thông tin. Liệt kê
    // ở màn xem thử để người nhập sửa NGAY TRONG EXCEL rồi tải lại, thay vì import
    // xong mới đi dò từng lead từng phụ huynh.
    // Cùng phụ huynh + cùng khoá tách thành 2 dòng: 1 em trả 2 đợt hay 2 em thật?
    // Ca thật 04/08: "Quân" + "Nguyễn Ngọc Quân" (4.000.000 + 4.640.000 = đúng giá
    // niêm yết) — bộ nhập cũ tạo 2 học viên + 2 đơn hàng.
    // Chỉ phụ huynh SẼ GHI (`phuHuynhSeGhi`): nghi tách học viên của người không được ghi là việc vô ích, và là một số không-thật.
    nghiTrung: phuHuynhSeGhi.flatMap((p) => {
      const byCourse = new Map<string, typeof p.children>();
      for (const c of p.children) {
        const k = c.courseRaw ?? "(trống)";
        if (!byCourse.has(k)) byCourse.set(k, []);
        byCourse.get(k)!.push(c);
      }
      return [...byCourse.values()]
        .filter((rows) => rows.length > 1)
        .map((rows) => {
          const d = detectSameStudent(
            rows.map((r) => ({ fullName: r.fullName, paid: r.paidAmount ?? 0 })),
            listPriceOf(rows[0]!),
          );
          return {
            sdt: p.phone,
            tenPH: p.parentName,
            hocVien: rows.map((r) => r.fullName),
            khoa: rows[0]!.courseRaw,
            ketLuan: d.verdict,
            canCu: d.evidence,
          };
        })
        .filter((r) => r.ketLuan !== "DIFFERENT_STUDENTS");
    }),
    // Bảng đối chứng: người nhập KHÔNG kiểm nổi 81 dòng, nhưng kiểm được 1 con số —
    // "tổng đã thu" đối chiếu sao kê/sổ quỹ. Sai ở đâu thì lệch tổng lộ ra ngay.
    doiChung: (() => {
      let daThu = 0, giam = 0, no = 0, boQua = 0;
      // Cũng chỉ phụ huynh SẼ GHI: "khớp sổ quỹ" mà cộng cả tiền của dòng bị chặn thì người nhập thấy khớp trong khi hệ thống chỉ ghi phần còn lại.
      for (const p of phuHuynhSeGhi)
        for (const c of p.children) {
          const fp = feePlanFor(c, listPriceOf(c));
          if (fp.treatment === "REFUND") { boQua++; continue; }
          daThu += c.paidAmount ?? 0;
          giam += fp.discountAmount;
          no += fp.remaining;
        }
      return { daThu, giam, no, boQuaHoanPhi: boQua };
    })(),
    // 04/08 — DÒNG CẦN KIỂM TRA: vẫn import được, nhưng thiếu/mờ thông tin, HOẶC máy
    // không đủ căn cứ chia phần chênh học phí (giảm giá hay công nợ?).
    // Chỉ phụ huynh SẼ ĐƯỢC GHI: dòng của phụ huynh bị chặn/ngoài phạm vi không cần ai quyết định học phí.
    canKiemTra: phuHuynhSeGhi.flatMap((p) =>
      p.children
        .filter((c) => c.warnings.length > 0 || feePlanFor(c, listPriceOf(c)).needsHuman)
        .map((c) => ({
          sdt: p.phone,
          hocVien: c.fullName,
          sheet: c.sources[0]?.sheet ?? "",
          dong: c.sources[0]?.row ?? 0,
          thieu: c.warnings,
          daDong: c.paidAmount,
          cachDong: c.feeMode,
          tuoi: c.ageYears,
          // Tiền — tính TẠI ĐÂY vì cần giá niêm yết của khoá (parser thuần, không có DB).
          ...(() => {
            const giaNiemYet = listPriceOf(c);
            const p = feePlanFor(c, giaNiemYet);
            return {
              giaNiemYet,
              giamTinhRa: p.discountAmount,
              tongPhaiNop: p.totalAmount,
              conLai: p.remaining,
              tra2Dot: c.payIn2,
              hanDot2: c.dueDate2,
              giamKieu: c.discountKind,
              giamGiaTri: c.discountValue,
              giamLyDo: c.discountReason || p.reason,
              // 04/08 — máy tự phân loại phần chênh: giảm giá thật / công nợ / phải hỏi.
              xuLy: p.treatment,
              canCu: p.evidence,
              // Học phí lệch giữa các sheet = tiền, không phải chuyện nhỏ. Nếu chỉ
              // để nó là một dòng cảnh báo nằm lẫn giữa hàng chục dòng khác thì rất
              // dễ bấm ghi thẳng và ghi nhận THIẾU tiền (đo file thật: 7 dòng, lệch
              // 30.736.000). Nâng thành dòng BẮT BUỘC QUYẾT → nổi lên đầu, viền đỏ.
              phaiXem: p.needsHuman || c.warnings.some((w) => w.includes(CROSS_SHEET_FEE_WARNING)),
            };
          })(),
          // Giá trị ĐANG dùng (đã tính cả ô người nhập vừa sửa) → đổ vào ô nhập
          // trên màn, để sửa tiếp là sửa trên chính con số mình đang nhìn.
          giaTri: {
            grade: c.grade ?? "",
            course: c.courseRaw ?? "",
            tuition: c.tuitionRaw ?? "",
            center: c.centerCode ?? "",
            // File không ghi tên PH → hiện SẴN tên sẽ được ghi ("Phụ huynh của <tên con>")
            // thay vì ô trống, để người nhập thấy đúng cái hệ thống sắp lưu và sửa đè được.
            parentName: parentDisplayName(p.parentName, p.children, p.phone),
            parentCccd: p.parentCccd ?? "",
            address: p.address ?? "",
            note: c.noteRaw ?? "",
          },
        })),
    ),
  };

  if (mode === "dry-run") {
    return NextResponse.json({ ok: true, data: { mode, ...summary } });
  }

  // ── mode=confirm: ghi DB trong transaction.
  const { actorId, actorName } = getAuditActor(session);
  let createdLeads = 0;
  let createdChildren = 0;
  let mergedLeads = 0;
  // Nhập tệp KHÔNG nâng bậc (OD-04): số có hồ sơ cũ «chưa đồng ý tư vấn» (kể cả đã mất / đã xoá) ⇒ lead mới giữ mức đó, KHÔNG gán
  // tư vấn viên theo tệp (W13/F2). Hỏi TRƯỚC giao dịch.
  const keThuaCua = await xetThuaKeBacTheoLo(taoDuoc.map(({ c }) => c.phone));
  const maLuotNhap = `nhap-tep:${randomUUID()}`;
  try {
    await sdb.$transaction(
      async (txRaw) => {
        // `sdb.$transaction` trả client ĐÃ mở rộng (scopedDb), khác kiểu với
        // `Prisma.TransactionClient` mà các helper dùng chung nhận. Cùng một ép kiểu
        // với `lop-trial/_actions.ts` — cùng lý do, cùng chỗ đọc.
        const tx = txRaw as unknown as Prisma.TransactionClient;
        const nguonMoi: { leadId: string; chuanBi: NguonDaChuanBi }[] = [];
        await inBatches(taoDuoc, async ({ c, cb }) => {
          const keThua = keThuaCua(c.phone);
          const nguoiPhuTrach = keThua.kieu === "GIU" ? null : c.assignedToId;
          const lucTao = new Date();
          const taoLead = await tx.lead.create({
            data: {
              ...cotThuaKe(keThua, lucTao),
              parentName: c.parentName,
              phone: c.phone,
              centerId: c.centerId,
              orgUnitId: c.orgUnitId, // dual-write 2-phase
              courseId: c.courseId,
              assignedToId: nguoiPhuTrach,
              assignedAt: nguoiPhuTrach ? new Date() : null,
              // 15/09/2026 — BẮT BUỘC. Danh sách /leads sắp theo `lastInboundAt` với
              // `nulls: 'last'`, nên lead tạo mà bỏ trống cột này bị đẩy xuống CUỐI mọi
              // trang. Cùng lỗ với đường import Excel sự kiện: người dùng báo "nhập xong
              // không thấy lead đâu", nhưng tìm theo SĐT/nguồn thì lại ra.
              lastInboundAt: new Date(),
              // BGĐ câu 4(1): khách ĐÃ đăng ký → DA_DANG_KY trực tiếp (backfill,
              // không đi transition guard C4). Convert → flow convert v2.
              // GĐ5 — lead nhập kiểu này CHƯA convert; mốc phân biệt là `convertedAt`
              // (vẫn null ở đây), không còn là bậc status riêng như REGISTERED cũ.
              status: "DA_DANG_KY",
              // `statusChangedAt` KHÔNG set ở đây — `Lead.statusChangedAt` có
              // `@default(now())`, đóng mốc cho MỌI đường tạo lead thay vì chỗ này
              // tự lo phần mình. Lead sinh ra ở đây cũng cố ý không có dòng sổ mở
              // đầu: không đường tạo lead nào khác ghi dòng mở đầu, thêm riêng ở đây
              // là làm sổ lệch chuẩn giữa các đường vào.
              source: sourceGhiLead(c.source),
              note: c.note,
              children: {
                create: c.children.map((ch) => ({
                  fullName: ch.fullName,
                  gradeLevel: ch.gradeLevel,
                  ageYears: ch.ageYears,
                  interestedCourseId: ch.interestedCourseId,
                  interestedCenterId: ch.interestedCenterId,
                  note: ch.note,
                })),
              },
              activities: {
                create: {
                  actorId,
                  actorName,
                  type: "NOTE",
                  content: `Nhập từ Excel danh sách đăng ký (Đã đăng ký, ${c.children.length} học viên)`,
                  metadata: { system: true, import: "registered-excel" },
                },
              },
            },
            select: { id: true },
          });
          await ghiVetThuaKe(tx, taoLead.id, keThua, { maLuot: maLuotNhap, now: lucTao });
          nguonMoi.push({ leadId: taoLead.id, chuanBi: cb });
          createdLeads++;
          createdChildren += c.children.length;
        });
        // PR2 — nguồn của mọi lead MỚI, CÙNG transaction, MỘT câu `createMany` (T12: số câu ghi không phụ thuộc số lead).
        await ghiQuyNguonTheoLo(tx, nguonMoi, actorId);

        await inBatches(changedMerges, async (m) => {
          const existing = existingByPhone.get(m.phone);
          // ⚠️ `status` được TÁCH khỏi `m.set` và đi qua cửa ghi `setLeadStatus`.
          //
          // Đây là lượt nâng bậc trên lead ĐANG CÓ (đường gộp), tức một lần đổi trạng
          // thái thật. Trải nó vào `...m.set` thì cột đổi nhưng sổ `LeadStatusHistory`
          // trống, `statusChangedAt` đứng im, và nếu sau này bảng gộp có nhánh hạ bậc
          // thì `droppedAtStage` cũng mất. Nhập tệp là đường đổi trạng thái HÀNG LOẠT
          // — chỗ khuyết sổ ở đây làm hỏng phễu nhiều lead một lượt chứ không phải một.
          const { status: bacTrongFile, assignedToId: saleTrongFile, ...setKhongStatus } = m.set;
          // CỔNG «KHÔNG GỌI» (OD-04): import KHÔNG BAO GIỜ nâng bậc; lead mới chỉ nhận quà giữ nguyên người phụ trách và bước phễu.
          const bacHienTai = await tx.lead.findUnique({ where: { id: m.leadId }, select: { familyConsentStage: true } });
          const duocTuyenSinh = duocVaoTuyenSinh(bacHienTai?.familyConsentStage);
          const bacMoi = duocTuyenSinh ? bacTrongFile : undefined;
          if (bacMoi) {
            await setLeadStatus({
              tx,
              leadId: m.leadId,
              to: bacMoi,
              source: "import",
              actorId,
              actorName,
              reason: "Gộp từ Excel danh sách đăng ký",
            });
          }
          await tx.lead.update({
            where: { id: m.leadId },
            data: {
              ...setKhongStatus,
              ...(m.noteAppend
                ? { note: existing?.note ? `${existing.note}\n\n${m.noteAppend}` : m.noteAppend }
                : {}),
              ...(duocTuyenSinh && saleTrongFile ? { assignedToId: saleTrongFile, assignedAt: new Date() } : {}),
              children: {
                create: m.newChildren.map((ch) => ({
                  fullName: ch.fullName,
                  gradeLevel: ch.gradeLevel,
                  // Nhánh TẠO có ageYears, nhánh GỘP thì thiếu — con thêm vào lead
                  // đã có bị mất tuổi. Cùng họ lỗi với childUpdates (vá 05/08).
                  ageYears: ch.ageYears,
                  interestedCourseId: ch.interestedCourseId,
                  interestedCenterId: ch.interestedCenterId,
                  note: ch.note,
                })),
              },
              activities: {
                create: {
                  actorId,
                  actorName,
                  type: "NOTE",
                  content: `Gộp từ Excel danh sách đăng ký (bổ sung field trống${m.newChildren.length > 0 ? `, +${m.newChildren.length} học viên` : ""}${bacMoi ? ", chuyển Đã đăng ký" : ""}${duocTuyenSinh ? "" : "; lead mới chỉ nhận quà nên KHÔNG gán tư vấn viên, KHÔNG đổi bước"})`,
                  metadata: { system: true, import: "registered-excel", merge: true },
                },
              },
            },
          });
          await Promise.all(
            m.childUpdates.map((cu) => {
              const before = existing?.children.find((ch) => ch.id === cu.childId);
              return tx.leadChild.update({
                where: { id: cu.childId },
                data: {
                  ...cu.set,
                  ...(cu.noteAppend
                    ? { note: before?.note ? `${before.note}\n\n${cu.noteAppend}` : cu.noteAppend }
                    : {}),
                },
              });
            }),
          );
          mergedLeads++;
          createdChildren += m.newChildren.length;
        });

        // PR2 — lead ĐÃ CÓ được gộp từ file: nhãn "Nguồn" trong file chỉ thành TOUCHPOINT `NHAP_EXCEL`, attribution KHÔNG đổi.
        await ghiTinHieuDenSauTheoLo(
          tx,
          changedMerges.map((m) => ({
            leadId: m.leadId,
            t: {
              kind: "NHAP_EXCEL" as const,
              conversionEntry: "import-dang-ky",
              nhanKhai: parsed.parents.find((x) => x.phone === m.phone)?.source ?? null,
              ref: null,
              quangCao: KHONG_CO_TIN_HIEU_NGUON.quangCao,
              utm: KHONG_CO_TIN_HIEU_NGUON.utm,
              pageId: null,
              // «Nguồn của cả file» (nếu có): CHỈ ghi lại vết người nhập đã chọn nhóm/người nào — attribution của lead ĐÃ CÓ không đổi (D3). Cùng hình với `ingest.ts`.
              nguoiGioiThieu:
                nguonChon && (nguonChon.employeeId || nguonChon.parentUserId || nguonChon.studentId)
                  ? { employeeId: nguonChon.employeeId, parentUserId: nguonChon.parentUserId, studentId: nguonChon.studentId }
                  : null,
              nhomChonId: nguonChon?.groupId ?? null,
            },
          })),
          actorId,
          nguonBat,
        );

        // Đắp sang hồ sơ học viên đã tồn tại (chỉ field đang trống — planStudentSync).
        await inBatches(studentSyncs, (su) =>
          tx.student.update({ where: { id: su.studentId }, data: su.set }),
        );
      },
      { timeout: 180_000 },
    );
  } catch (e) {
    return err(500, "WRITE_FAILED", `Lỗi ghi DB: ${e instanceof Error ? e.message : "Unknown"}`);
  }

  revalidatePath("/leads");
  return NextResponse.json({
    ok: true,
    data: {
      mode,
      ...summary,
      daTaoLead: createdLeads,
      daTaoHocVien: createdChildren,
      daGopLead: mergedLeads,
      daDongBoHocVien: studentSyncs.length,
      // `scopedMerges`, KHÔNG phải `plan.merges`: SĐT bị từ chối (`mergeRejected`, cơ sở khác) không phải "đã import trước đó".
      khongDoi: scopedMerges.length - changedMerges.length,
    },
  });
}
