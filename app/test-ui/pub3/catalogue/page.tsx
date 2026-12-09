import { chanKiem } from "../chan-kiem";
import type { ReactNode } from "react";
import { PubRoot } from "@/components/public/pub-root";
import { PubThemeToggle } from "@/components/public/pub-theme-toggle";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { ChiTietKhoa } from "@/components/public/v3/sections/catalogue/chi-tiet-khoa";
import { ChiTietKit } from "@/components/public/v3/sections/catalogue/chi-tiet-kit";
import { DanhSachCatalogue } from "@/components/public/v3/sections/catalogue/danh-sach";
import { HocThuBai } from "@/components/public/v3/sections/catalogue/hoc-thu-bai";
import { LienQuan } from "@/components/public/v3/sections/catalogue/lien-quan";
import { NoiDungKhoa } from "@/components/public/v3/sections/catalogue/noi-dung-khoa";
import { theLocTuKhoaOnline } from "@/components/public/v3/trang/catalogue";
import { TrinhPhatOnline, type TrinhPhatDto } from "@/components/public/v3/ui/trinh-phat-online";
import type { ChiTietKhoaOnlineDto, TheKhoaOnlineDto } from "@/lib/public-site/bindings/khoa-online";
import "@/components/public/v3/sections/catalogue/pub3-catalogue.css";
import "@/app/(public)/pub-design/pub3-token.css";

// /test-ui/pub3/catalogue?v=danh-sach|rong|loi|chi-tiet|hoc-thu|hoc-thu-video|kit|trinh-phat-{chua-phat,dang-phat,dang-tai,bi-khoa,loi-phat} — trang KIỂM (noindex; production ⇒ 404 như /test-ui/pub3).
// Dữ liệu GIẢ, chỉ để chụp và duyệt các trạng thái catalogue ở 1440/820/390. KHÔNG nối DB, KHÔNG route thật.
export const dynamic = "force-dynamic";
export const metadata = { title: "Kiểm catalogue PS-v3 — Sata Robo", robots: { index: false, follow: false } };

const the = (o: Partial<TheKhoaOnlineDto> & { slug: string; ten: string }): TheKhoaOnlineDto => ({
  href: `/khoa-online/${o.slug}`, moTa: "", danhMuc: { ten: "Lập trình", slug: "lap-trinh" }, lopTu: 1, lopDen: 3, lop: "Lớp 1–3", soBai: 24, thoiLuong: "6 giờ", hanThang: 6,
  gia: { hien: "990.000đ", goc: "1.500.000đ", so: 990000 }, sapMo: null, thuTu: 0, ...o,
});
const KHOA: TheKhoaOnlineDto[] = [
  the({ slug: "scratch-co-ban", ten: "Scratch cơ bản", thuTu: 1 }),
  the({ slug: "python-nhap-mon", ten: "Python nhập môn", lopTu: 6, lopDen: 9, lop: "Lớp 6–9", gia: { hien: "1.290.000đ", goc: null, so: 1290000 }, thuTu: 2 }),
  the({ slug: "robot-thong-minh", ten: "Robot thông minh cho bé", lopTu: 4, lopDen: 5, lop: "Lớp 4–5", gia: { hien: "450.000đ", goc: null, so: 450000 }, thuTu: 3 }),
  the({ slug: "ai-cho-be", ten: "AI cho bé", danhMuc: { ten: "Trí tuệ nhân tạo", slug: "ai" }, sapMo: "Mở bán 15/12", gia: null, thuTu: 4 }),
  the({ slug: "game-scratch", ten: "Làm game với Scratch", lopTu: 4, lopDen: 5, lop: "Lớp 4–5", gia: { hien: "790.000đ", goc: null, so: 790000 }, thuTu: 5 }),
  the({ slug: "tin-hoc-van-phong", ten: "Tin học văn phòng cho bé", lopTu: 4, lopDen: 5, lop: "Lớp 4–5", gia: { hien: "590.000đ", goc: null, so: 590000 }, thuTu: 6 }),
];
const CT: ChiTietKhoaOnlineDto = {
  ...KHOA[0],
  moTaDai: "Con làm quen lập trình kéo thả qua 24 bài ngắn, mỗi bài một sản phẩm nhỏ.\n\nPhù hợp bé chưa biết gì về lập trình.",
  seoTitle: null,
  seoDescription: null,
  tienQuyet: { slug: "python-nhap-mon", ten: "Python nhập môn", bat: false },
  chuong: [
    { ten: "Chương 1 · Làm quen", bai: [{ stableId: "b1", ten: "Bài mở đầu", loai: "READ", thoiLuong: "5 phút", hocThu: true }, { stableId: "b2", ten: "Khối lệnh đầu tiên", loai: "VIDEO", thoiLuong: "12 phút", hocThu: false }] },
    { ten: "Chương 2 · Chuyển động", bai: [{ stableId: "b3", ten: "Nhân vật biết đi", loai: "VIDEO", thoiLuong: "15 phút", hocThu: false }] },
  ],
  baiHocThuDau: { stableId: "b1", ten: "Bài mở đầu", loai: "READ", thoiLuong: "5 phút", hocThu: true },
  soBaiHocThu: 1,
  coGiaHanKhoa: false,
};
const OK = <T,>(du: T) => ({ trangThai: "ok" as const, du });
const DS = { thongBaoLoi: "Chưa tải được danh sách khoá online.", thongBaoTrong: "Chưa có khoá online nào đang mở bán.", hrefThuLai: "/khoa-online" };
const VUN = [{ nhan: "Trang chủ", href: "/" }, { nhan: "Khoá online", href: "/khoa-online" }, { nhan: "Scratch cơ bản" }];

export default async function Trang({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  await chanKiem();
  const v = (await searchParams).v ?? "danh-sach";
  const theLoc = KHOA.map(theLocTuKhoaOnline);
  let than: ReactNode;
  if (v === "rong") than = <DanhSachCatalogue props={{ nhanDonVi: "khoá", coBoLoc: true, ...DS }} data={{ "catalogue.danh-sach": OK([]) }} />;
  else if (v === "loi") than = <DanhSachCatalogue props={{ nhanDonVi: "khoá", coBoLoc: true, ...DS }} data={{ "catalogue.danh-sach": { trangThai: "loi" } }} />;
  else if (v === "chi-tiet")
    than = (
      <>
        <ChiTietKhoa props={{ duongDan: VUN, nhanTuVan: "Nhờ tư vấn đặt khoá", nhanHocThu: "Học thử bài 1", nhanDemBai: "bài", nhanKhongGia: "Liên hệ trung tâm", coGioHang: false, nhanThemGio: "Thêm vào giỏ" }} data={{ "catalogue.chi-tiet": OK(CT) }} />
        <NoiDungKhoa props={{ tieuDe: "NỘI DUNG KHOÁ", nhanHocThu: "Học thử", nhanSauKhiMua: "Sau khi mua", nhanBai: "BÀI" }} data={{ "catalogue.chi-tiet": OK(CT) }} />
        <LienQuan props={{ tieuDe: "KHOÁ KHÁC", loaiTru: "scratch-co-ban", toiDa: 4 }} data={{ "catalogue.danh-sach": OK(theLoc) }} />
      </>
    );
  else if (v === "hoc-thu" || v === "hoc-thu-video")
    than = (
      <HocThuBai
        props={{ nhanVeKhoa: "Về trang khoá học", nhanTuVan: "Nhờ tư vấn đặt khoá", thongBaoVideo: "Video bài này chưa phát được vì kho video chưa mở. Ba mẹ xem phần mô tả và nội dung khoá ở trang khoá học.", thongBaoLoi: "Chưa tải được bài học thử.", nhanSauKhiMua: "Sau khi mua" }}
        data={{
          "catalogue.chi-tiet": OK(CT),
          "catalogue.hoc-thu": OK(v === "hoc-thu" ? { loai: "doc" as const, ten: "Bài mở đầu", thoiLuong: "5 phút", doan: ["Chào mừng con đến với Scratch.", "Hôm nay con sẽ kéo thả khối lệnh đầu tiên để nhân vật chào bạn."] } : { loai: "video" as const, ten: "Bài mở đầu", thoiLuong: "5 phút", lyDo: "KHO_VIDEO_CHUA_MO" as const }),
        }}
      />
    );
  else if (v.startsWith("trinh-phat-")) {
    const PHAT: Record<string, TrinhPhatDto> = {
      "trinh-phat-chua-phat": { trangThai: "chua-phat", tenBai: "Bài mẫu · Giới thiệu", nhan: "Học thử", thoiLuong: "04:05" },
      "trinh-phat-dang-phat": { trangThai: "dang-phat", tenBai: "Bài mẫu · Giới thiệu", nhan: "Học thử", hienTai: "01:22", tong: "04:05", phanTram: 33 },
      "trinh-phat-dang-tai": { trangThai: "dang-tai", tenBai: "Bài mẫu · Giới thiệu", nhan: "Học thử", nhanTai: "Đang tải video…" },
      "trinh-phat-bi-khoa": { trangThai: "bi-khoa", tieuDe: "Bài 04 mở khi con đã có khoá", moTa: "Nội dung bài này dành cho học viên đã có khoá.", nhanNut: "Nhờ tư vấn đặt khoá", hrefNut: "/lien-he?subject=khoa-online" },
      "trinh-phat-loi-phat": { trangThai: "loi-phat", tieuDe: "Video chưa tải được", moTa: "Kiểm tra kết nối mạng rồi thử lại.", nhanThu: "Thử lại" },
    };
    than = (
      <section className="pub-sec pub-cat">
        <div className="pub-sec-trong" style={{ maxWidth: 840 }}>
          <TrinhPhatOnline d={PHAT[v] ?? PHAT["trinh-phat-chua-phat"]!} />
        </div>
      </section>
    );
  }
  else if (v === "kit")
    than = (
      <ChiTietKit
        props={{ duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Học cụ", href: "/hoc-cu" }, { nhan: "Alpha Set" }], nhanTuVan: "Tư vấn ngay", nhanDiem: "ĐIỂM NỔI BẬT", nhanThongSo: "THÔNG SỐ" }}
        data={{ "catalogue.kit": OK({ slug: "alpha-set", href: "/hoc-cu/alpha-set", ten: "Alpha Set", phu: "Bộ nhập môn", hang: "ZMROBO", dong: "Alpha", ma: "ZM-A1", moTa: "Bộ học cụ nhập môn cho lớp 1–3.", moTaDai: "", gia: "Liên hệ tư vấn", conHang: true, anh: null, diem: ["Dễ lắp", "Dùng được cả lớp"], dacTinh: [{ nhan: "Số chi tiết", giaTri: "300" }, { nhan: "Độ tuổi", giaTri: "6+" }], thuTu: 0 }) }}
      />
    );
  else than = <DanhSachCatalogue props={{ nhanDonVi: "khoá", coBoLoc: true, ...DS }} data={{ "catalogue.danh-sach": OK(theLoc) }} />;
  return (
    <PubRoot>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: 8 }}>
        <PubThemeToggle />
      </div>
      <div className={LOP_PUB3}>
        <div data-pub3-khoi="pub.catalogue.kiem">
        {v === "danh-sach" || v === "rong" || v === "loi" ? <h1 className="pub-t-d2" style={{ padding: "24px 0 0 var(--pub-gutter, 24px)" }}>KHOÁ ONLINE</h1> : null}
        {than}
        </div>
      </div>
    </PubRoot>
  );
}
