// PS-v3 — [PUB3-TM] giỏ hàng + thanh toán qua ĐÚNG entry point `page.tsx`, nguồn mock ở TẦNG THẤP (`@/lib/db`). Đường tạo đơn / QR thật có test DB riêng (tests/elearning/onl-mua-khoa-db.test.ts).
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ khoa: [] as Record<string, unknown>[], chiTiet: null as Record<string, unknown> | null, goiDb: 0 }));

vi.mock("@/lib/db", () => ({
  db: {
    onlCourse: {
      count: async () => h.khoa.length,
      findMany: async () => {
        h.goiDb += 1;
        return h.khoa;
      },
      findFirst: async () => {
        h.goiDb += 1;
        return h.chiTiet;
      },
    },
    onlLesson: { findMany: async () => [] },
    onlChapter: { findMany: async () => [] },
  },
}));

import GioHangTrang from "@/app/(public)/gio-hang/page";
import ThanhToanTrang from "@/app/(public)/thanh-toan/page";
import KhoaOnlineChiTietTrang, { generateMetadata } from "@/app/(public)/khoa-online/[slug]/page";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { GioHangView } from "./gio-hang-view";
import { KetQuaThanhToan, ThanhToanChuaMo, ThanhToanQr, ThanhToanThongTin } from "./thanh-toan-view";

const dongKhoa = (o: Record<string, unknown> = {}) => ({
  slug: "scratch-co-ban", code: "ONL-SC1", name: "Scratch cơ bản", shortDescription: "Làm quen lập trình kéo thả", level: null, gradeFrom: 1, gradeTo: 3, coverImageKey: null,
  displayOrder: 1, listPrice: 1_500_000, salePrice: 990_000, validityMonths: 6, renewalEnabled: false, saleStatus: "ON_SALE", saleOpensAt: null, publishedVersionId: "v1",
  category: { name: "Lập trình", slug: "lap-trinh" }, ...o,
});
const chiTiet = () => ({ ...dongKhoa(), fullDescription: "Mô tả dài", trailerKey: null, seoTitle: null, seoDescription: null, renewalPrice: null, prerequisiteMode: "NONE", prerequisite: null });

const render = async (el: unknown) => {
  const cay = el as ReactElement<Parameters<typeof DungTrang>[0]>;
  const dt = isValidElement(cay) && cay.type === DungTrang ? cay : (cay.props as unknown as { children: ReactElement[] }).children.find((c) => isValidElement(c) && c.type === DungTrang)!;
  return renderToStaticMarkup(<>{await DungTrang((dt as ReactElement<Parameters<typeof DungTrang>[0]>).props)}</>);
};

beforeEach(() => {
  h.khoa = [dongKhoa()];
  h.chiTiet = chiTiet();
  h.goiDb = 0;
});
afterEach(() => vi.unstubAllEnvs());

describe("[PUB3-TM-01] /gio-hang và /thanh-toan: chạm đường tiền ⇒ phải GỌI ĐÚNG TÊN, `*` không bật", () => {
  it("[PUB3-TM-01a] cờ vắng / không có khoá / `*` ⇒ 404 (cả hai trang)", async () => {
    for (const v of ["", "khoa-online", "*", "gio-hang-x"]) {
      vi.stubEnv("PUBLIC_V3_ROUTES", v);
      if (v !== "gio-hang-x") {
        await expect(GioHangTrang()).rejects.toThrow();
        await expect(ThanhToanTrang()).rejects.toThrow();
      }
    }
    vi.stubEnv("PUBLIC_V3_ROUTES", "gio-hang");
    await expect(ThanhToanTrang()).rejects.toThrow(); // bật giỏ KHÔNG bật thanh toán
    vi.stubEnv("PUBLIC_V3_ROUTES", "thanh-toan");
    await expect(GioHangTrang()).rejects.toThrow();
  });
  it("[PUB3-TM-01b] /gio-hang bật ⇒ vẽ «đang tải» ở máy chủ (giỏ ở trình duyệt, không đoán), một h1, nhận bảng giá từ nguồn công khai", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "gio-hang");
    const html = await render(await GioHangTrang());
    expect(html).toContain("Đang tải giỏ hàng");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(h.goiDb).toBeGreaterThan(0);
    expect(html).not.toMatch(/Tổng cộng/);
  });
  // 13/12/2026 — Owner mở mua khoá online: /thanh-toan là bước «Thông tin» THẬT (form đặt đơn). Giỏ ở TRÌNH DUYỆT ⇒ máy chủ chỉ vẽ «đang tải»,
  // KHÔNG đoán giỏ, KHÔNG có QR / số tài khoản (QR chỉ ở /thanh-toan/don/<mã> sau khi đơn được tạo).
  it("[PUB3-TM-01c] /thanh-toan bật ⇒ máy chủ vẽ «đang tải giỏ», nạp bảng giá công khai; KHÔNG QR, KHÔNG số tài khoản", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "thanh-toan");
    const html = await render(await ThanhToanTrang());
    expect(html).toContain("ĐANG TẢI GIỎ HÀNG");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(h.goiDb, "bảng giá đọc ở máy chủ").toBeGreaterThan(0);
    expect(html).not.toMatch(/Mã QR|Số tài khoản|VNPAY|<img[^>]+vietqr/i);
  });
});

describe("[PUB3-TM-04] CTA qua lại giỏ ↔ thanh toán chỉ hiện khi cờ ĐÍCH bật (không dẫn tới trang đang 404)", () => {
  it("[PUB3-TM-04a] /thanh-toan: chỉ bật `thanh-toan` ⇒ KHÔNG đường dẫn tới /gio-hang (breadcrumb + khối đặt đơn trỏ /khoa-online); bật cả `gio-hang` ⇒ có", async () => {
    const cauHinh = async (v: string) => {
      vi.stubEnv("PUBLIC_V3_ROUTES", v);
      const cay = (await ThanhToanTrang()) as ReactElement<{ trang: { zones: { main: { props: Record<string, unknown> }[] } } }>;
      return cay.props.trang.zones.main;
    };
    const tat = await cauHinh("thanh-toan");
    expect(JSON.stringify(tat.map((m) => m.props))).not.toContain("/gio-hang");
    expect(tat[1]!.props.hrefGio).toBe("/khoa-online");
    const bat = await cauHinh("thanh-toan,gio-hang");
    expect(bat[1]!.props.hrefGio).toBe("/gio-hang");
    expect(JSON.stringify(bat[0]!.props)).toContain("/gio-hang");
  });
  it("[PUB3-TM-04b] /gio-hang: cấu hình khối nhận đúng boolean `coThanhToan` từ cờ `thanh-toan` (gọi đúng tên, `*` không bật)", async () => {
    const dangCo = async (v: string) => {
      vi.stubEnv("PUBLIC_V3_ROUTES", v);
      const cay = (await GioHangTrang()) as ReactElement<{ trang: { zones: { main: { props: Record<string, unknown> }[] } } }>;
      const dt = (cay.props as unknown as { children?: ReactElement[] }).children ? null : cay;
      const trang = (dt ?? cay).props.trang;
      return trang.zones.main[1]!.props.coThanhToan;
    };
    expect(await dangCo("gio-hang")).toBe(false);
    expect(await dangCo("gio-hang,thanh-toan")).toBe(true);
  });
});

describe("[PUB3-TM-02] «Thêm vào giỏ» trên chi tiết khoá: boolean do page.tsx truyền, cờ giỏ gọi ĐÚNG tên", () => {
  const nut = async (v: string) => {
    vi.stubEnv("PUBLIC_V3_ROUTES", v);
    return render(await KhoaOnlineChiTietTrang({ params: Promise.resolve({ slug: "scratch-co-ban" }) }));
  };
  it("[PUB3-TM-02a] chỉ bật khoa-online ⇒ KHÔNG nút; có `gio-hang` ⇒ có nút; `*` ⇒ KHÔNG nút", async () => {
    expect(await nut("khoa-online")).not.toContain("Thêm vào giỏ");
    expect(await nut("khoa-online,gio-hang")).toContain("Thêm vào giỏ");
    expect(await nut("*")).not.toContain("Thêm vào giỏ");
  });
  it("[PUB3-TM-02b] khoá chưa niêm yết giá hoặc sắp mở ⇒ KHÔNG nút dù giỏ bật", async () => {
    h.chiTiet = { ...chiTiet(), listPrice: 0, salePrice: 0 };
    expect(await nut("khoa-online,gio-hang")).not.toContain("Thêm vào giỏ");
    h.chiTiet = { ...chiTiet(), saleStatus: "SCHEDULED", saleOpensAt: new Date("2999-01-01T00:00:00Z") };
    expect(await nut("khoa-online,gio-hang")).not.toContain("Thêm vào giỏ");
  });
  it("[PUB3-TM-02c] generateMetadata theo cờ route: TẮT ⇒ tiêu đề chung và KHÔNG đọc DB; BẬT ⇒ tên khoá", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "");
    const tat = await generateMetadata({ params: Promise.resolve({ slug: "scratch-co-ban" }) });
    expect(String(tat.title)).not.toContain("Scratch");
    expect(h.goiDb).toBe(0);
    vi.stubEnv("PUBLIC_V3_ROUTES", "khoa-online");
    expect(String((await generateMetadata({ params: Promise.resolve({ slug: "scratch-co-ban" }) })).title)).toContain("Scratch");
  });
});

describe("[PUB3-TM-03] thành phần thuần: các trạng thái chỉ ở trang kiểm, DTO là nguồn duy nhất của con số", () => {
  const dong = [{ id: "a", ten: "Khoá A", href: "/khoa-online/a", nhan: "Khoá online · 12 tháng", gia: { hien: "490.000đ", goc: null } }];
  const tomTat = { tamTinh: "490.000đ", soDong: "1 sản phẩm", ghiChu: ["Giá cuối do hệ thống tính khi thanh toán."] };
  it("[PUB3-TM-03a] giỏ có hàng: tạm tính + ghi chú «giá cuối do hệ thống tính», KHÔNG dòng Tổng cộng / mã KM / phí khi DTO không có", () => {
    const html = renderToStaticMarkup(<GioHangView trangThai="co-hang" dong={dong} tomTat={tomTat} hrefThanhToan="/thanh-toan" />);
    expect(html).toContain("Tạm tính");
    expect(html).toContain("Giá cuối do hệ thống tính khi thanh toán.");
    expect(html).not.toMatch(/Tổng cộng|Giảm giá|Phí vận chuyển|khuyến mãi/i);
    expect(html).toContain('href="/thanh-toan"');
  });
  it("[PUB3-TM-03b] dòng «cần xử lý» khoá nút thanh toán; trống / lỗi / chưa đăng nhập có lối đi", () => {
    const co = renderToStaticMarkup(<GioHangView trangThai="co-hang" dong={[{ ...dong[0], canXuLy: "Khoá tạm ngừng bán." }]} tomTat={tomTat} hrefThanhToan="/thanh-toan" />);
    expect(co).toContain("Khoá tạm ngừng bán.");
    expect(co).toMatch(/<button[^>]*disabled/);
    expect(co).not.toContain('href="/thanh-toan"');
    expect(renderToStaticMarkup(<GioHangView trangThai="trong" dong={[]} tomTat={null} hrefThanhToan={null} />)).toContain('href="/khoa-online"');
    expect(renderToStaticMarkup(<GioHangView trangThai="loi" dong={[]} tomTat={null} hrefThanhToan={null} />)).toContain("Thử lại");
    expect(renderToStaticMarkup(<GioHangView trangThai="chua-dang-nhap" dong={[]} tomTat={null} hrefThanhToan={null} />)).toContain("/login");
  });
  it("[PUB3-TM-03c] khoá bị loại hiện số dòng bị loại, kể cả khi giỏ trống sau khi loại", () => {
    expect(renderToStaticMarkup(<GioHangView trangThai="trong" dong={[]} tomTat={null} hrefThanhToan={null} soDongBoQua={2} />)).toContain("2 sản phẩm trong giỏ không còn bán");
  });
  it("[PUB3-TM-03d] thanh toán: các màn hiện đúng DTO; «chưa mở» không có ô nhập; kết quả có vai trò đúng", () => {
    expect(renderToStaticMarkup(<ThanhToanChuaMo hrefTuVan="/lien-he" hrefGio="/gio-hang" />)).not.toContain("<input");
    const qr = renderToStaticMarkup(<ThanhToanQr d={{ conLai: "14:32", soTien: "1đ", nganHang: "NH", soTaiKhoan: "123", chuTaiKhoan: "CT", noiDung: "ND", ghiChu: "gc", maDon: "M1", tomTat: { dong: [], tamTinh: "1đ", tong: "1đ" } }} />);
    expect(qr).toContain("Còn 14:32");
    expect(qr).toContain("ĐƠN M1");
    const tc = renderToStaticMarkup(<KetQuaThanhToan d={{ loai: "thanh-cong", thoiGian: "t", tieuDe: "OK", moTa: "m", khoa: [] }} />);
    expect(tc).toContain('data-trang-thai="thanh-cong"');
    expect(renderToStaticMarkup(<KetQuaThanhToan d={{ loai: "that-bai", tieuDe: "X", moTa: "m" }} />)).toContain('role="alert"');
    const tt = renderToStaticMarkup(<ThanhToanThongTin d={{ hocVien: [], phuongThuc: [], hoaDon: { xuatCongTy: true, email: "" }, loi: { email: "Email sai." }, tomTat: { dong: [], tamTinh: "0đ", tong: "0đ" }, tongNut: "Đặt hàng", ghiChuDongY: "đồng ý", daDongY: false }} />);
    expect(tt).toContain("Email sai.");
    expect(tt).toContain("Mã số thuế");
  });
});
