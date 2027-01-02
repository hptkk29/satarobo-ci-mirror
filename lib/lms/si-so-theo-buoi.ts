// lib/lms/si-so-theo-buoi.ts — "buổi NÀY phải điểm danh những ai". THUẦN, không DB.
//
// Sự cố 30/12/2026: buổi 15 lớp sata3.15h45-CN.CS2-P302 đã chấm đủ 6/6, sáu ngày sau một em vào lớp đăng ký TỪ BUỔI 16
// ⇒ mọi màn lấy sĩ số HIỆN TẠI của lớp (7) làm mẫu số cho buổi cũ và báo "còn 1", trong khi bảng điểm danh không cho
// chấm em đó. Giáo viên không có cách nào làm hết việc. Đo prod: 48 buổi / 3 lớp.
//
// Sĩ số là thuộc tính của BUỔI, không phải của lớp. Cùng luật với `buildSessionAttendanceRows` (`chuaToiLuot === null`):
// em chưa tới buổi đăng ký, hoặc đang bảo lưu tại ngày buổi, KHÔNG nằm trong mẫu số. Chỉ BIÊN CHẾ — khách học bù không tính.
//
// ⚠️ Mọi trường nguồn BẮT BUỘC (luật 7): `xetBuoiDuocHoc` cho qua khi thiếu dữ liệu, nên quên `select` là lỗi quay lại im lặng.
import type { Prisma } from "@prisma/client";
import { CHON_HO_SO_BAO_LUU, laDangBaoLuuTheoQuyChe } from "@/lib/bao-luu/roster";
import { soBuoiTheoLoTrinh } from "@/lib/lms/session-order";
import { xetBuoiDuocHoc } from "@/lib/orders/buoi-duoc-hoc";

/** `select` của ghi danh — đi kèm `where: rosterWhere("dang-hoc")`. */
export const CHON_SI_SO_BUOI = {
  studentId: true,
  buoiBatDau: true,
  ...CHON_HO_SO_BAO_LUU,
} as const satisfies Prisma.EnrollmentSelect;

/** `select` của buổi học. */
export const CHON_BUOI_TINH_SI_SO = {
  id: true,
  classId: true,
  date: true,
  plan: { select: { order: true } },
  lesson: { select: { order: true } },
} as const satisfies Prisma.ClassSessionSelect;

export type GhiDanhTinhSiSo = {
  studentId: string;
  buoiBatDau: number | null;
  reserves: readonly { startedAt: Date; endedAt: Date | null; isActive: boolean }[];
};

export type BuoiTinhSiSo = {
  date: Date;
  plan: { order: number } | null;
  lesson: { order: number } | null;
};

/** Học viên của lớp phải điểm danh ở buổi này. */
export function siSoCuaBuoi(ghiDanh: readonly GhiDanhTinhSiSo[], buoi: BuoiTinhSiSo): Set<string> {
  const soBuoiLoTrinh = soBuoiTheoLoTrinh({
    planOrder: buoi.plan?.order ?? null,
    lessonOrder: buoi.lesson?.order ?? null,
  });
  return new Set(
    ghiDanh
      .filter(
        (e) =>
          !laDangBaoLuuTheoQuyChe(e, buoi.date) &&
          xetBuoiDuocHoc({ buoiBatDau: e.buoiBatDau, soBuoiLoTrinh }).duocHoc,
      )
      .map((e) => e.studentId),
  );
}

/** buổi → sĩ số, cho danh sách buổi của nhiều lớp. */
export function siSoTheoBuoi(
  buoi: readonly (BuoiTinhSiSo & { id: string; classId: string })[],
  lop: readonly { id: string; enrollments: readonly GhiDanhTinhSiSo[] }[],
): Map<string, Set<string>> {
  const theoLop = new Map(lop.map((c) => [c.id, c.enrollments]));
  return new Map(buoi.map((b) => [b.id, siSoCuaBuoi(theoLop.get(b.classId) ?? [], b)]));
}
