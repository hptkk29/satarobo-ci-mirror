import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { scopedDb } from "@/lib/db-scope";
import { deriveSessionLabel } from "@/lib/lms/session-project-name";
import { KHOAN_DA_GHI_NHAN } from "@/lib/finance/ghi-nhan";
import { conLuotBu } from "@/lib/hoc-bu/luot-bu";
import { tongLuotCongThuc, khoaCap, type NguonCongThuc } from "@/lib/hoc-bu/luot-cong-thuc-db";
import { docSoLuot } from "@/lib/hoc-bu/so-luot";
import { docYeuCauMoCuaDong } from "@/lib/hoc-bu/yeu-cau-them-be-db";
import { LY_DO_DANG_CHO_DUYET_THEM } from "@/lib/hoc-bu/yeu-cau-them-be-thuan";
import { batBuocPhi, trangThaiPhi, duocXep, laDongMienPhi, type TrangThaiPhi, type KetQuaXep } from "@/lib/hoc-bu/xep-case";
import { timHocVienBu } from "@/lib/hoc-bu/loc";
import { loaiTuNguon, type LoaiBuVuot } from "@/lib/hoc-bu/loai-bu-vuot";

// DANH SÁCH CẦN BÙ (docs/hoc-bu/DAC-TA.md §2). Đọc qua `scopedDb` của người xem — MakeupNeed
// ∈ SCOPED_MODELS nên mỗi cơ sở chỉ thấy học viên của mình (chốt 3: không chéo cơ sở).
//
// Riêng DÒNG ĐƠN (số buổi mua) và TIỀN PHÍ BÙ đọc bằng `db` trần: đó là đầu vào để TÍNH lượt
// và cổng "đã thu tiền chưa", không phải dữ liệu bày ra — người xem là Sale/quản lý lớp, có
// người không có quyền đơn hàng, và cắt theo quyền của họ là tính sai lượt mà không báo gì.
//
// `boSungDong` dùng CHUNG cho màn hình và cho server action xếp case: nút mở trên màn và cổng
// ở máy chủ phải tính trên cùng một phép (luật 12).

/**
 * Dữ liệu học bù cũ BỎ QUA (chốt 12) — chỉ nhận buổi vắng ghi nhận từ 20/09/2026.
 * 02/10/2026 (lần 2) chủ dự án: "lấy data từ 20/9" — kèm `scripts/bu-vang-tu-ngay.ts` tạo dòng
 * chờ bù cho buổi vắng từ 20/09 chưa có MakeupNeed (vắng có phép theo luật cũ).
 * 02/10/2026 chủ dự án lùi mốc 01/10 → 30/09: đo prod, buổi vắng điểm danh TỐI 30/09 (18:13)
 * bị mốc cũ loại dù người dùng coi là dữ liệu mới.
 */
export const HOC_BU_TU_NGAY = new Date("2026-09-20T00:00:00+07:00");

type Sdb = ReturnType<typeof scopedDb>;

function uniqBy<T>(xs: readonly T[], key: (x: T) => string): T[] {
  return [...new Map(xs.map((x) => [key(x), x])).values()];
}

export type DongCanBu = {
  id: string;
  studentId: string;
  hocVien: string;
  lop: string;
  khoa: string;
  centerId: string | null;
  courseId: string;
  /** Lớp của buổi vắng — sổ lượt cần nó để khởi tạo tài khoản (công thức tính theo lớp). */
  classId: string;
  /** Bài của buổi vắng = buổi bù. null ⇒ không nhóm được với ai. */
  lessonId: string | null;
  /** HỌC VƯỢT (bé vào lớp giữa chừng, học đuổi buổi đã dạy) hay HỌC BÙ — từ `MakeupNeed.sourceType`, xem `loai-bu-vuot.ts`. Hai loại xếp chung một case được (27/11/2026). */
  loai: LoaiBuVuot;
  ngayVang: Date | null;
  /** Nhãn buổi chuẩn ("Buổi 14 - HP2 - Tên bài"), `deriveSessionLabel`. */
  buoiVang: string | null;
  luot: { tong: number; daDung: number; con: number };
  phi: TrangThaiPhi;
  xep: KetQuaXep;
  /**
   * 24/10/2026 — dòng này đang có YÊU CẦU thêm vào một case chờ quản lý cơ sở duyệt. `xep` ĐÃ tính điều đó (không xếp được, kèm lý do) nên bảng Cần bù, danh sách ứng viên
   * và cổng xếp đều khoá đúng một chỗ; cờ này chỉ để đường DUYỆT biết mà tính lại `xep` không kể yêu cầu của chính nó (`duocXep(phi)`).
   */
  yeuCauThemMo: boolean;
  /** Đơn "xin học bù" phụ huynh gửi cho ĐÚNG buổi này (hoặc đơn chung chưa chỉ buổi). */
  donPhuHuynh: { dungBuoi: boolean; ngayMongMuon: Date | null } | null;
};

export type LocCanBu = {
  trang: number;
  soDong: number;
  centerId?: string;
  courseId?: string;
  /** Lọc một lớp (lớp của buổi vắng). */
  classId?: string;
  /** Chuỗi tìm đã chuẩn hoá (`chuanHoaTim`) — tên / mã học viên / tên lớp. */
  tim?: string;
  /** Chỉ học vượt / chỉ học bù. Bỏ trống = cả hai. */
  loai?: LoaiBuVuot;
  /**
   * Sale (không có `makeup:view-all`) chỉ thấy học viên mình PHỤ TRÁCH — BẮT BUỘC khai (luật 7):
   * `null` = thấy mọi học viên trong tầm nhìn cơ sở; id = chỉ học viên của Sale đó.
   */
  chiCuaSale: string | null;
};

/**
 * "Học viên do Sale X phụ trách" — cùng định nghĩa màn chat (`lib/chat/dm.ts`):
 * `Enrollment.saleId`, rơi về Sale của phiếu lead khi ghi danh chưa gán Sale.
 */
export function hocVienCuaSale(saleId: string): Prisma.StudentWhereInput {
  return {
    OR: [
      { enrollments: { some: { saleId, deletedAt: null } } },
      { enrollments: { none: { saleId: { not: null }, deletedAt: null } }, lead: { assignedToId: saleId } },
    ],
  };
}

export function whereCanBu(loc: Omit<LocCanBu, "trang" | "soDong">): Prisma.MakeupNeedWhereInput {
  return {
    status: "PENDING",
    waivedAt: null,
    createdAt: { gte: HOC_BU_TU_NGAY },
    class: {
      deletedAt: null,
      course: { choPhepHocBu: true },
      ...(loc.courseId ? { courseId: loc.courseId } : {}),
      ...(loc.classId ? { id: loc.classId } : {}),
    },
    ...(loc.centerId ? { centerId: loc.centerId } : {}),
    // Cùng một phép chia với `loaiTuNguon`: chỉ ORDER_CONVERSION là vượt, mọi giá trị khác là bù.
    ...(loc.loai === "VUOT" ? { sourceType: "ORDER_CONVERSION" as const } : loc.loai === "BU" ? { sourceType: { not: "ORDER_CONVERSION" as const } } : {}),
    ...(loc.chiCuaSale ? { student: hocVienCuaSale(loc.chiCuaSale) } : {}),
    // Tìm đứng trong AND: `student` ở trên đã là khoá của lọc Sale — gộp phẳng là ghi đè nhau.
    ...(loc.tim ? { AND: [timHocVienBu(loc.tim)] } : {}),
  };
}

export async function docDanhSachCanBu(
  sdb: Sdb,
  loc: LocCanBu,
): Promise<{ dong: DongCanBu[]; tong: number; trang: number; soTrang: number }> {
  const where = whereCanBu(loc);
  const tong = await sdb.makeupNeed.count({ where });
  const soTrang = Math.max(1, Math.ceil(tong / loc.soDong));
  const trangDung = Math.min(Math.max(1, Math.floor(loc.trang) || 1), soTrang);

  const needs = await sdb.makeupNeed.findMany({
    where,
    // Gom bé CÙNG buổi đứng cạnh nhau — người xếp case nhìn một lượt là thấy nhóm.
    orderBy: [{ centerId: "asc" }, { missedLessonId: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    skip: (trangDung - 1) * loc.soDong,
    take: loc.soDong,
    select: CHON_NEED,
  });
  return { dong: await boSungDong(sdb, needs), tong, trang: trangDung, soTrang };
}

/**
 * Đọc lại đúng các dòng (đang chờ bù) theo id — cho server action xếp case / tạo phí.
 * `chiCuaSale` BẮT BUỘC khai (T10, luật 7): `null` = thấy hết trong tầm nhìn cơ sở; id = chỉ học viên do Sale đó phụ trách. Dòng của học viên khác
 * KHÔNG trả về — nơi gọi thấy "thiếu dòng" và từ chối cả lô (không xếp nửa chừng).
 */
export async function docDongTheoId(sdb: Sdb, ids: readonly string[], chiCuaSale: string | null): Promise<DongCanBu[]> {
  if (ids.length === 0) return [];
  const needs = await sdb.makeupNeed.findMany({
    where: { id: { in: [...ids] }, status: "PENDING", waivedAt: null, ...(chiCuaSale ? { student: hocVienCuaSale(chiCuaSale) } : {}) },
    select: CHON_NEED,
  });
  // `id IN (…)` KHÔNG có thứ tự bảo đảm: Postgres trả theo vị trí vật lý, và vị trí ấy đổi sau mỗi lần UPDATE. Người gọi dựa vào thứ tự
  // (bộ bài của case = các bài theo thứ tự dòng được chọn, bài ĐẦU là bài chính) nên trả đúng thứ tự `ids` — đo 09/10: [CNBD-01] / [GDB-02]
  // đỏ chập chờn khoảng một lần trong bốn lượt chạy vì bộ bài ra [6,7,5] thay vì [5,6,7].
  const thuTu = new Map(ids.map((id, i) => [id, i] as const));
  needs.sort((a, b) => (thuTu.get(a.id) ?? 0) - (thuTu.get(b.id) ?? 0));
  const dong = await boSungDong(sdb, needs);
  return dong.sort((a, b) => (thuTu.get(a.id) ?? 0) - (thuTu.get(b.id) ?? 0));
}

/**
 * [20/10/2026] Dòng cần bù ĐANG CHỜ trong một cơ sở + khoá, ở các bài NGOÀI `loaiTruBai` — nguồn của ô "Dạy thêm bài khác" (chỉ hiện buổi VẮNG, không hiện cả giáo trình) và của
 * danh sách "thêm học viên vào case". Cùng định nghĩa "đang chờ bù" với tab Cần bù (`whereCanBu`: mốc 20/09, chưa huỷ, khoá cho phép bù, phạm vi Sale) nên một bài hiện ở đây
 * khi và chỉ khi có dòng thật ở tab Cần bù. `studentIds` khai ⇒ chỉ các bé đó; bỏ trống ⇒ mọi bé trong tầm nhìn. Trả `DongCanBu` (có `xep`) để nơi gọi biết dòng nào xếp được.
 */
export async function docDongCanBuTheoKhoa(
  sdb: Sdb,
  p: {
    centerId: string;
    courseId: string;
    chiCuaSale: string | null;
    studentIds?: readonly string[];
    loaiTruBai?: readonly string[];
    take?: number;
  },
): Promise<DongCanBu[]> {
  const needs = await sdb.makeupNeed.findMany({
    where: {
      ...whereCanBu({ centerId: p.centerId, courseId: p.courseId, chiCuaSale: p.chiCuaSale }),
      ...(p.studentIds ? { studentId: { in: [...p.studentIds] } } : {}),
      missedLessonId: { not: null, ...(p.loaiTruBai?.length ? { notIn: [...p.loaiTruBai] } : {}) },
    },
    orderBy: [{ missedLessonId: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    take: p.take ?? 300,
    select: CHON_NEED,
  });
  return boSungDong(sdb, needs);
}

/**
 * Cơ sở của MỘT dòng cần bù ở BẤT KỲ trạng thái nào — dành cho "Sửa case": dòng đã nằm trong case là SCHEDULED nên `docDongTheoId` (chỉ PENDING) không
 * thấy nó, và hộp Sửa case báo "Không xác định được cơ sở của học viên" ⇒ không tải được danh sách giáo viên ⇒ KHÔNG đổi được giáo viên bằng giao diện
 * (UAT 11/10/2026 — script nghiệm thu gọi thẳng `suaCase` nên không bắt được). Vẫn đi qua `sdb` (phạm vi cơ sở) và cổng Sale `chiCuaSale` như `docDongTheoId`.
 */
export async function docCoSoCuaDong(sdb: Sdb, id: string, chiCuaSale: string | null): Promise<string | null> {
  const n = await sdb.makeupNeed.findFirst({
    where: { id, ...(chiCuaSale ? { student: hocVienCuaSale(chiCuaSale) } : {}) },
    select: { centerId: true, class: { select: { centerId: true } } },
  });
  return n ? (n.centerId ?? n.class.centerId) : null;
}

const CHON_NEED = {
  id: true,
  studentId: true,
  classId: true,
  centerId: true,
  missedSessionId: true,
  missedLessonId: true,
  feeOrderItemId: true,
  freeApprovedAt: true,
  /** `PHUC_HOC` (Bảo lưu BR-22): buổi bù sinh khi phục học vào lớp đi trước — miễn phí, KHÔNG trừ hạn mức. */
  nguon: true,
  /** Học vượt (`ORDER_CONVERSION`) hay học bù — `loai-bu-vuot.ts`. */
  sourceType: true,
  student: { select: { name: true, leadChildId: true } },
  class: {
    select: {
      name: true,
      centerId: true,
      courseId: true,
      course: { select: { id: true, name: true, totalSessions: true, choPhepHocBu: true } },
    },
  },
} satisfies Prisma.MakeupNeedSelect;

type NeedTho = Prisma.MakeupNeedGetPayload<{ select: typeof CHON_NEED }>;

async function boSungDong(sdb: Sdb, needs: NeedTho[]): Promise<DongCanBu[]> {
  if (needs.length === 0) return [];

  const studentIds = [...new Set(needs.map((n) => n.studentId))];
  const classIds = [...new Set(needs.map((n) => n.classId))];
  const feeItemIds = needs.map((n) => n.feeOrderItemId).filter((x): x is string => !!x);

  const [buoiVang, daDung, dangGiu, donPh, phiItems, congThuc, soLuot, yeuCauMo] = await Promise.all([
    sdb.classSession.findMany({
      where: { id: { in: needs.map((n) => n.missedSessionId) } },
      select: {
        id: true,
        date: true,
        topic: true,
        lesson: { select: { order: true, title: true, moduleCode: true } },
      },
    }),
    // Lượt ĐÃ TIÊU (đường lùi cho bé CHƯA có tài khoản trong sổ): buổi bù đã học bằng lượt.
    sdb.makeupNeed.groupBy({
      by: ["studentId", "classId"],
      where: { studentId: { in: studentIds }, classId: { in: classIds }, usedQuota: true },
      _count: { _all: true },
    }),
    // Lượt ĐANG GIỮ (đường lùi): đã xếp vào case bằng lượt, chưa điểm danh.
    db.makeupCaseStudent.findMany({
      where: {
        status: "PLACED",
        dungLuot: true,
        makeupNeed: { studentId: { in: studentIds }, classId: { in: classIds } },
      },
      select: { makeupNeed: { select: { studentId: true, classId: true } } },
    }),
    sdb.parentRequest.findMany({
      where: { studentId: { in: studentIds }, type: "MAKEUP", status: { in: ["PENDING", "APPROVED"] } },
      select: { studentId: true, sessionId: true, preferredDate: true },
      orderBy: { createdAt: "desc" },
    }),
    feeItemIds.length
      ? db.orderItem.findMany({
          where: { id: { in: feeItemIds } },
          select: { id: true, order: { select: { id: true, totalAmount: true, status: true, deletedAt: true } } },
        })
      : Promise.resolve([]),
    // Công thức (cấp bao nhiêu) — MỘT hàm dùng chung với sổ lượt (T06). Lesson/enrollment/attendance đọc qua phạm vi của người xem,
    // dòng ĐƠN đọc trần (không phải dữ liệu bày ra, xem đầu tệp).
    tongLuotCongThuc(
      sdb as unknown as NguonCongThuc,
      db,
      uniqBy(
        needs.map((n) => ({
          studentId: n.studentId,
          classId: n.classId,
          leadChildId: n.student.leadChildId,
          course: {
            id: n.class.course.id,
            totalSessions: n.class.course.totalSessions,
            choPhepHocBu: n.class.course.choPhepHocBu,
          },
        })),
        (c) => khoaCap(c.studentId, c.classId),
      ),
    ),
    // SỔ LƯỢT (T06): bé đã có tài khoản thì sổ là sự thật — "còn" = granted − held − consumed, không tính lại từ đơn.
    docSoLuot(
      db,
      needs.map((n) => ({ studentId: n.studentId, courseId: n.class.course.id })),
    ),
    // Yêu cầu thêm vào case đang chờ duyệt (24/10/2026): đọc trần — đầu vào là các dòng đã qua phạm vi của người xem.
    docYeuCauMoCuaDong(needs.map((n) => n.id)),
  ]);

  const orderIdsPhi = phiItems.map((p) => p.order.id);
  const daThuPhi = orderIdsPhi.length
    ? await db.payment.groupBy({
        by: ["orderId"],
        where: { orderId: { in: orderIdsPhi }, ...KHOAN_DA_GHI_NHAN },
        _sum: { amount: true },
      })
    : [];

  const buoiTheoId = new Map(buoiVang.map((s) => [s.id, s]));
  const daDungTheoCap = new Map(daDung.map((r) => [`${r.studentId}|${r.classId}`, r._count._all]));
  for (const g of dangGiu) {
    const k = `${g.makeupNeed.studentId}|${g.makeupNeed.classId}`;
    daDungTheoCap.set(k, (daDungTheoCap.get(k) ?? 0) + 1);
  }
  const thuTheoDon = new Map(daThuPhi.map((r) => [r.orderId, r._sum.amount ?? 0]));
  const phiTheoItem = new Map(
    phiItems
      // Đơn phí đã huỷ/xoá ⇒ coi như chưa tạo phí (tạo lại được).
      .filter((p) => p.order.deletedAt === null && p.order.status !== "CANCELLED" && p.order.status !== "REFUNDED")
      .map((p) => [
        p.id,
        { orderId: p.order.id, daThuDu: (thuTheoDon.get(p.order.id) ?? 0) >= p.order.totalAmount },
      ]),
  );

  return needs.map((n) => {
    const cap = `${n.studentId}|${n.classId}`;
    const khoa = n.class.course;
    const tk = soLuot.get(`${n.studentId}|${khoa.id}`);
    // Có tài khoản ⇒ đọc sổ. Chưa có ⇒ xem trước theo công thức (màn đọc KHÔNG tạo tài khoản; tài khoản chỉ sinh khi xếp case).
    const tongLuot = tk ? tk.granted : (congThuc.get(cap) ?? 0);
    const dung = tk ? tk.held + tk.consumed : (daDungTheoCap.get(cap) ?? 0);
    const con = tk ? tk.con : conLuotBu(tongLuot, dung);
    const phi = trangThaiPhi({
      // Dòng QLCS tạo theo yêu cầu phụ huynh và CHỌN TÍNH PHÍ: luôn đòi phí, không tiêu lượt miễn phí của học phần (`batBuocPhi`). `luot.con` bên dưới vẫn là số lượt thật.
      conLuot: batBuocPhi(n) ? 0 : con,
      // Buổi bù PHUC_HOC (bảo lưu) coi như miễn phí ⇒ `MIEN_PHI` ⇒ không dùng lượt, không đòi phí (BR-22) — một vị từ chung `laDongMienPhi`.
      freeApproved: laDongMienPhi(n),
      phi: n.feeOrderItemId ? (phiTheoItem.get(n.feeOrderItemId) ?? null) : null,
    });

    const s = buoiTheoId.get(n.missedSessionId);
    const l = s?.lesson;
    const don =
      donPh.find((r) => r.studentId === n.studentId && r.sessionId === n.missedSessionId) ??
      donPh.find((r) => r.studentId === n.studentId && !r.sessionId);

    return {
      id: n.id,
      studentId: n.studentId,
      hocVien: n.student.name,
      lop: n.class.name,
      khoa: khoa.name,
      centerId: n.centerId ?? n.class.centerId,
      courseId: khoa.id,
      classId: n.classId,
      lessonId: n.missedLessonId,
      loai: loaiTuNguon(n.sourceType),
      ngayVang: s?.date ?? null,
      // Nhãn buổi qua hàm dùng chung của repo — đừng tự ghép chuỗi (CLAUDE.md, "Don'ts").
      buoiVang: s
        ? deriveSessionLabel({
            lessonOrder: l?.order ?? null,
            lessonTitle: l?.title ?? null,
            moduleCode: l?.moduleCode ?? null,
            topic: s.topic,
          }) || null
        : null,
      luot: { tong: tongLuot, daDung: dung, con },
      phi,
      xep: yeuCauMo.has(n.id) ? { ok: false, lyDo: LY_DO_DANG_CHO_DUYET_THEM } : duocXep(phi),
      yeuCauThemMo: yeuCauMo.has(n.id),
      donPhuHuynh: don
        ? { dungBuoi: don.sessionId === n.missedSessionId, ngayMongMuon: don.preferredDate }
        : null,
    };
  });
}

// ─── Tab "Đã huỷ" (29/09/2026) — buổi đã huỷ không bù, KHÔI PHỤC được khi phụ huynh đổi ý ──
export type DongDaHuy = {
  id: string;
  centerId: string | null;
  hocVien: string;
  lop: string;
  ngayVang: Date | null;
  buoiVang: string | null;
  lyDo: string | null;
  nguoiHuy: string | null;
  luc: Date | null;
};

export function whereDaHuy(loc: Omit<LocCanBu, "trang" | "soDong">): Prisma.MakeupNeedWhereInput {
  return {
    status: "CANCELLED",
    waivedAt: { not: null },
    createdAt: { gte: HOC_BU_TU_NGAY },
    ...(loc.courseId || loc.classId
      ? { class: { ...(loc.courseId ? { courseId: loc.courseId } : {}), ...(loc.classId ? { id: loc.classId } : {}) } }
      : {}),
    ...(loc.centerId ? { centerId: loc.centerId } : {}),
    ...(loc.chiCuaSale ? { student: hocVienCuaSale(loc.chiCuaSale) } : {}),
    ...(loc.tim ? { AND: [timHocVienBu(loc.tim)] } : {}),
  };
}

export async function docDanhSachDaHuy(
  sdb: Sdb,
  loc: LocCanBu,
): Promise<{ dong: DongDaHuy[]; tong: number; trang: number; soTrang: number }> {
  const where = whereDaHuy(loc);
  const tong = await sdb.makeupNeed.count({ where });
  const soTrang = Math.max(1, Math.ceil(tong / loc.soDong));
  const trang = Math.min(Math.max(1, Math.floor(loc.trang) || 1), soTrang);
  const rows = await sdb.makeupNeed.findMany({
    where,
    orderBy: [{ waivedAt: "desc" }, { id: "asc" }],
    skip: (trang - 1) * loc.soDong,
    take: loc.soDong,
    select: {
      id: true,
      centerId: true,
      missedSessionId: true,
      waivedAt: true,
      waivedById: true,
      waivedReason: true,
      student: { select: { name: true } },
      class: { select: { name: true } },
    },
  });
  const [buoi, nguoi] = await Promise.all([
    sdb.classSession.findMany({
      where: { id: { in: rows.map((r) => r.missedSessionId) } },
      select: { id: true, date: true, topic: true, lesson: { select: { order: true, title: true, moduleCode: true } } },
    }),
    db.user.findMany({
      where: { id: { in: rows.map((r) => r.waivedById).filter((x): x is string => !!x) } },
      select: { id: true, name: true },
    }),
  ]);
  const buoiTheoId = new Map(buoi.map((b) => [b.id, b]));
  const tenTheoId = new Map(nguoi.map((u) => [u.id, u.name]));
  return {
    tong,
    trang,
    soTrang,
    dong: rows.map((r) => {
      const s = buoiTheoId.get(r.missedSessionId);
      return {
        id: r.id,
        centerId: r.centerId,
        hocVien: r.student.name,
        lop: r.class.name,
        ngayVang: s?.date ?? null,
        buoiVang: s
          ? deriveSessionLabel({
              lessonOrder: s.lesson?.order ?? null,
              lessonTitle: s.lesson?.title ?? null,
              moduleCode: s.lesson?.moduleCode ?? null,
              topic: s.topic,
            }) || null
          : null,
        lyDo: r.waivedReason,
        nguoiHuy: r.waivedById ? (tenTheoId.get(r.waivedById) ?? null) : null,
        luc: r.waivedAt,
      };
    }),
  };
}
