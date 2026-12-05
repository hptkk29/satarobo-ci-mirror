import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { lienKet } from "../../chung/truong";
import { hocThuProps } from "../hoc-thu/dinh-nghia";
import { DauKhoa, HocPhi, HoiDapKhoa, KetQua, KhoaKhac, KyNang, LoTrinh, ThongSo, ThuVien } from "./index";
import { KhoaCuoi, KhoaRieng } from "./rieng";

/** Mọi khối chi tiết khoá đọc MỘT binding `khoa-hoc.trang` (trang cấp loader theo slug / nhóm); props chỉ mang chữ thương hiệu tĩnh. */
const BINDING = ["khoa-hoc.trang"] as const;
const rong = z.strictObject({});
const tieuDe = z.strictObject({ tieuDe: z.string().min(1).max(100) });
const hai = z.strictObject({ nutChinh: lienKet, nutPhu: lienKet });

const chung = { version: 1, kind: "SECTION", bindings: BINDING, locked: false, yeuCau: null } as const;

export const khoiKhoaHocDauKhoa = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.dau-khoa", props: hai, Component: DauKhoa });
export const khoiKhoaHocThongSo = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.thong-so", props: rong, Component: ThongSo });
export const khoiKhoaHocKetQua = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.ket-qua", props: tieuDe, Component: KetQua });
export const khoiKhoaHocKyNang = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.ky-nang", props: rong, Component: KyNang });
export const khoiKhoaHocThuVien = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.thu-vien", props: tieuDe, Component: ThuVien });
export const khoiKhoaHocLoTrinh = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.lo-trinh", props: rong, Component: LoTrinh });
export const khoiKhoaHocHocPhi = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.hoc-phi", props: hai, Component: HocPhi });
export const khoiKhoaHocHoiDap = dinhNghiaKhoi({
  ...chung,
  key: "pub.khoa-hoc.hoi-dap",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100), moTa: z.string().max(300).optional() }),
  Component: HoiDapKhoa,
});
export const khoiKhoaHocKhac = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.khac", props: tieuDe, Component: KhoaKhac });
/** Khối riêng từng khoá (Figma SRD·02): `vi` chọn chỗ vẽ — trước «Con nhận được gì» hay sau khối kỹ năng. Nội dung theo slug từ binding. */
export const khoiKhoaHocRieng = dinhNghiaKhoi({
  ...chung,
  key: "pub.khoa-hoc.rieng",
  props: z.strictObject({ vi: z.enum(["truoc", "sau"]) }),
  Component: KhoaRieng,
});
/** CTA cuối trang chi tiết khoá: biến thể theo khoá (DTO `cuoiTrang`), mặc định là khối học thử (props). */
export const khoiKhoaHocCuoi = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.cuoi", props: hocThuProps, Component: KhoaCuoi });
