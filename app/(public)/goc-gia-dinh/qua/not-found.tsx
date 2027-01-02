/**
 * 404 của khu quà. Quyết định MỞ hay KHÔNG vẫn nằm nguyên ở hai `page.tsx` (cờ, cấu hình quản trị, thẻ `sr_qua`) — ở đây chỉ thay trang 404
 * trơ bằng lời giải thích và lối đi tiếp (bộ quà chưa có món, món / lời mời đang tạm ẩn, đường dẫn sai). Cờ V2 tắt ⇒ đúng trang 404 cũ.
 */
import Link from "next/link";
import NotFoundPublic from "@/app/(public)/not-found";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

export const metadata = { title: "Không tìm thấy trang" };

export default function KhongMoDuocQua() {
  if (!isGocGiaDinhV2Enabled()) return <NotFoundPublic />;
  const loiRa = [
    ...(isDiscEnabled() ? [["/disc", "Khám phá DISC"] as const] : []),
    ...(isSucKhoeEnabled() ? [["/suc-khoe", "Sức khỏe cả nhà"] as const] : []),
    ...(isTuSachEnabled() ? [["/tu-sach", "Tủ sách gia đình"] as const] : []),
    ["/", "Trang chủ"] as const,
  ];
  return (
    <section className={`wrap ggd-qua ggd-mo ${LOP_GGD2}`}>
      <div className="ggd-mo-trong">
        <img src="/portal/sticker/tim-kiem.webp" alt="" />
        <h1 className="g2-h2">Chưa có quà để mở ở đây</h1>
        <p>Bộ quà hoặc món quà này hiện chưa mở được, hoặc đường dẫn chưa đúng. Anh chị chọn một mục bên dưới để đi tiếp.</p>
        <div className="ggd-mo-loi-ra">
          {loiRa.map(([href, ten]) => (
            <Link key={href} className="g2-nut g2-nut--vien" href={href}>
              {ten}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
