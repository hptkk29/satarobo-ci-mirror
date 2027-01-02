/**
 * Phần DÙNG CHUNG của form «Đặt buổi học thử 1-1» (V2 `components/public/lien-he-form.tsx` và V3): schema zod, danh sách cơ sở, giá trị rỗng.
 * Tách NGUYÊN VĂN từ form V2 (PS-v3 B1/LIÊN-HỆ) — hành vi V2 không đổi (lưới `[PUB3-LP-V2]` + `[PUB-LH-*]`). Hợp đồng gửi: `lib/lead/payload-lien-he.ts`.
 */
import { z } from 'zod'
import { phoneVn } from '@/lib/validators/phone'
import { operationalLocations } from '@/lib/locations'
import { VN_PROVINCE_DEFAULT } from '@/lib/vn-provinces'

// Cơ sở lấy ĐỘNG từ `lib/locations` — mở CS3 chỉ cần thêm data, không sửa form.
// Value TRÙNG nhãn: Lead không có cột cơ sở nên nhãn đi thẳng vào `note` dạng chữ.
export const centerLabel = (name: string, address: string) =>
  `${name.split(' - ')[0] ?? name} - ${address}`

/**
 * Nhãn hiển thị → MÃ cơ sở (`Center.code`, vd "CS1"), 03/09/2026. Nhãn là thứ duy nhất ô chọn
 * giữ; bản đồ này quy nó về mã thật để server gán `Lead.centerId`. Thiếu nó thì lead web rơi vào
 * nhánh "tự chọn cơ sở đều tay" của bộ chia — không về đúng cơ sở khách chọn.
 */
export const CENTER_CODE_BY_LABEL = new Map(
  operationalLocations().map((loc) => [centerLabel(loc.name, loc.address), loc.code]),
)

export const CENTER_OPTIONS = operationalLocations().map((loc) => centerLabel(loc.name, loc.address))

export const DEFAULT_CENTER = (() => {
  const hq = operationalLocations().find((l) => l.isHQ)
  return hq ? centerLabel(hq.name, hq.address) : (CENTER_OPTIONS[0] ?? '')
})()

// Email: siết cho KHỚP `z.string().email()` của server (`lib/validators/lead.ts`). Regex lỏng cho
// "a@b..c" qua client rồi bị server trả 400 — mất cả lead chỉ vì một ô KHÔNG bắt buộc.
const EMAIL_RE = /^[^\s@.][^\s@]*@[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}$/

// Ô không bắt buộc: bỏ trống thì bỏ qua, có nhập mới soi. Dùng `.refine` chứ KHÔNG
// `.optional().or(z.literal(''))` — union làm zod nuốt message riêng ("Invalid input").
const optionalText = (message: string) =>
  z
    .string()
    .optional()
    .refine((v) => {
      const s = (v ?? '').trim()
      return s === '' || (s.length >= 2 && s.length <= 100)
    }, { message })

export const contactSchema = z.object({
  // Trần 93 ký tự: khi bỏ trống "Họ tên phụ huynh", `parentName` = "PH của <tên con>" (+7 ký tự)
  // và server chặn `parentName` max 100.
  hoTenCon: z.string().trim().min(2, 'Vui lòng nhập họ và tên con.').max(93, 'Họ tên con quá dài.'),
  // phoneVn CHUẨN HOÁ (không phải regex) — "0905 123 456" phải qua được.
  sdt: phoneVn,
  coSo: z.string().min(1, 'Vui lòng chọn cơ sở.'),
  // 5 ô dưới đây nằm trong panel mở rộng — tất cả không bắt buộc.
  hoTenPh: optionalText('Họ tên không hợp lệ.'),
  email: z
    .string()
    .optional()
    .refine((v) => {
      const s = (v ?? '').trim()
      return s === '' || EMAIL_RE.test(s)
    }, { message: 'Email không hợp lệ.' }),
  truong: optionalText('Tên trường không hợp lệ.'),
  lop: optionalText('Lớp không hợp lệ.'),
  tinh: z.string().min(1, 'Vui lòng chọn tỉnh/thành phố.').optional(),
  website: z.string().max(0).optional().or(z.literal('')),
  // Hồ sơ BCT mục 3 — ô tích đồng ý Chính sách bảo mật. `z.literal(true)` chứ KHÔNG `z.boolean()`:
  // literal làm chính zodResolver chặn submit và tự hiện lỗi dưới ô (một cổng, một chỗ).
  dongYCsbm: z.literal(true, { message: 'Vui lòng đọc và đồng ý với Chính sách bảo mật.' }),
})

export type ContactFormValues = z.infer<typeof contactSchema>

/** Ô nằm trong panel "Thêm thông tin" — dùng để tự mở panel khi submit lỗi. */
export const PANEL_FIELDS = ['hoTenPh', 'email', 'truong', 'lop', 'tinh'] as const

/** Thứ tự hiển thị trên UI — quyết định "lỗi đầu tiên" để cuộn tới. */
export const FIELD_ORDER = ['hoTenCon', 'sdt', 'coSo', 'hoTenPh', 'email', 'truong', 'lop', 'tinh'] as const

/** Mã ô → hậu tố id trên DOM (`<formId>-<hậu tố>`), giữ theo artifact: f-con · f-sdt · f-cs … */
export const HAU_TO_ID = {
  hoTenCon: 'con',
  sdt: 'sdt',
  coSo: 'cs',
  hoTenPh: 'ph',
  email: 'email',
  truong: 'truong',
  lop: 'lop',
  tinh: 'tinh',
  dongYCsbm: 'ok',
} as const

export const EMPTY_VALUES: ContactFormValues = {
  hoTenCon: '',
  sdt: '',
  coSo: DEFAULT_CENTER,
  hoTenPh: '',
  email: '',
  truong: '',
  lop: '',
  tinh: VN_PROVINCE_DEFAULT,
  website: '',
  // Mặc định CHƯA tích — hướng dẫn BCT vẽ ô vuông rỗng; lượt gửi sau là một lượt đồng ý mới.
  dongYCsbm: false as unknown as true,
}

