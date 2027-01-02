/**
 * Phần DÙNG CHUNG của form hợp tác NGƯỜI LỚN (`/nhuong-quyen`, PS-v3 B1): schema zod + giá trị rỗng. Client-safe (không server-only, không DB).
 * Hợp đồng gửi: `lib/lead/payload-lien-he.ts` (biến thể `nhuong-quyen`) → `POST /api/leads` (`leadCreateSchema`, KHÔNG đổi).
 */
import { z } from 'zod'
import { phoneVn } from '@/lib/validators/phone'
import { cuaSoNgayHen, laNgayHopLe } from '@/lib/dau-tu/thuan'

export const hopTacSchema = z.object({
  hoTen: z.string().trim().min(2, 'Vui lòng nhập họ và tên.').max(100, 'Họ tên quá dài.'),
  // phoneVn CHUẨN HOÁ (không phải regex) — "0905 123 456" phải qua được.
  sdt: phoneVn,
  // Tỉnh/thành quan tâm: không bắt buộc (Figma không có dấu *).
  tinh: z.string().max(80).optional(),
  // Lịch hẹn (chỉ biến thể nhượng quyền) — không bắt buộc, để không chặn người chỉ muốn nhận hồ sơ.
  ngayGap: z
    .string()
    .optional()
    .refine((v) => {
      if (!v) return true
      const { tu, den } = cuaSoNgayHen()
      return laNgayHopLe(v) && v >= tu && v <= den
    }, 'Vui lòng chọn ngày từ ngày mai đến 60 ngày tới, hoặc để trống.'),
  khungGio: z.string().optional(),
  // Honeypot — người thật để trống, bot sẽ điền ⇒ schema từ chối ⇒ KHÔNG gửi.
  website: z.string().max(0).optional().or(z.literal('')),
  // Hồ sơ BCT mục 3: `z.literal(true)` chặn submit và hiện lỗi dưới ô (cùng cổng với form học thử).
  dongYCsbm: z.literal(true, { message: 'Vui lòng đọc và đồng ý với Chính sách bảo mật.' }),
})

export type HopTacFormValues = z.infer<typeof hopTacSchema>

/** Thứ tự hiển thị — quyết định «lỗi đầu tiên» để cuộn tới. */
export const HOP_TAC_THU_TU = ['hoTen', 'sdt', 'tinh', 'ngayGap', 'dongYCsbm'] as const

export const HOP_TAC_HAU_TO_ID = { hoTen: 'ten', sdt: 'sdt', tinh: 'tinh', ngayGap: 'ngay', dongYCsbm: 'ok' } as const

export const HOP_TAC_RONG: HopTacFormValues = {
  hoTen: '',
  sdt: '',
  tinh: '',
  website: '',
  // Mặc định CHƯA tích — hướng dẫn BCT vẽ ô vuông rỗng.
  dongYCsbm: false as unknown as true,
}
