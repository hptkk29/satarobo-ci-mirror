import "server-only";

/**
 * PS-v3 — cấu hình trang CATALOGUE (Khoá online, Học cụ) + bảng nạp binding. KHÔNG chạm tiền; KHÔNG đọc cờ / env (PS3-CO-03): cờ route đọc ở các `page.tsx`.
 * Cấu hình dựng THEO YÊU CẦU (cần `slug`), vẫn qua `dinhNghiaTrang` + `dung()` nên lưới props JSON canh như mọi trang.
 */
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { docChiTietHocCu, docDanhSachHocCu, type KitDto } from "@/lib/public-site/bindings/hoc-cu";
import {
  NHAN_CHUA_NIEM_YET,
  docBaiHocThuKhoaOnline,
  docChiTietKhoaOnline,
  docDanhSachKhoaOnline,
  type KetQua,
  type TheKhoaOnlineDto,
} from "@/lib/public-site/bindings/khoa-online";
import { khoiDauTrang } from "../sections/chung/dau-trang/dinh-nghia";
import { khoiChiTietKhoa } from "../sections/catalogue/chi-tiet-khoa/dinh-nghia";
import { khoiChiTietKit } from "../sections/catalogue/chi-tiet-kit/dinh-nghia";
import { khoiDanhSachCatalogue } from "../sections/catalogue/danh-sach/dinh-nghia";
import { khoiHocThuBai } from "../sections/catalogue/hoc-thu-bai/dinh-nghia";
import { khoiLienQuan } from "../sections/catalogue/lien-quan/dinh-nghia";
import { khoiNoiDungKhoa } from "../sections/catalogue/noi-dung-khoa/dinh-nghia";
import type { BangNapBinding } from "../dung-trang";
import type { TheLoc } from "../ui/loc-the";
import "../sections/catalogue/pub3-catalogue.css";

// ─── Quy đổi DTO → thẻ ───────────────────────────────────────────────────────

function anhXa<T, U>(kq: KetQua<T>, f: (x: T) => U): KetQua<U> {
  return kq.trangThai === "ok" ? { trangThai: "ok", du: f(kq.du) } : kq;
}

export function theLocTuKhoaOnline(t: TheKhoaOnlineDto): TheLoc {
  return {
    id: t.slug,
    href: t.href,
    ten: t.ten,
    meta: [t.lop, t.soBai > 0 ? `${t.soBai} bài` : null, t.thoiLuong].filter(Boolean).join(" · "),
    gia: t.gia,
    nhanKhongGia: NHAN_CHUA_NIEM_YET,
    nhan: t.sapMo,
    danhMuc: t.danhMuc?.ten ?? null,
    danhMucSlug: t.danhMuc?.slug ?? null,
    anhUrl: t.anhBia,
    lopTu: t.lopTu,
    lopDen: t.lopDen,
    sapMo: t.sapMo !== null,
    thuTu: t.thuTu,
  };
}

export function theLocTuKit(k: KitDto): TheLoc {
  return { id: k.slug, href: k.href, ten: k.ten, meta: `${k.hang} / ${k.dong}`, gia: null, nhanKhongGia: k.gia, nhan: null, danhMuc: null, lopTu: null, lopDen: null, sapMo: false, thuTu: k.thuTu };
}

// ─── Khoá online ─────────────────────────────────────────────────────────────

const HRU = { duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Khoá online" }] } as const;

export const trangKhoaOnlineDanhSach = dinhNghiaTrang({
  key: "khoa-online",
  route: "/khoa-online",
  zones: {
    main: [
      dung(khoiDauTrang, {
        duongDan: [...HRU.duongDan],
        tieuDe: "KHOÁ ONLINE",
        moTa: "Con học ở nhà trên máy tính hoặc máy tính bảng. Khoá học ở trung tâm đăng ký qua tư vấn, không bán ở đây.",
      }),
      dung(khoiDanhSachCatalogue, { nhanDonVi: "khoá", coBoLoc: true, thongBaoLoi: "Chưa tải được danh sách khoá online.", thongBaoTrong: "Chưa có khoá online nào đang mở bán.", hrefThuLai: "/khoa-online" }),
    ],
  },
});

export const napKhoaOnlineDanhSach: BangNapBinding = {
  "catalogue.danh-sach": async () => anhXa(await docDanhSachKhoaOnline(), (ds) => ds.map(theLocTuKhoaOnline)),
};

export function trangKhoaOnlineChiTiet(slug: string, ten: string, coGioHang: boolean) {
  return dinhNghiaTrang({
    key: "khoa-online.chi-tiet",
    route: "/khoa-online",
    zones: {
      main: [
        dung(khoiChiTietKhoa, { duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Khoá online", href: "/khoa-online" }, { nhan: ten }], nhanTuVan: "Nhờ tư vấn đặt khoá", nhanHocThu: "Học thử bài 1", nhanDemBai: "bài", nhanKhongGia: NHAN_CHUA_NIEM_YET, coGioHang, nhanThemGio: "Thêm vào giỏ" }),
        dung(khoiNoiDungKhoa, { tieuDe: "NỘI DUNG KHOÁ", nhanHocThu: "Học thử", nhanSauKhiMua: "Sau khi mua", nhanBai: "BÀI" }),
        dung(khoiLienQuan, { tieuDe: "KHOÁ KHÁC", loaiTru: slug, toiDa: 4 }),
      ],
    },
  });
}

export function napKhoaOnlineChiTiet(slug: string): BangNapBinding {
  return { ...napKhoaOnlineDanhSach, "catalogue.chi-tiet": async () => docChiTietKhoaOnline(slug) };
}

/** Breadcrumb khối đầu trang nhận nhãn ≤ 80 ký tự, còn tên khoá admin cho tới 120 (PROD 23/12/2026: 95–99 ⇒ trang học thử 500). Cắt ở ĐÂY, không nới schema dùng chung. */
const TRAN_NHAN_DUONG_DAN = 80;
function catNhanDuongDan(ten: string): string {
  return ten.length <= TRAN_NHAN_DUONG_DAN ? ten : `${ten.slice(0, TRAN_NHAN_DUONG_DAN - 1).trimEnd()}…`;
}

export function trangKhoaOnlineHocThu(ten: string) {
  return dinhNghiaTrang({
    key: "khoa-online.hoc-thu",
    route: "/khoa-online",
    zones: {
      main: [
        dung(khoiDauTrang, { duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Khoá online", href: "/khoa-online" }, { nhan: catNhanDuongDan(ten) }, { nhan: "Học thử bài 1" }], tieuDe: "HỌC THỬ BÀI 1" }),
        dung(khoiHocThuBai, {
          nhanVeKhoa: "Về trang khoá học",
          nhanTuVan: "Nhờ tư vấn đặt khoá",
          thongBaoVideo: "Video bài này chưa phát được vì kho video chưa mở. Ba mẹ xem phần mô tả và nội dung khoá ở trang khoá học.",
          thongBaoLoi: "Chưa tải được bài học thử.",
          nhanSauKhiMua: "Sau khi mua",
        }),
      ],
    },
  });
}

export function napKhoaOnlineHocThu(slug: string): BangNapBinding {
  return {
    "catalogue.chi-tiet": async () => docChiTietKhoaOnline(slug),
    "catalogue.hoc-thu": async (): Promise<KetQua<unknown>> => {
      const ct = await docChiTietKhoaOnline(slug);
      if (ct.trangThai !== "ok") return ct;
      return ct.du.baiHocThuDau ? docBaiHocThuKhoaOnline(slug, ct.du.baiHocThuDau.stableId) : { trangThai: "khong-co" };
    },
  };
}

// ─── Học cụ ──────────────────────────────────────────────────────────────────

export const trangHocCuDanhSach = dinhNghiaTrang({
  key: "hoc-cu",
  route: "/hoc-cu",
  zones: {
    main: [
      dung(khoiDauTrang, {
        duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Học cụ" }],
        tieuDe: "HỌC CỤ",
        moTa: "Các bộ học cụ Robotics ZMROBO dùng trong lớp. Giá và cách đặt mua xin liên hệ tư vấn.",
      }),
      dung(khoiDanhSachCatalogue, { nhanDonVi: "bộ học cụ", coBoLoc: false, thongBaoLoi: "Chưa tải được danh sách học cụ.", thongBaoTrong: "Chưa có bộ học cụ nào đang đăng.", hrefThuLai: "/hoc-cu" }),
    ],
  },
});

export const napHocCuDanhSach: BangNapBinding = {
  "catalogue.danh-sach": async () => anhXa(await docDanhSachHocCu(), (ds) => ds.map(theLocTuKit)),
};

export function trangHocCuChiTiet(ten: string) {
  return dinhNghiaTrang({
    key: "hoc-cu.chi-tiet",
    route: "/hoc-cu",
    zones: {
      main: [
        dung(khoiChiTietKit, { duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Học cụ", href: "/hoc-cu" }, { nhan: ten }], nhanTuVan: "Tư vấn ngay", nhanDiem: "ĐIỂM NỔI BẬT", nhanThongSo: "THÔNG SỐ" }),
      ],
    },
  });
}

export function napHocCuChiTiet(slug: string): BangNapBinding {
  return { "catalogue.kit": async () => docChiTietHocCu(slug) };
}
