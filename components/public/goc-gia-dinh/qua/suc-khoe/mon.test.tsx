// @vitest-environment jsdom
/** [GGD-SK-*] Bộ quà «Con lớn lên mỗi ngày»: đúng số lượng đã hứa, đủ trường, thước đúng tỉ lệ, khuyến nghị nào cũng có nguồn. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { BO_QUA_SUC_KHOE, DONG_TU_THEM, THOI_QUEN_MAU } from "@/lib/goc-gia-dinh/qua/suc-khoe";
import { CAM_NANG, DONG_CHO_MO_NGUON, NGUON_CAM_NANG } from "@/lib/goc-gia-dinh/qua/suc-khoe-cam-nang";
import { LICH_30_NGAY, NHOM_HOAT_DONG, THE_HOAT_DONG } from "@/lib/goc-gia-dinh/qua/suc-khoe-hoat-dong";
import { CAO_MM, cacToThuoc, CUOI_CM, DAU_CM, DOAN_MOI_TO_CM, LE_MM, RONG_MM, THUOC_KIEM_MM } from "@/lib/goc-gia-dinh/qua/suc-khoe-thuoc-do";
import { CHU_THUOC_IN_O_CONG } from "./mo-trong-cong-suc-khoe";
import { MON_QUA_SUC_KHOE } from "./index";

afterEach(cleanup);
const khacNhau = (ds: string[]) => new Set(ds.map((s) => s.trim().toLowerCase())).size === ds.length;

describe("[GGD-SK-01] mọi món đang bật dựng được, có trang A4, có sticker chính thức hoặc hình thước", () => {
  it.each(BO_QUA_SUC_KHOE.mon.filter((m) => m.bat).map((m) => [m.id, m] as const))("%s", (id, mon) => {
    const R = MON_QUA_SUC_KHOE[id]!;
    const { container } = render(<R mon={mon} />);
    expect(container.querySelectorAll(".ggd-trang-in").length).toBeGreaterThan(0);
    for (const img of container.querySelectorAll("img")) expect(img.getAttribute("src")).toMatch(/^(\/portal\/sticker\/[a-z-]+\.webp|\/brand\/logo-satarobo-tron\.png)$/);
    expect(container.textContent).not.toMatch(/lorem|sắp có|TODO/i);
  });
});

describe("[GGD-SK-02] lịch 30 ngày", () => {
  it("đúng 30 mục, ngày 1..30, tên và việc làm không trùng, đủ sáu nhóm", () => {
    expect(LICH_30_NGAY).toHaveLength(30);
    expect(LICH_30_NGAY.map((m) => m.ngay)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(khacNhau(LICH_30_NGAY.map((m) => m.ten))).toBe(true);
    expect(khacNhau(LICH_30_NGAY.map((m) => m.lam))).toBe(true);
    for (const n of NHOM_HOAT_DONG) expect(LICH_30_NGAY.filter((m) => m.nhom === n).length, n).toBeGreaterThanOrEqual(4);
  });
  it("trang in dựng đủ 30 dòng", () => {
    const R = MON_QUA_SUC_KHOE["lich-30-ngay"]!;
    expect(render(<R mon={BO_QUA_SUC_KHOE.mon[1]!} />).container.querySelectorAll(".skq-lich li")).toHaveLength(30);
  });
});

describe("[GGD-SK-05] bảng thói quen", () => {
  it("đủ dòng việc gợi ý + dòng tự thêm, mỗi dòng 7 ô trống, không chấm điểm", () => {
    const R = MON_QUA_SUC_KHOE["bang-thoi-quen"]!;
    const { container } = render(<R mon={BO_QUA_SUC_KHOE.mon[0]!} />);
    const dong = [...container.querySelectorAll('.skq-bang [role="row"]')].slice(1);
    expect(dong).toHaveLength(THOI_QUEN_MAU.length + DONG_TU_THEM);
    for (const d of dong) expect([...d.querySelectorAll('[role="cell"]')].map((c) => c.textContent)).toEqual(Array(7).fill(""));
    expect(container.textContent).not.toMatch(/điểm số|xếp hạng|\/100/);
  });
});

describe("[GGD-SK-03] bộ thẻ: thẻ nào cũng đủ trường", () => {
  it.each(THE_HOAT_DONG.map((t) => [t.ten, t] as const))("%s", (_ten, t) => {
    expect(t.tuoi).toMatch(/\d+–\d+ tuổi/);
    expect(t.phut).toMatch(/\d+ phút/);
    expect(t.vatLieu.length).toBeGreaterThan(3);
    expect(t.buoc.length).toBeGreaterThanOrEqual(3);
    expect(t.anToan.length).toBeGreaterThan(20);
  });
  it("số thẻ khớp lời hứa, không trùng", () => {
    expect(BO_QUA_SUC_KHOE.mon[2]!.quyMo).toBe(`${THE_HOAT_DONG.length} thẻ`);
    expect(khacNhau(THE_HOAT_DONG.map((t) => t.ten))).toBe(true);
  });
  it("thẻ dùng vật sắc, nhiệt hoặc vật nhỏ thì lưu ý có nhắc người lớn", () => {
    for (const t of THE_HOAT_DONG.filter((x) => /kéo|dao|xu|hạt|bóng bay/i.test(x.vatLieu))) expect(t.anToan, t.ten).toMatch(/người lớn/i);
  });
});

describe("[GGD-SK-04] thước đo đúng tỉ lệ (1 đơn vị SVG = 1 mm)", () => {
  const to = cacToThuoc();
  it("phủ liền từ 50 đến 170 cm; tờ sau bắt đầu đúng vạch cuối tờ trước", () => {
    expect(to[0]!.tuCm).toBe(DAU_CM);
    expect(to.at(-1)!.denCm).toBe(CUOI_CM);
    to.slice(1).forEach((t, i) => expect(t.tuCm).toBe(to[i]!.denCm));
    expect(BO_QUA_SUC_KHOE.mon[3]!.quyMo).toBe(`${to.length} tờ thước, từ 50 đến 170 cm`);
  });
  it("mỗi mm một vạch, cách nhau đúng 1 mm; đoạn đo dài đúng 200 mm; nằm trong hình", () => {
    for (const t of to) {
      expect(t.vach).toHaveLength((t.denCm - t.tuCm) * 10 + 1);
      t.vach.slice(1).forEach((v, i) => expect(t.vach[i]!.y - v.y).toBe(1));
      expect(t.vach[0]!.y).toBe(CAO_MM - LE_MM);
      expect(t.vach[0]!.y - t.vach.at(-1)!.y).toBe(DOAN_MOI_TO_CM * 10);
      expect(t.vach.at(-1)!.y).toBe(LE_MM);
    }
  });
  it("vừa vùng in A4 (186 × 273 mm, còn chỗ cho thước kiểm)", () => {
    expect(RONG_MM).toBeLessThanOrEqual(186);
    expect(THUOC_KIEM_MM + 2).toBeLessThanOrEqual(186);
    expect(CAO_MM + 25).toBeLessThanOrEqual(273);
  });
  it("Public chỉ XEM: các tờ thước vẫn khai mm khớp viewBox, nhưng KHÔNG còn hướng dẫn in/dán, KHÔNG còn thước kiểm; cảnh báo y tế còn", () => {
    const R = MON_QUA_SUC_KHOE["thuoc-do"]!;
    const { container } = render(<R mon={BO_QUA_SUC_KHOE.mon[3]!} />);
    const thuoc = container.querySelectorAll(`svg[viewBox="0 0 ${RONG_MM} ${CAO_MM}"]`);
    expect(thuoc).toHaveLength(to.length);
    for (const s of thuoc) {
      expect(s.getAttribute("width")).toBe(`${RONG_MM}mm`);
      expect(s.getAttribute("height")).toBe(`${CAO_MM}mm`);
    }
    expect(container.querySelectorAll('svg[aria-label="Thước kiểm 10 cm"]')).toHaveLength(0);
    expect(container.querySelectorAll(".skq-kiem, .skq-buoc")).toHaveLength(0);
    const chu = (container.textContent ?? "").replace(CHU_THUOC_IN_O_CONG, ""); // câu duy nhất được phép nhắc «in»: «in ở Cổng phụ huynh»
    expect(chu).not.toMatch(/(?<![\p{L}])in(?![\p{L}])/iu); // không còn từ «in» (in thử, hộp in, In ở tỉ lệ…)
    expect(chu).not.toMatch(/100%|Fit to page|Vừa trang|thước kiểm|dán băng dính|Kích thước thực/i);
    expect(chu).toContain("không thay cho đo y tế");
    expect(chu).toContain("Muốn biết chiều cao chính xác, đo tại cơ sở y tế.");
  });
  it("Public hiện khối «Mở trong Cổng PH» với đúng một câu nói thật", () => {
    const R = MON_QUA_SUC_KHOE["thuoc-do"]!;
    render(<R mon={BO_QUA_SUC_KHOE.mon[3]!} />);
    expect(screen.getByTestId("suc-khoe-mo-trong-cong").textContent).toContain("Tờ thước đo chiều cao in ở Cổng phụ huynh.");
  });
});

describe("[GGD-SK-CN] cẩm nang", () => {
  it("mỗi khuyến nghị trỏ tới một nguồn who.int hoặc PubMed Central; nguồn nào khai cũng được dùng", () => {
    const dung = new Set<string>();
    for (const nhom of CAM_NANG) {
      expect(nhom.khuyen.length).toBeGreaterThanOrEqual(3);
      for (const k of nhom.khuyen) {
        expect(NGUON_CAM_NANG[k.nguon].url).toMatch(/^https:\/\/(www\.who\.int|pmc\.ncbi\.nlm\.nih\.gov)\//);
        dung.add(k.nguon);
      }
    }
    expect([...dung].sort()).toEqual(Object.keys(NGUON_CAM_NANG).sort());
  });
  it("dòng chờ mở nguồn không lọt vào cẩm nang, và nguồn chưa mở được không nằm trong danh sách nguồn", () => {
    const dangHien = CAM_NANG.flatMap((n) => n.khuyen.map((k) => k.noiDung)).join("\n");
    for (const d of DONG_CHO_MO_NGUON) {
      expect(dangHien).not.toContain(d.noiDung);
      expect(Object.values(NGUON_CAM_NANG).map((n) => n.url as string)).not.toContain(d.nguonUrl);
    }
    expect(dangHien).not.toMatch(/rau và trái cây|bú mẹ|đường tự do/i);
  });
});
