/**
 * «Ngữ cảnh» của một lượt để lại thông tin — thứ DUY NHẤT từ trình duyệt đi vào ghi chú lead. THUẦN.
 * 🔴 CRM tuyển sinh KHÔNG được biết phụ huynh xem công cụ sức khỏe nào (BMI, chiều cao, giấc ngủ…) hay kết quả gì. Máy chủ chỉ giữ
 * mã CHUNG theo bộ, trong danh sách cho phép; mã lạ bị BỎ (không tin trình duyệt — gọi thẳng API cũng không lọt).
 */
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

/** `xem-ket-qua` / `tai-pdf` / `ebook:<số>` / `cong-phu-huynh` là mã sẵn có của hộp bản cũ và cổng phụ huynh. */
const CHO_PHEP: Readonly<Record<NguonQua, readonly RegExp[]>> = {
  disc: [/^ket-qua$/, /^trang-qua$/],
  "suc-khoe": [/^ket-qua$/, /^trang-qua$/, /^xem-ket-qua$/, /^tai-pdf$/],
  "tu-sach": [/^sau-tro-choi$/, /^trang-qua$/, /^ebook:\d{1,3}$/, /^cong-phu-huynh$/],
};

export function nguCanhChoCrm(nguon: NguonQua, nguCanh: string | null): string | null {
  if (!nguCanh) return null;
  // Bản giao diện cũ trong tab đang mở còn gửi đuôi tên công cụ (`ket-qua-bmi`): thu về mã chung.
  const gon = nguCanh.startsWith("ket-qua-") ? "ket-qua" : nguCanh;
  return CHO_PHEP[nguon].some((m) => m.test(gon)) ? gon : null;
}
