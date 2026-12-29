import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isThuNhapThemEnabled, isTuSachEnabled } from "@/lib/flags";
import { duongXacMinhSdt } from "@/lib/portal/kho-qua/hop-dong";
import { getPortalContext } from "@/lib/portal/session";
import { quaTangDangMo } from "@/lib/portal/qua-tang";
import { docKhuyenMaiChoPhuHuynh, docMaCoSo } from "@/lib/portal/khuyen-mai-ph";
import { QuaTangPage } from "@/components/portal/qua-tang-page";
import { boQuaTrongKho, docQuyenKhoQua } from "@/lib/portal/kho-qua/quyen";
import { conTheChuaGan } from "@/lib/goc-gia-dinh/server/tai-khoan-trang";
import { dungKhoQua } from "@/lib/portal/kho-qua/danh-sach";
import { henGhiSuKien } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";

export const dynamic = "force-dynamic"; // cờ đọc từ env lúc CHẠY (xem lib/flags.ts) — trang tĩnh sẽ bake giá trị lúc dựng.
export const metadata = { title: "Quà tặng | Sata Robo", robots: { index: false } };

// «Quà tặng» — hộp quà các tính năng miễn phí (DISC · Sức khỏe · Tủ sách …). Mở cho phụ huynh CÓ hoặc CHƯA có bé; hộp tắt hẳn khi mọi cờ tắt (404).
// HF6 W5: kèm KHO QUÀ — đủ món catalog nhóm theo bộ, quyền = thẻ `sr_qua` ∪ quà theo SĐT đã xác minh ∪ bộ ghi cho tài khoản (`lib/portal/kho-qua/quyen.ts`).
// PH chưa có con (tự đăng ký): `getPortalContext` có thể null — kho KHÔNG phụ thuộc học viên.
export default async function QuaTangRoute() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "PARENT") notFound();

  const qua = quaTangDangMo({ disc: isDiscEnabled(), sucKhoe: isSucKhoeEnabled(), tuSach: isTuSachEnabled() });
  if (qua.length === 0) notFound();

  // Cờ V2 TẮT ⇒ chỉ hộp quà 3 công cụ như trước V2: KHÔNG dựng kho, KHÔNG đọc thẻ quà/`Lead.familyGifts`, KHÔNG nút «nhận quà»/«xác minh SĐT» (FLAG-AUDIT-0512 L1).
  const ctx = await getPortalContext();
  const khuyenMaiCuaPh = async () => docKhuyenMaiChoPhuHuynh(await docMaCoSo(ctx?.activeStudent?.centerId)).catch(() => []);
  if (!isGocGiaDinhV2Enabled()) {
    const khuyenMai = await khuyenMaiCuaPh();
    return <QuaTangPage qua={qua} soKhuyenMai={khuyenMai.length} coThuNhap={isThuNhapThemEnabled()} />;
  }

  await henGhiSuKien("portal_entry", "chung");
  const userId = session.user.id;
  const bo = await boQuaTrongKho();
  const [khuyenMai, quyen, h, conThe] = await Promise.all([khuyenMaiCuaPh(), docQuyenKhoQua(userId, bo), headers(), conTheChuaGan(userId)]);
  const kho = await dungKhoQua({ bo, quyen, host: h.get("host") });
  return <QuaTangPage qua={qua} soKhuyenMai={khuyenMai.length} coThuNhap={isThuNhapThemEnabled()} kho={kho} daXacMinhSdt={quyen.daXacMinhSdt} duongXacMinh={duongXacMinhSdt(true)} ganThe={conThe} />;
}
