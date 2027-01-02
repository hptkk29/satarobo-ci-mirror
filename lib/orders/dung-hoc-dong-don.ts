// lib/orders/dung-hoc-dong-don.ts — DÒNG NÀO ĐƯỢC HIỆN NÚT «DỪNG HỌC» Ở KHỐI «SẢN PHẨM» (đơn MỘT bé). THUẦN, không DB.
//
// ─────────────────────────────────────────────────────────────────────────────
// VÌ SAO TỆP NÀY TỒN TẠI [02/01/2027]
//
// Mọi lối vào «Dừng học» (và đổi khoá, miễn nợ, chuyển tiền, gắn khoản) nằm trong khối «Công nợ theo từng bé»
// (`cong-no-theo-con.tsx`), mà khối ấy CỐ Ý ẩn khi đơn chỉ có MỘT bé (`so.con.length < 2`, chủ dự án 25/09/2026).
// Hệ quả đo trên đơn thật ORD-260930-000004: cọc 1.000.000đ, một dòng, chưa ghi danh ⇒ lõi dừng học + hoàn tiền
// chạy đúng (ca DB `[DHC-08]`, `[DHC-17]`) nhưng KHÔNG có nút nào dẫn tới — nên không hoàn cọc được qua hệ thống.
//
// Tệp này chỉ trả lời MỘT câu: «đơn này có đúng một bé, và dòng của bé có được mời bấm Dừng học không?».
// Nút thật là `NutDungHoc` có sẵn (tự quản) — KHÔNG dựng đường chi/hoàn thứ hai; hoàn vẫn đi
// `dungHocConAction` → `RefundRequest` → `/hoan-tien`.
//
// ⚠️ CHỈ đơn MỘT bé. Đơn từ hai bé đã có menu «⋯» của khối «Công nợ theo từng bé»; hiện thêm ở đây là hai lối
// vào cho một việc, và lưới `lib/finance/quyen-doi-soat.test.ts` ghim ĐÚNG MỘT lối trong khối đó.
//
// ⚠️ Mọi điều kiện dưới đây là điều kiện mà MÁY CHỦ cũng hỏi (luật 12 — nút không hứa suông):
//   · `duocSua`      ← `canManage` (`congDungHoc`: `orders:manage`);
//   · `batThuTheoCon` + có `so`/`hapThu` ← cùng cổng dựng khối «Công nợ theo từng bé» và `laThuTienLinhHoatBat`;
//   · `!donPhamVi`   ← `LY_DO_DON_PHAM_VI_KHONG_DUNG_HOC` (công thức hoàn đơn theo phạm vi học chờ chủ dự án);
//   · `!daDung`      ← dòng đã dừng thì lần hai bị chặn (`[DHC-14]`).
//   · dòng KHOÁ HỌC  ← «dừng học» chỉ có nghĩa với `COURSE_ENROLLMENT`; máy chủ không chặn loại dòng nhưng nút đỏ «Dừng học» trên một
//                      dòng sản phẩm/phí học bù là lời nói dối về nghĩa (luật 12). Đo prod 02/01/2027: 220/220 dòng đều là khoá học.
//   · đơn CÒN HIỆU LỰC ← đơn `CANCELLED`/`REFUNDED` đã bị loại; tiền của nó là việc hoàn riêng của kế toán, không phải «dừng học».
import type { NoCuaCon } from "@/lib/finance/no-theo-con";
import { moTaDong, tenConTrenDong } from "@/lib/orders/ten-con-tren-dong";

/** Đơn đã bị loại — không mời «Dừng học». */
const TRANG_THAI_DON_DA_LOAI: ReadonlySet<string> = new Set(["CANCELLED", "REFUNDED"]);

export type DongDungHocDonMotCon = { orderItemId: string; tenCon: string };

export function dongDungHocDonMotCon(input: {
  /** `canManage` của trang — BẮT BUỘC, không mặc định (luật 11). */
  duocSua: boolean;
  /** Đơn theo PHẠM VI HỌC (`laDonPhamVi`) — máy chủ từ chối dừng học. */
  donPhamVi: boolean;
  /** `noTheoCon` khi cờ thu theo con bật và chính sách hấp thụ đã đọc được; ngược lại `null`. */
  so: { readonly con: readonly NoCuaCon[] } | null;
  /** Dòng của đơn (`order.items`) — chỉ cần `id` + `type`. */
  dong: readonly { readonly id: string; readonly type: string }[];
  /** `Order.status`. */
  trangThaiDon: string;
  /** `docTrangThaiDungHoc` — khoá theo `orderItemId`. */
  dungHoc: Readonly<Record<string, { readonly daDung: boolean }>> | undefined;
  tenConLead: ReadonlyMap<string, string>;
}): DongDungHocDonMotCon | null {
  if (!input.duocSua || input.donPhamVi || !input.so) return null;
  if (TRANG_THAI_DON_DA_LOAI.has(input.trangThaiDon)) return null;
  if (input.so.con.length !== 1) return null;
  const c = input.so.con[0]!;
  if (input.dong.find((d) => d.id === c.orderItemId)?.type !== "COURSE_ENROLLMENT") return null;
  if (input.dungHoc?.[c.orderItemId]?.daDung) return null;
  return {
    orderItemId: c.orderItemId,
    tenCon: moTaDong(tenConTrenDong({ tenHocVien: c.tenHocVien, leadChildId: c.leadChildId }, input.tenConLead), c.ten),
  };
}
