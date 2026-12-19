/**
 * Bán khoá E-learning ONLINE trên site công khai (Workstream A — Owner chốt 13/12/2026) — phần THUẦN: lập dòng đơn + kiểm thông tin người mua.
 *
 * Ranh giới (ADR 0005, lưới `[ONL-NET-01]`): `lib/elearning-online` KHÔNG chạm đơn hàng / tiền; việc đó ở đây. Quyền học chỉ cấp qua
 * `capQuyenHoc("MUA")` sau khi đơn THU ĐỦ (`hoan-tat.ts`).
 *
 * Luật giá: giá LẤY TỪ MÁY CHỦ theo slug (`OnlCourse.salePrice`), client chỉ gửi danh sách slug. Khoá phải đang bán LÚC ĐẶT ĐƠN
 * (`banDuocLucNay` — cùng luật với danh mục công khai) và đã phát hành. Khoá giá 0đ không đi qua thanh toán.
 */
import { z } from "zod";
import { banDuocLucNay } from "@/lib/elearning-online/danh-muc-cong-khai";
import { canonicalPhone } from "@/lib/phone";

/** Mỗi đơn tối đa 10 khoá — giỏ thật hiếm khi quá 3; trần để một yêu cầu không đọc cả danh mục. */
export const TOI_DA_KHOA_MOI_DON = 10;

export type KhoaDeBan = {
  id: string;
  slug: string;
  name: string;
  salePrice: number;
  saleStatus: string;
  saleOpensAt: Date | null;
  publishedVersionId: string | null;
  deletedAt: Date | null;
};

export type DongDonOnline = { onlCourseId: string; slug: string; ten: string; donGia: number };

export type KetQuaLapDon =
  | { ok: true; dong: DongDonOnline[]; tong: number }
  | { ok: false; ma: "GIO_RONG" | "QUA_NHIEU_KHOA" | "KHOA_KHONG_BAN" | "KHOA_MIEN_PHI"; thongBao: string };

/** Lập dòng đơn từ danh sách slug client gửi + khoá đọc từ DB. Trùng slug ⇒ gộp (mỗi khoá một dòng, số lượng luôn 1). */
export function lapDongDon(slugs: readonly string[], khoa: readonly KhoaDeBan[], now: Date): KetQuaLapDon {
  const ds = [...new Set(slugs.map((s) => s.trim().toLowerCase()).filter(Boolean))];
  if (ds.length === 0) return { ok: false, ma: "GIO_RONG", thongBao: "Giỏ hàng đang trống" };
  if (ds.length > TOI_DA_KHOA_MOI_DON) return { ok: false, ma: "QUA_NHIEU_KHOA", thongBao: `Mỗi đơn tối đa ${TOI_DA_KHOA_MOI_DON} khoá` };
  const theoSlug = new Map(khoa.map((k) => [k.slug.toLowerCase(), k]));
  const dong: DongDonOnline[] = [];
  for (const slug of ds) {
    const k = theoSlug.get(slug);
    if (!k || k.deletedAt !== null || k.publishedVersionId === null || !banDuocLucNay(k.saleStatus, k.saleOpensAt, now)) {
      return { ok: false, ma: "KHOA_KHONG_BAN", thongBao: `Khoá «${k?.name ?? slug}» hiện không mở bán — bỏ khỏi giỏ rồi thử lại` };
    }
    if (!Number.isInteger(k.salePrice) || k.salePrice <= 0) {
      return { ok: false, ma: "KHOA_MIEN_PHI", thongBao: `Khoá «${k.name}» không thu phí — liên hệ Sata Robo để được mở học` };
    }
    dong.push({ onlCourseId: k.id, slug: k.slug, ten: k.name, donGia: k.salePrice });
  }
  return { ok: true, dong, tong: dong.reduce((s, d) => s + d.donGia, 0) };
}

const ten = (nhan: string) =>
  z
    .string()
    .trim()
    .min(2, `${nhan} tối thiểu 2 ký tự`)
    .max(80, `${nhan} tối đa 80 ký tự`)
    .refine((v) => !/[<>{}\\]/.test(v),`${nhan} có ký tự không hợp lệ`);

/** Thông tin người mua gửi từ form `/thanh-toan`. `website` là bẫy bot (ô ẩn) — phải trống. */
export const datDonSchema = z
  .object({
    khoa: z.array(z.string().trim().min(1).max(120)).min(1, "Giỏ hàng đang trống").max(TOI_DA_KHOA_MOI_DON),
    tenPhuHuynh: ten("Họ tên phụ huynh"),
    sdt: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const c = canonicalPhone(v);
        if (!c) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Số điện thoại di động không hợp lệ" });
          return z.NEVER;
        }
        return `0${c.slice(2)}`;
      }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(120)
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || z.string().email().safeParse(v).success, "Email không hợp lệ"),
    // Địa chỉ người mua — BẮT BUỘC vì mọi đơn online được xuất hoá đơn điện tử (chủ dự án 13/12/2026) và tờ hoá đơn không dựng được khi
    // thiếu địa chỉ (`thieuChoHoaDon`, lib/finance/hoa-don/nguoi-mua.ts). Ghi vào `Order.customerAddress` — KHÔNG đoán tỉnh của cơ sở cho khách mua từ xa.
    diaChi: z
      .string()
      .trim()
      .min(5, "Địa chỉ tối thiểu 5 ký tự")
      .max(200, "Địa chỉ tối đa 200 ký tự")
      .refine((v) => !/[<>{}\\]/.test(v), "Địa chỉ có ký tự không hợp lệ"),
    tenCon: ten("Họ tên học viên"),
    lopCon: z.coerce.number().int().min(1, "Lớp từ 1 đến 12").max(12, "Lớp từ 1 đến 12").nullable().optional().transform((v) => v ?? null),
    dongY: z.literal(true, { message: "Cần đồng ý điều khoản mua khoá học" }),
    website: z.string().max(0).optional(),
  })
  .strict();

export type DatDonVao = z.infer<typeof datDonSchema>;

/** Chuẩn hoá tên để so «cùng một bé»: bỏ dấu cách thừa + không phân biệt hoa thường (giữ dấu tiếng Việt — «Lan» ≠ «Lân»). */
export function chuanTen(v: string): string {
  return v.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi-VN");
}
