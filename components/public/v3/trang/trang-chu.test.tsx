// PS-v3 — trang CHỦ V3: cấu hình vùng, dữ liệu thật qua binding, trạng thái rỗng, ranh giới nối cờ.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/public/home/home-loader", () => ({ layGiaTrangChu: vi.fn() }));

import { NOI_DUNG_KHOA } from "@/components/public/khoa-hoc/noi-dung-khoa";
import { BO_ROBOT, chuoiGiaThe, dungCauHoi, dungGiaTrangChu } from "@/components/public/home/home-thuan";
import { dungBoRobot, dungHoiDap, dungKhoaTheoLop, dungLienHe } from "@/lib/public-site/bindings/trang-chu";
import { DungTrang, type BangNapBinding } from "../dung-trang";
import { NAP_TRANG_CHU } from "./nap-trang-chu";
import { trangTrangChu } from "./trang-chu";

const GOC = process.cwd();
const doc = (p: string) => readFileSync(resolve(GOC, p), "utf8").replace(/\r\n/g, "\n");
const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const napVoiGia = (gia: ReturnType<typeof dungGiaTrangChu>): BangNapBinding => ({
  "trang-chu.khoa-theo-lop": async () => dungKhoaTheoLop(chuoiGiaThe(gia), NOI_DUNG_KHOA),
  "trang-chu.bo-robot": async () => dungBoRobot(BO_ROBOT),
  "trang-chu.hoi-dap": async () => dungHoiDap(dungCauHoi(gia), BO_ROBOT),
  "trang-chu.co-so": async () => dungLienHe("T3 - CN: 8:00 - 21:00"),
  // Hero chưa có cấu hình admin ⇒ cấu hình gốc (Owner 10/12).
  "trang-chu.hero-cau-hinh": async () => null,
});
const CO_GIA = dungGiaTrangChu([{ slug: "sata3", price: 10_560_000, isPublished: true }]);
const ve = async (nap: BangNapBinding) => renderToStaticMarkup(<>{await DungTrang({ trang: trangTrangChu, nap })}</>);

describe("[PUB3-TC-01] cấu hình trang chủ", () => {
  it("[PUB3-TC-01a] đúng mười một khối theo thứ tự khung Figma (khối cuối là popup), khoá `pub.trang-chu.<tên>`; trang khoá `trang-chu`, route `/`", () => {
    expect(trangTrangChu).toMatchObject({ key: "trang-chu", route: "/" });
    expect(trangTrangChu.zones.main.map((m) => m.khoi.key)).toEqual([
      "pub.trang-chu.hero",
      "pub.trang-chu.loi-hua",
      "pub.trang-chu.chon-khoa",
      "pub.trang-chu.bat-dau",
      "pub.trang-chu.trong-buoi-hoc",
      "pub.trang-chu.robot",
      "pub.trang-chu.thi-dau",
      "pub.trang-chu.cam-ket",
      "pub.trang-chu.hoi-dap",
      "pub.trang-chu.dang-ky",
      "pub.trang-chu.popup",
    ]);
  });

  it("[PUB3-TC-01b] mọi khoá binding mà khối khai đều có loader trong NAP_TRANG_CHU (thiếu ⇒ DungTrang ném)", () => {
    const can = new Set(trangTrangChu.zones.main.flatMap((m) => m.khoi.bindings));
    expect([...can].sort()).toEqual(["trang-chu.bo-robot", "trang-chu.co-so", "trang-chu.hero-cau-hinh", "trang-chu.hoi-dap", "trang-chu.khoa-theo-lop"]);
    for (const k of can) expect(Object.hasOwn(NAP_TRANG_CHU, k), k).toBe(true);
  });

  it("[PUB3-TC-01c] khối form lead + popup khoá cứng (locked); không khối nào yêu cầu cờ (cây khối không đọc cờ — GGD-KC-05)", () => {
    expect(trangTrangChu.zones.main.filter((m) => m.khoi.locked).map((m) => m.khoi.key)).toEqual(["pub.trang-chu.dang-ky", "pub.trang-chu.popup"]);
    expect(trangTrangChu.zones.main.every((m) => m.khoi.yeuCau === null)).toBe(true);
  });
});

describe("[PUB3-TC-02] vẽ trang với dữ liệu thật", () => {
  it("[PUB3-TC-02a] đúng MỘT h1 (SEO), dấu hero ảnh cho khung trong suốt, gốc `data-pub3=\"trang-chu\"`, bảy mốc neo/mục chính", async () => {
    const html = await ve(napVoiGia(CO_GIA));
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain('data-pub3="trang-chu"');
    expect(html).toContain("data-pub3-hero-anh");
    for (const id of ["chon-khoa", "trong-90-phut", "robot", "hoi-dap", "dang-ky-hoc-thu"]) expect(html, id).toContain(`id="${id}"`);
    expect(html).toContain("SATA ROBO –");
  });

  it("[PUB3-TC-02b] có giá ⇒ in đúng giá thật; tab Lớp 6–7 / Lớp 8 không có nguồn giá ⇒ «Liên hệ trung tâm», không số", async () => {
    const html = await ve(napVoiGia(CO_GIA));
    expect(html).toContain("880.000đ");
    expect(html).toContain("Liên hệ trung tâm");
  });

  it("[PUB3-TC-02c] KHÔNG có giá (DB lỗi / học phí ẩn) ⇒ trang vẫn vẽ đủ, không số tiền nào lọt ra", async () => {
    const html = await ve(napVoiGia(dungGiaTrangChu([])));
    expect(html).not.toMatch(/\d{1,3}\.\d{3}đ/);
    expect(html).toContain("Liên hệ trung tâm");
    expect(html.match(/role="tabpanel"/g)).toHaveLength(9); // 6 khoá + 3 bộ robot
  });

  it("[PUB3-TC-02d] hỏi đáp: sáu `<details>`, câu đầu mở sẵn; khối đăng ký vẽ form lead V3 (honeypot + ô đồng ý BCT + id f-*), cơ sở + SĐT từ lib/locations", async () => {
    const html = await ve(napVoiGia(CO_GIA));
    expect(html.match(/<details/g)).toHaveLength(6);
    expect(html.match(/<details[^>]*open/g)).toHaveLength(1);
    expect(html).toContain('id="f-con"');
    expect(html).toContain('name="website"');
    expect(html).toContain('id="f-ok"');
    expect(html).toContain("Tôi đã đọc và đồng ý với ");
    expect(html).toContain("211 Nguyễn Hữu Thọ, Đà Nẵng");
    expect(html).toContain("114 Hoàng Diệu, Đà Nẵng");
    expect(html).toContain("0837.312.860");
  });

  it("[PUB3-TC-02e] tab: HTML đầu tiên có tab 0 mở, các bảng khác `hidden` (không nháy); ba nút «Alpha / Beta / Intel Set»", async () => {
    const html = await ve(napVoiGia(CO_GIA));
    expect(html).toContain('aria-selected="true"');
    expect(html.match(/role="tabpanel"[^>]*hidden/g)).toHaveLength(7);
    for (const t of ["Alpha Set", "Beta Set", "Intel Set", "Lớp 1–2", "Luyện thi"]) expect(html, t).toContain(`>${t}</button>`);
  });

  it("[PUB3-TC-02f] mọi lời mời học thử đi qua `/lien-he?free-trial=true` (OD-06 ẩn được bằng CSS cũ)", async () => {
    const html = await ve(napVoiGia(CO_GIA));
    const moi = [...html.matchAll(/href="(\/lien-he[^"]*)"/g)].map((m) => m[1]);
    expect(moi.length).toBeGreaterThanOrEqual(5);
    expect(new Set(moi)).toEqual(new Set(["/lien-he?free-trial=true"]));
  });

  it("[PUB3-TC-02g] không ảnh ngoài kho: mọi ảnh là /_next/image?url=%2Fpub%2F… hoặc /pub/… (không dùng URL Figma)", async () => {
    const html = await ve(napVoiGia(CO_GIA));
    expect(html).not.toMatch(/figma\.com/);
    const nguon = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => decodeURIComponent(m[1]!));
    expect(nguon.length).toBeGreaterThan(20);
    for (const s of nguon) expect(s, s).toMatch(/\/pub\//);
  });
});

describe("[PUB3-TC-03] nối vào page.tsx", () => {
  const s = boChuThich(doc("app/(public)/page.tsx"));

  it("[PUB3-TC-03a] đúng một lời gọi daChuyenV3(\"trang-chu\", danhSachRouteV3()); revalidate 60 giữ nguyên; metadata + JSON-LD không rẽ nhánh theo cờ", () => {
    expect(s.match(/daChuyenV3\s*\(/g)).toHaveLength(1);
    expect(s).toContain('daChuyenV3("trang-chu", danhSachRouteV3())');
    expect(s).toMatch(/export const revalidate = 60;/);
    const metadata = s.slice(s.indexOf("export const metadata"), s.indexOf("export const revalidate"));
    expect(metadata).not.toMatch(/\bv3\b|daChuyenV3/);
    expect(s.match(/jsonLdScript\(/g)).toHaveLength(2);
    expect(s).not.toMatch(/\b(cookies|headers|connection)\s*\(|searchParams|force-dynamic/);
  });

  it("[PUB3-TC-03b] cờ TẮT ⇒ nhánh V2 giữ đúng thứ tự cũ (Hero, lối vào quà, khối Góc gia đình, rồi tám mục) và không đổi dữ liệu nạp", () => {
    const i = (t: string) => s.indexOf(t);
    expect(i("<Hero ")).toBeGreaterThan(-1);
    expect(i("<Hero ")).toBeLessThan(i("<LoiVaoQuaTrangTinh"));
    expect(i("<LoiVaoQuaTrangTinh")).toBeLessThan(i("<KhoiGocGiaDinhTrangChu"));
    expect(i("<KhoiGocGiaDinhTrangChu")).toBeLessThan(i("<KhoaHocSection"));
    expect(i("<KhoaHocSection")).toBeLessThan(i("<RobotTuLap"));
    expect(i("<FaqSection")).toBeLessThan(i('<LienHeForm variant="home"'));
    expect(s).toContain('await Promise.all([layGiaTrangChu(), getTestimonials("home")])');
  });

  it("[PUB3-TC-03c] cờ BẬT ⇒ không nạp dữ liệu của thân V2 (giá + phản hồi chỉ nạp khi `!v3`, vẫn song song)", () => {
    expect(s).toMatch(/const v2 = v3 \? null : await Promise\.all\(\[layGiaTrangChu\(\), getTestimonials\("home"\)\]\)/);
  });

  it("[PUB3-TC-03d] cây khối + cấu hình trang + binding không đọc cờ / env / DB", () => {
    for (const f of ["components/public/v3/trang/trang-chu.ts", "components/public/v3/trang/nap-trang-chu.ts", "lib/public-site/bindings/trang-chu.ts"]) {
      expect(boChuThich(doc(f)), f).not.toMatch(/process\.env|@\/lib\/flags|@\/lib\/db|danhSachRouteV3|isPublicV3KhungEnabled|isGocGiaDinhV2Enabled/);
    }
  });
});

describe("[PUB3-TC-04] câu nghiệp vụ chỉ có trong Figma bị ẩn sau hằng số TẮT (chờ Owner xác nhận); câu V2 đang hiển thị thì giữ", () => {
  const nguon = boChuThich(doc("components/public/v3/trang/trang-chu.ts"));
  const props = JSON.stringify(trangTrangChu.zones.main.map((m) => m.props));

  it("[PUB3-TC-04a] hai hằng TẮT; nội dung trang KHÔNG chứa «anh chị em» / «hợp đồng»; vẫn có «hỗ trợ trả góp» đúng phạm vi khoá 48 buổi", () => {
    expect(nguon).toMatch(/const HIEN_UU_DAI_ANH_CHI_EM = false;/);
    expect(nguon).toMatch(/const HIEN_CAM_KET_TRONG_HOP_DONG = false;/);
    expect(props).not.toMatch(/anh chị em|hợp đồng/i);
    expect(props).toContain("Khoá 48 buổi hỗ trợ trả góp theo tháng.");
  });

  it("[PUB3-TC-04b] dẫn chứng V2 còn đúng: câu «hỗ trợ trả góp» CÓ trong tệp V2 đang hiển thị; hai câu kia KHÔNG có ở đúng dạng Figma", () => {
    // Nguồn dữ liệu khoá học nằm ở `lib/khoa-hoc/khoa-hoc-thuan.ts` (PUB3-SITE-02b); tệp cũ trong `components/` chỉ còn re-export.
    expect(doc("lib/khoa-hoc/khoa-hoc-thuan.ts")).toContain("hỗ trợ trả góp");
    expect(doc("lib/khoa-hoc/noi-dung-khoa.ts")).toContain("hỗ trợ trả góp theo tháng");
    const v2 = ["components/public/home/khoa-hoc.tsx", "components/public/home/buoi-hoc-cam-ket.tsx", "components/public/home/home-thuan.ts", "components/public/home/faq.tsx"].map(doc).join("\n");
    expect(v2).not.toMatch(/giảm học phí cho anh chị em ruột|được ghi trong hợp đồng học/);
  });

  it("[PUB3-TC-04c] bật hằng ⇒ câu xuất hiện (cơ chế ẩn/hiện thật sự nằm ở hằng, không phải bị xoá khỏi mã)", () => {
    expect(nguon).toContain('HIEN_UU_DAI_ANH_CHI_EM ? "Giảm học phí cho anh chị em ruột." : ""');
    expect(nguon).toContain('HIEN_CAM_KET_TRONG_HOP_DONG ? "Các cam kết này được ghi trong hợp đồng học." : ""');
  });
});
