/** Khối Đơn khoá online: nhận DTO đã dựng ở server rồi đưa cho thành phần client (đếm ngược + tự hỏi trạng thái). */
import { DonOnlineTrenMay, type DonOnlineDto } from "../../../gio-hang/don-online-tren-may";

export function KhoiDonOnline({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = data["thuong-mai.don-online"] as DonOnlineDto | undefined;
  if (!d) return null;
  return <DonOnlineTrenMay d={d} />;
}
