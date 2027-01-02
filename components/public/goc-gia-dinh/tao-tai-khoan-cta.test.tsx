/**
 * [FA2-CTA] Lời mời «Tạo tài khoản gia đình» ở màn kết quả: hiện CHỈ khi cờ V2 bật ∧ khách chưa đăng nhập; không mang dữ liệu trên URL; gắn đúng 3 màn.
 * Môi trường node (renderToStaticMarkup + hook giả) — jsdom không chạy được trên máy dev.
 */
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ v2: false, khach: false, bat: true, phien: null as null | { user: { id: string } }, loiPhien: false }));

vi.mock("./tin-hieu-v2", () => ({
  useTrangGocGiaDinhV2: () => h.v2,
  useKhachChuaDangNhapGocGiaDinh: () => h.khach,
  DanhDauKhachChuaDangNhap: function DanhDauKhachChuaDangNhap() {
    return null;
  },
}));
vi.mock("@/lib/flags", () => ({ isPhTuDangKyEnabled: () => h.bat }));
vi.mock("@/lib/auth", () => ({ auth: async () => (h.loiPhien ? Promise.reject(new Error("x")) : h.phien) }));

import { DanhDauKhachGocGiaDinh } from "./khach-goc-gia-dinh";
import { TaoTaiKhoanCta } from "./tao-tai-khoan-cta";

beforeEach(() => {
  h.v2 = false;
  h.khach = false;
  h.bat = true;
  h.phien = null;
  h.loiPhien = false;
});

const ve = () => renderToStaticMarkup(<TaoTaiKhoanCta nguon="disc" coQua />);

describe("[FA2-CTA-01] điều kiện hiện", () => {
  it("cờ V2 bật ∧ khách chưa đăng nhập ⇒ hiện, liên kết trần tới trang tạo tài khoản", () => {
    h.v2 = true;
    h.khach = true;
    const html = ve();
    expect(html).toContain('data-testid="tao-tk-cta"');
    expect(html).toContain('href="/goc-gia-dinh/tao-tai-khoan"');
  });
  it("thiếu tín hiệu V2 ⇒ không vẽ gì", () => {
    h.khach = true;
    expect(ve()).toBe("");
  });
  it("đã đăng nhập (không có tín hiệu khách) ⇒ không vẽ gì", () => {
    h.v2 = true;
    expect(ve()).toBe("");
  });
  it("cả hai tắt ⇒ không vẽ gì", () => {
    expect(ve()).toBe("");
  });
  it("liên kết KHÔNG mang tham số (không SĐT/email/kết quả trên URL)", () => {
    h.v2 = true;
    h.khach = true;
    expect(ve()).not.toMatch(/href="[^"]*[?#&=]/);
  });
});

describe("[FA2-CTA-02] tín hiệu «khách chưa đăng nhập» do máy chủ phát", () => {
  it("cờ tắt ⇒ null (không đọc phiên)", async () => {
    h.bat = false;
    expect(await DanhDauKhachGocGiaDinh()).toBeNull();
  });
  it("có phiên (bất kỳ vai) ⇒ null", async () => {
    h.phien = { user: { id: "u1" } };
    expect(await DanhDauKhachGocGiaDinh()).toBeNull();
  });
  it("lỗi đọc phiên ⇒ null (fail-closed: thà không mời)", async () => {
    h.loiPhien = true;
    expect(await DanhDauKhachGocGiaDinh()).toBeNull();
  });
  it("cờ bật ∧ không phiên ⇒ phát dấu, và dấu KHÔNG mang dữ liệu người dùng", async () => {
    const e = (await DanhDauKhachGocGiaDinh()) as unknown as { props: Record<string, unknown> } | null;
    expect(e).not.toBeNull();
    expect(e?.props).toEqual({});
  });
});

const doc = (p: string) => readFileSync(p, "utf8");
const dem = (s: string, ch: string) => s.split(ch).length - 1;

describe("[FA2-CTA-03] đấu dây — mỗi màn kết quả một dòng, ba layout phát tín hiệu", () => {
  it("DISC: đúng một <TaoTaiKhoanCta /> là bước «cả nhà cùng làm», chỉ khi KHÔNG đăng nhập, đặt ở cả màn đầy đủ lẫn màn tóm tắt cũ", () => {
    const s = doc("components/public/disc/v2/hanh-trinh-v2.tsx");
    expect(dem(s, "<TaoTaiKhoanCta ")).toBe(1);
    expect(s.replace(/\r/g, "")).toMatch(/const caNha = !ketQua \? null : dangDangNhap \? \([\s\S]*\) : \(\n\s*<TaoTaiKhoanCta nguon="disc" coQua=\{boQua !== null\} \/>\n\s*\);/);
    expect(dem(s, "caNha={caNha}") + dem(s, "              {caNha}")).toBe(2);
  });
  it("Sức khỏe: CHỈ khi v2 ∧ có kết quả ∧ KHÔNG cảnh báo y tế (khongMoi); có bộ quà thì để `KhoiQuyenLoi` đặt", () => {
    const s = doc("components/public/suc-khoe/suc-khoe-trang.tsx");
    expect(dem(s, "<TaoTaiKhoanCta ")).toBe(1);
    expect(s).toContain('{v2 && vm.coKq && !vm.khongMoi && !moi ? <TaoTaiKhoanCta nguon="suc-khoe" coQua={false} /> : null}');
  });
  it("Tủ sách: mỗi nhánh của khối nhận tài liệu (đã ghi nhận · theo phiên · còn lại) đúng một lời mời", () => {
    const s = doc("components/public/tu-sach/v2/khoi-nhan-tai-lieu.tsx").replace(/\r/g, "");
    const nhanh = s.split(/\n {2,4}return \(\n/).slice(1);
    // 30/12/2026: nhánh cuối không còn phiếu số điện thoại; lời mời của khách là nút Google chung (`MoiVaoTuSach`), không thêm lời mời thứ hai.
    expect(nhanh.map((x) => [dem(x, "<TaoTaiKhoanCta "), dem(x, "<MoiVaoTuSach ")])).toEqual([[1, 0], [1, 0], [0, 1]]);
  });
  it("ba layout /disc /suc-khoe /tu-sach phát tín hiệu khách; layout hub thì không", () => {
    for (const d of ["disc", "suc-khoe", "tu-sach"]) expect(doc(`app/(public)/${d}/layout.tsx`)).toContain("<DanhDauKhachGocGiaDinh />");
    expect(doc("app/(public)/goc-gia-dinh/layout.tsx")).not.toContain("DanhDauKhachGocGiaDinh");
  });
  it("tệp CTA không dùng useEffect/fetch (không gọi mạng; tín hiệu đến từ máy chủ)", () => {
    const s = doc("components/public/goc-gia-dinh/tao-tai-khoan-cta.tsx");
    expect(s).not.toMatch(/useEffect|fetch\(|localStorage|sessionStorage/);
  });
});
