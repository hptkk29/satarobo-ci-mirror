"use server";

import { defineAction } from "@/lib/actions/define";
import { gacCoNoiBo } from "@/lib/elearning/cong-co";
import {
  cauHinhTaoPhieuNhuCau,
  cauHinhDuyetPhieuNhuCau,
} from "@/lib/elearning/training-need";
import { cauHinhTaoChuongTrinh } from "@/lib/elearning/program-create";
import {
  cauHinhTaoKhoa,
  cauHinhTaoChuong,
  cauHinhTaoBai,
  cauHinhSapThuTu,
  cauHinhDatBatBuoc,
  cauHinhDatTuanTu,
  cauHinhVongDoiKhoa,
  cauHinhNhanBanKhoa,
} from "@/lib/elearning/course-authoring";
import {
  cauHinhCongNhanTuongDuong,
  cauHinhDiemDanhBuoi,
} from "@/lib/elearning/equivalence";

/**
 * EL-08 — phiếu nhu cầu + chương trình đào tạo.
 *
 * ⚠️ Tệp mỏng có chủ đích: cấu hình action nằm ở `lib/elearning/*` (quy ước 10)
 * để test chạy đúng cái máy chủ chạy, không phải một bản chép sang test.
 */
export const taoPhieuNhuCauAction = defineAction(gacCoNoiBo(cauHinhTaoPhieuNhuCau));

export const duyetPhieuNhuCauAction = defineAction(gacCoNoiBo(cauHinhDuyetPhieuNhuCau));

export const taoChuongTrinhAction = defineAction(gacCoNoiBo(cauHinhTaoChuongTrinh));

export const taoKhoaAction = defineAction(gacCoNoiBo(cauHinhTaoKhoa));

export const taoChuongAction = defineAction(gacCoNoiBo(cauHinhTaoChuong));

export const taoBaiAction = defineAction(gacCoNoiBo(cauHinhTaoBai));

export const sapThuTuAction = defineAction(gacCoNoiBo(cauHinhSapThuTu));

export const datBatBuocAction = defineAction(gacCoNoiBo(cauHinhDatBatBuoc));

export const datTuanTuAction = defineAction(gacCoNoiBo(cauHinhDatTuanTu));

export const vongDoiKhoaAction = defineAction(gacCoNoiBo(cauHinhVongDoiKhoa));

export const nhanBanKhoaAction = defineAction(gacCoNoiBo(cauHinhNhanBanKhoa));

export const congNhanTuongDuongAction = defineAction(gacCoNoiBo(cauHinhCongNhanTuongDuong));

export const diemDanhBuoiAction = defineAction(gacCoNoiBo(cauHinhDiemDanhBuoi));
