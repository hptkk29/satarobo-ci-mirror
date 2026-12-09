import "@/components/public/nap-token-v3";
import { BO_ROBOT } from "@/components/public/home/home-thuan";
import { JsonLd } from "@/components/public/khoa-hoc/json-ld";
import { layGiaNiemYet, layHocPhan } from "@/lib/khoa-hoc/khoa-hoc-loader";
import { jsonLdDanhSach, jsonLdKhoa, moTaMetaKhoa, nhanGia, tongBuoiCuaKhoa } from "@/lib/khoa-hoc/khoa-hoc-thuan";
import { DANH_SACH_THE, NOI_DUNG_KHOA } from "@/lib/khoa-hoc/noi-dung-khoa";
import { jsonLdLapTrinhRobot, jsonLdLuyenThiOnline } from "@/lib/khoa-hoc/json-ld-nhom";
import { docDanhSachKhoaHoc, docTrangKhoa, docTrangLapTrinhRobot, docTrangLuyenThiOnline, giaOnlineThap } from "@/lib/public-site/bindings/khoa-hoc";
import { DungTrang } from "../dung-trang";
import { LOP_PUB3 } from "../nen/goc";
import { DangKyHocThu } from "../ui/dang-ky-hoc-thu";
import { trangChiTietKhoaHoc, trangKhoaHoc } from "./khoa-hoc";
import { trangLapTrinhRobot, trangLuyenThiOnline } from "./khoa-hoc-nhom";

/** Thân V3 của `/khoa-hoc` — `page.tsx` gọi khi `daChuyenV3("khoa-hoc", danhSachRouteV3())`. JSON-LD giữ y như V2; binding tự bắt lỗi nguồn. */
export async function KhoaHocV3() {
  return (
    <>
      <JsonLd data={jsonLdDanhSach(DANH_SACH_THE.filter((t) => t.cat !== "online").map((t) => ({ name: `${t.code} – ${t.name}`, description: t.b.join("; ") })))} />
      <DungTrang trang={trangKhoaHoc} nap={{ "khoa-hoc.danh-sach": () => docDanhSachKhoaHoc() }} />
      <div className={LOP_PUB3}>
        <DangKyHocThu khoaSlug={null} khoaTen="Khoá học Sata Robo" />
      </div>
    </>
  );
}

/** Mô hình bộ Alpha cho khối «Mô hình con sẽ lắp» (Sata3) — binding lọc theo thư viện ảnh đã duyệt của khoá. */
const MO_HINH_ALPHA = BO_ROBOT.find((b) => b.id === "alpha")?.moHinh ?? [];

/** Thân V3 của `/khoa-hoc/[slug]`: `page.tsx` đã kiểm slug (404 trước khi tới đây). JSON-LD giữ y V2 (cùng nguồn giá đã qua cổng ẩn học phí). */
export async function ChiTietKhoaHocV3({ slug }: { slug: string }) {
  const nd = NOI_DUNG_KHOA[slug]!;
  const gia = await layGiaNiemYet(slug);
  const tong = tongBuoiCuaKhoa(layHocPhan(nd));
  const dan = moTaMetaKhoa(nd, tong, gia ? nhanGia(nd.loai, gia).ngan : "liên hệ trung tâm");
  return (
    <>
      <JsonLd data={jsonLdKhoa(nd, gia, dan)} />
      <DungTrang trang={trangChiTietKhoaHoc} nap={{ "khoa-hoc.trang": () => docTrangKhoa(slug, MO_HINH_ALPHA) }} />
      <div className={LOP_PUB3}>
        <DangKyHocThu khoaSlug={slug} khoaTen={`${nd.ma} – ${nd.ten}`} />
      </div>
    </>
  );
}

/** Thân V3 của `/khoa-hoc/laptrinhrobot`. JSON-LD giữ y V2. */
export async function LapTrinhRobotV3() {
  return (
    <>
      <JsonLd data={jsonLdLapTrinhRobot()} />
      <DungTrang trang={trangLapTrinhRobot} nap={{ "khoa-hoc.trang": () => docTrangLapTrinhRobot() }} />
      <div className={LOP_PUB3}>
        <DangKyHocThu khoaSlug="laptrinhrobot" khoaTen="Lập trình Robot – Lộ trình 5 năm" />
      </div>
    </>
  );
}

/** Thân V3 của `/khoa-hoc/luyenthirobosim` (SataWorld). JSON-LD giữ y V2 (`offers` chỉ khi có giá bảng). */
export async function LuyenThiOnlineV3() {
  return (
    <>
      <JsonLd data={jsonLdLuyenThiOnline(giaOnlineThap())} />
      <DungTrang trang={trangLuyenThiOnline} nap={{ "khoa-hoc.trang": () => docTrangLuyenThiOnline() }} />
      <div className={LOP_PUB3}>
        <DangKyHocThu khoaSlug="luyenthirobosim" khoaTen="Online · SataWorld – Luyện thi RoboSim Bảng R1 & R2" />
      </div>
    </>
  );
}
