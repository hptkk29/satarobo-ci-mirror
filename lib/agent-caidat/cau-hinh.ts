// lib/agent-caidat/cau-hinh.ts — hình dạng cấu hình «Cài đặt Agent». THUẦN: không DB, không env.
// Mật khẩu hộp thư chỉ tồn tại ở dạng mã hoá (`matKhauMaHoa`, lib/security/hop-bi-mat.ts).
// Số điện thoại người nhận do người quản trị nhập trên màn hình — không khai trong mã.

import { z } from "zod";

export const PROVIDER_AGENT = "AGENT_CEO";
export const MIEN_MAIL = "satarobo.vn";
/** Cố định: đổi được máy chủ là hứng được mật khẩu đã lưu. */
export const MAY_CHU_MAIL = `mail.${MIEN_MAIL}`;

export const LOAI_HOP = ["chung", "nhaDauTu"] as const;
export type LoaiHop = (typeof LOAI_HOP)[number];
export const NHAN_HOP: Record<LoaiHop, string> = {
  chung: "Hộp thư gửi chung",
  nhaDauTu: "Hộp thư gửi nhà đầu tư",
};

/** Địa chỉ gửi: rỗng (chưa khai) hoặc thuộc miền công ty. */
const diaChiGui = z
  .string()
  .trim()
  .toLowerCase()
  .refine((s) => s === "" || (z.email().safeParse(s).success && s.endsWith(`@${MIEN_MAIL}`)), {
    message: `Địa chỉ gửi phải thuộc @${MIEN_MAIL}`,
  });

const motDong = z
  .string()
  .trim()
  .max(120)
  .refine((s) => !/[\r\n<>"]/.test(s), { message: "Không dùng xuống dòng, dấu < > hoặc dấu nháy kép" });

export const hopThuSchema = z.object({
  diaChi: diaChiGui,
  tenHienThi: motDong,
  bat: z.boolean(),
  matKhauMaHoa: z.string().optional(),
});
export type HopThu = z.infer<typeof hopThuSchema>;

export const zaloSchema = z.object({
  bat: z.boolean(),
  orgCode: z.string().trim().regex(/^[a-z0-9-]{0,32}$/, "Mã tổ chức ZaloCRM chỉ gồm a-z, 0-9, gạch ngang"),
  nickId: z.string().trim().max(80),
  soNguoiNhan: z.string().trim().max(20),
  tenNguoiNhan: motDong,
  threadId: z.string().trim().max(80),
});
export type CauHinhZalo = z.infer<typeof zaloSchema>;

export const cauHinhSchema = z.object({
  hop: z.object({ chung: hopThuSchema, nhaDauTu: hopThuSchema }),
  zalo: zaloSchema,
});
export type CauHinhAgent = z.infer<typeof cauHinhSchema>;

export const CAU_HINH_MAC_DINH: CauHinhAgent = {
  hop: {
    chung: { diaChi: "", tenHienThi: "Sata Robo", bat: false },
    nhaDauTu: { diaChi: `ir@${MIEN_MAIL}`, tenHienThi: "Sata Robo – Quan hệ Nhà đầu tư", bat: false },
  },
  zalo: { bat: false, orgCode: "", nickId: "", soNguoiNhan: "", tenNguoiNhan: "CEO", threadId: "" },
};

/** Đọc JSON trong DB: thiếu/hỏng ⇒ mặc định (mọi công tắc TẮT). */
export function docCauHinhTho(tho: unknown): CauHinhAgent {
  const kq = cauHinhSchema.safeParse(tho);
  return kq.success ? kq.data : structuredClone(CAU_HINH_MAC_DINH);
}

/** Bản không có chuỗi mã hoá — dùng cho giao diện và nhật ký kiểm toán. */
export function cheBiMat(c: CauHinhAgent) {
  const che = ({ matKhauMaHoa, ...h }: HopThu) => ({ ...h, daCoMatKhau: Boolean(matKhauMaHoa) });
  return { hop: { chung: che(c.hop.chung), nhaDauTu: che(c.hop.nhaDauTu) }, zalo: c.zalo };
}
