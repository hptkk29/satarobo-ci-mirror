import { chayChoPhuHuynh, traThanhCong } from "@/lib/mobile-api/cong";
import { layDiaGioiTuSach } from "@/lib/mobile-api/dich-vu/tu-sach";

export const dynamic = "force-dynamic";

/** GET /api/mobile/v1/parent/library/wards — danh sách phường/xã cho màn «Tủ sách + chọn phường, xã». CHỈ ĐỌC. Cờ TU_SACH_ENABLED TẮT ⇒ 404; chế độ học sinh ⇒ 403. */
export async function GET(req: Request) {
  return chayChoPhuHuynh(req, async (nguoi) => traThanhCong(await layDiaGioiTuSach(nguoi)));
}
