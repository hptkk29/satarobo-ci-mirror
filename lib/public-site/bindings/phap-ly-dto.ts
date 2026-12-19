import "server-only";

/** PS-v3 — DTO của binding PHÁP LÝ (zod strictObject): binding trả đúng hình này, khối kiểm lại bằng chính schema này. Không có IO ở đây. */
import { z } from "zod";

const lienKet = z.strictObject({ nhan: z.string().max(200), href: z.string().max(200) });

/** Khung chung của khu Chính sách: thanh bên 13 trang + trang trước/sau + đường dẫn. */
export const khungDto = z.strictObject({
  tenTrang: z.string().max(200),
  thanhBen: z.array(z.strictObject({ nhan: z.string().max(200), href: z.string().max(200), dangChon: z.boolean() })).max(20),
  truoc: lienKet.nullable(),
  sau: lienKet.nullable(),
  /** Số điện thoại hiển thị trong khối hỗ trợ «Còn thắc mắc về chính sách?» cuối văn bản (đọc từ `lib/locations`). */
  dienThoai: z.string().max(40),
});

export const vanBanPhapLyDto = z.strictObject({
  khung: khungDto,
  moTa: z.string().max(600),
  ngayCapNhat: z.string().max(40).nullable(),
  /** `false` khi không đọc được tệp văn bản (khối hiện «đang cập nhật», không bịa chữ). */
  coNoiDung: z.boolean(),
  mucLuc: z.array(z.strictObject({ neo: z.string().max(80), nhan: z.string().max(300) })).max(60),
  danNhap: z.string().max(200_000),
  muc: z
    .array(z.strictObject({ so: z.number().int().nullable(), neo: z.string().max(80), tieu: z.string().max(300), markdown: z.string().max(200_000) }))
    .max(60),
});
export type VanBanPhapLyDto = z.infer<typeof vanBanPhapLyDto>;

export const mucLucPhapLyDto = z.strictObject({
  khung: khungDto,
  moTa: z.string().max(600),
  ngayCapNhat: z.string().max(40).nullable(),
  phapNhan: z.strictObject({
    ten: z.string().max(200),
    maSoDoanhNghiep: z.string().max(40),
    coQuanCap: z.string().max(200),
    ngayCap: z.string().max(40),
    diaChi: z.string().max(300),
    dienThoai: z.string().max(40),
    dienThoaiTho: z.string().max(40),
    email: z.string().max(120),
  }),
  trang: z.array(z.strictObject({ nhan: z.string().max(200), moTa: z.string().max(400), href: z.string().max(200) })).max(20),
});
export type MucLucPhapLyDto = z.infer<typeof mucLucPhapLyDto>;

export type KhungPhapLy = z.infer<typeof khungDto>;
