// @vitest-environment jsdom
/**
 * [GGD-WOW-V*] Bốn lỗi Visual QA giao thêm: màn đầu /suc-khoe (WOW01), banner cookie gọn (V-01), số liệu BMI trẻ gập (V-03),
 * câu dẫn không lặp ở mọi câu (V-05).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { boDeChoKhach, type BoDeChoKhach } from "@/lib/disc/engine";
import { engineThat } from "@/lib/disc/engine-that";
import { MA_CONG_CU } from "@/lib/suc-khoe/cong-cu/adapter";
import { dienGiaiWho, type DienGiaiWho } from "@/lib/suc-khoe/cong-cu/who/dien-giai";
import { KhungTrangGocGiaDinh } from "@/components/public/goc-gia-dinh/khung-trang";
import { LamBaiV2 } from "@/components/public/disc/v2/lam-bai";
import { KhungWho } from "@/components/public/suc-khoe/v2/hinh-ket-qua";
import { NOI_DUNG } from "@/components/public/suc-khoe/v2/noi-dung";
import { TrangCongCu } from "@/components/public/suc-khoe/v2/trang-cong-cu";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => null }));

beforeEach(() => {
  const kho = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k), clear: () => kho.clear() },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("[GGD-WOW-V01] banner cookie bản gọn: chỉ CSS, chỉ ở trang có dấu Góc gia đình V2", () => {
  const dong = readFileSync(resolve(process.cwd(), "components/public/pub-design/phan-bo-sung.css"), "utf8").split(/\r?\n/);
  // Khối bản gọn: từ dòng `@media` đứng ngay trước luật đầu tiên của nó tới dấu `}` đóng khối.
  const luatDau = dong.findIndex((d) => d.trim().startsWith(".page:has([data-ggd-v2]) .pub-ck-in"));
  const dau = luatDau - 1;
  const cuoi = dong.indexOf("}", luatDau);
  const khoi = dong.slice(dau, cuoi + 1).join(" ");
  const luat = dong.slice(luatDau, cuoi);

  it("mọi luật của bản gọn bám dấu data-ggd-v2 (trang khác và cờ tắt y như cũ)", () => {
    expect(dong[dau]).toBe("@media (max-width:560px){");
    expect(luat.length).toBe(7);
    for (const d of luat) expect(d.trim().startsWith(".page:has([data-ggd-v2]) "), d).toBe(true);
    // Ngoài khối này không còn luật nào khác của banner bám dấu đó.
    expect([...dong.slice(0, dau), ...dong.slice(cuoi + 1)].join(" ")).not.toMatch(/data-ggd-v2\]\) \.pub-ck/);
  });

  it("không giấu chữ hay lựa chọn nào; ba nút cao ≥ 44px", () => {
    expect(khoi).not.toMatch(/display:\s*none|visibility:|opacity:|(?<![-a-z])height:\s*0|font-size:\s*0|line-clamp|text-overflow/);
    expect(khoi).toContain("min-height:44px");
  });

  it("dấu đó chỉ được gắn khi cờ V2 bật", () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    expect(render(<KhungTrangGocGiaDinh>x</KhungTrangGocGiaDinh>).container.querySelector("[data-ggd-v2]")).not.toBeNull();
    cleanup();
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    expect(render(<KhungTrangGocGiaDinh>x</KhungTrangGocGiaDinh>).container.querySelector("[data-ggd-v2]")).toBeNull();
  });
});

describe("[GGD-WOW-V05] câu dẫn chỉ ở câu đầu mỗi phần", () => {
  const NAM = 2026;
  const bo = (bacHoc: string, namSinh: number) => boDeChoKhach(engineThat, { vai: "HS", bacHoc, namSinh, namNay: NAM }) as BoDeChoKhach;
  const hien = (boDe: BoDeChoKhach, cau: number) => {
    cleanup();
    const r = render(<LamBaiV2 phan="HS" boDe={boDe} traLoi={{}} cau={cau} truoc={24} tong={44} onTraLoi={() => {}} onCau={() => {}} onXongPhan={() => {}} onLui={() => {}} />);
    return r.container.querySelector(".dq-dan")?.textContent ?? null;
  };

  it("câu dẫn là câu trọn (lời hướng dẫn) ⇒ chỉ câu đầu", () => {
    const b = bo("5", 2016);
    expect(b.cauDan).toBeTruthy();
    expect(b.cauDan!.endsWith("…")).toBe(false);
    expect(hien(b, 0)).toBe(b.cauDan);
    expect(hien(b, 1)).toBeNull();
    expect(hien(b, b.cauHoi.length - 1)).toBeNull();
  });

  it("câu dẫn bỏ lửng («Bé thường…») là nửa đầu của câu hỏi ⇒ câu nào cũng giữ", () => {
    const b = bo("MN", 2021);
    expect(b.cauDan!.endsWith("…")).toBe(true);
    expect(hien(b, 0)).toBe(b.cauDan);
    expect(hien(b, 3)).toBe(b.cauDan);
  });
});

describe("[GGD-WOW-V03] BMI / chiều cao theo tuổi: câu tóm tắt trước, số liệu gập", () => {
  const ve = (d: DienGiaiWho) => render(<KhungWho d={d} />).container;
  const ngoai = (c: HTMLElement) => {
    const ban = c.cloneNode(true) as HTMLElement;
    ban.querySelectorAll("details").forEach((x) => x.remove());
    return ban.textContent!;
  };
  const trong = (c: HTMLElement) => c.querySelector("details")!.textContent!;

  it.each([
    ["trong khoảng, có bảng nhãn", dienGiaiWho("bmi", "nu", 104, 17.6)!],
    ["có nhãn WHO", dienGiaiWho("bmi", "nu", 104, 24)!],
    ["tuổi chưa có bảng nhãn", dienGiaiWho("bmi", "nu", 40, 15.5)!],
    ["ngoài ±3 SD", dienGiaiWho("bmi", "nu", 104, 40)!],
  ])("%s: điểm z / SD / phân vị nằm trong «Chi tiết số liệu», câu tóm tắt ở ngoài", (_ten, d) => {
    const c = ve(d);
    expect(c.querySelector("details")!.open).toBe(false);
    expect(c.querySelector("summary")!.textContent).toBe("Chi tiết số liệu");
    expect(trong(c)).toContain("điểm z");
    expect(trong(c)).toContain("SD");
    const tom = c.querySelector(".sk2-who-tom")!;
    expect(tom.closest("details")).toBeNull();
    expect(c.querySelector("details")!.compareDocumentPosition(tom) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(ngoai(c)).not.toMatch(/Thang điểm z|phân vị \d|Nói dễ hiểu/);
    expect(ngoai(c)).toContain("hỏi bác sĩ");
  });

  it("ngoài ±3 SD: lời dặn đi khám KHÔNG bị gập", () => {
    const d = dienGiaiWho("bmi", "nu", 104, 40)!;
    expect(d.phanVi).toBeNull();
    expect(ngoai(ve(d))).toContain("nên mang số đo đến bác sĩ");
  });
});

describe("[GGD-WOW-V08] W2-08: mở bằng câu dễ hiểu; tiếng Anh, điểm z, SD nằm trong «Chi tiết số liệu»", () => {
  const ve = (d: DienGiaiWho) => render(<KhungWho d={d} soDo="BMI 99 kg/m²" />).container;
  const ngoai = (c: HTMLElement) => {
    const ban = c.cloneNode(true) as HTMLElement;
    ban.querySelectorAll("details, .sk2-nguon").forEach((x) => x.remove());
    return ban.textContent!;
  };
  const dauTien = (c: HTMLElement) => c.querySelector(".sk2-who h3")!.nextElementSibling!;
  const THUAT_NGU = /SD|điểm z|Điểm z|Obesity|Overweight|Thinness|stunting|WHO — BMI-for-age|BMI thô/;

  const CA = {
    beoPhi: () => dienGiaiWho("bmi", "nu", 104, 24)!,
    trongKhoang: () => dienGiaiWho("bmi", "nu", 104, 15.9)!,
    beoPhiNgoai3: () => dienGiaiWho("bmi", "nu", 104, 40)!,
    thapNgoai3Lon: () => dienGiaiWho("cao", "nam", 116, 100)!,
    thapCoi: () => dienGiaiWho("cao", "nam", 40, 85)!,
    caoThuongNho: () => dienGiaiWho("cao", "nam", 40, 98)!,
  };

  it("bảng ca đúng nhánh (không đo vào chỗ trống)", () => {
    expect(CA.beoPhi().nhan?.tiengViet).toBe("béo phì");
    expect(CA.trongKhoang().nhan).toBeNull();
    expect(CA.beoPhiNgoai3().phanVi).toBeNull();
    expect([CA.thapNgoai3Lon().nhan, CA.thapNgoai3Lon().phanVi]).toEqual([null, null]);
    expect(CA.thapCoi().nhan?.tiengViet).toBe("thấp còi");
    expect([CA.caoThuongNho().nhan, CA.caoThuongNho().coBangNhan]).toEqual([null, true]);
  });

  it.each(Object.keys(CA) as (keyof typeof CA)[])("%s: ngoài phần gập không có thuật ngữ hay chữ tiếng Anh", (ten) => {
    expect(ngoai(ve(CA[ten]()))).not.toMatch(THUAT_NGU);
  });

  it("có nhãn: câu kết luận đứng ĐẦU, trích nguyên văn + liên kết nguồn còn trong phần gập", () => {
    const d = CA.beoPhi();
    const c = ve(d);
    expect(dauTien(c).textContent).toMatch(/^Theo quy ước của WHO, mức này thuộc nhóm béo phì\./);
    const gap = c.querySelector("details")!;
    expect(gap.textContent).toContain(d.nhan!.nguyenVan);
    expect(gap.querySelector(`a[href="${d.nhan!.nguonUrl}"]`)).not.toBeNull();
    // Số đo đi SAU kết luận.
    expect(dauTien(c).compareDocumentPosition(c.querySelector(".sk2-who > .sk2-who-so")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("trong khoảng: mở bằng câu kết luận; câu «trong 100 trẻ» (phân vị) vẫn nằm trong phần gập như V-03 đã chốt", () => {
    const d = CA.trongKhoang();
    const c = ve(d);
    expect(dauTien(c).textContent).toBe("Mức này không thuộc nhóm thừa cân, béo phì hay gầy mà trang WHO nêu.");
    expect(c.querySelector("details")!.textContent).toContain(`Nói dễ hiểu: trong 100 trẻ cùng tuổi, cùng giới theo bảng tham chiếu, khoảng ${d.phanVi} trẻ có chỉ số thấp hơn.`);
    expect(ngoai(c)).not.toContain("trong 100 trẻ");
    expect(ngoai(c)).not.toContain("Trong 100 trẻ");
  });

  it("bé thấp ngoài khoảng, chưa có bảng nhãn: khối nổi bật đứng đầu bằng CHỮ SẴN CÓ — không tự đặt nhãn", () => {
    const c = ve(CA.thapNgoai3Lon());
    expect(dauTien(c).className).toBe("sk2-who-canh");
    expect(dauTien(c).querySelector("b")!.textContent).toBe("nên mang số đo đến bác sĩ");
    expect(c.textContent).not.toMatch(/thấp còi|rất thấp|suy dinh dưỡng/i);
    expect(c.querySelector("details")!.textContent).toContain("±3 SD");
  });

  it("chiều cao bé nhỏ trong mức: câu dễ hiểu ở ngoài, câu có mốc SD ở trong", () => {
    const c = ve(CA.caoThuongNho());
    expect(ngoai(c)).toContain("Mức này không thấp hơn mốc mà WHO dùng để định nghĩa thấp còi.");
    expect(c.querySelector("details")!.textContent).toContain("mốc −2 SD");
  });
});

describe("[GGD-WOW-V0] màn đầu /suc-khoe là lời mời, không phải danh sách cài đặt", () => {
  it("tiêu đề theo Figma, nói rõ sẽ nhận gì; sáu công cụ, mỗi ô mở đầu bằng một câu hỏi", () => {
    const { container } = render(<TrangCongCu boQua={null} coWho />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cùng con lớn lên khỏe mạnh");
    // [Owner 19/12/2026] Bìa không còn sticker Robot (cũng không ảnh người chưa xác nhận quyền): thẻ «Bảng của cả nhà», số liệu minh họa.
    expect(container.querySelector(".skv-anh img")).toBeNull();
    expect(container.querySelector(".skv-anh .skv-bcn")!.textContent).toContain("Số liệu minh họa");
    expect(container.textContent).toContain("Kết quả tham khảo");
    expect(container.textContent).toContain("không cần đăng nhập, tên hay số điện thoại");
    // Không có lời mời quà thì không nhắc chuyện nhận quà (vế còn lại ở [GGD-W2-11]).
    expect(container.textContent).not.toContain("nhận quà");
    const o = Array.from(container.querySelectorAll(".skv-ds button"));
    expect(o).toHaveLength(6);
    // Thứ tự theo hai nhóm của Figma: bốn công cụ không cần số đo, rồi chiều cao, cân nặng.
    const thuTu = ["giac-ngu", "man-hinh", "van-dong", "dinh-duong", "chieu-cao", "bmi"] as const;
    expect([...thuTu].sort()).toEqual([...MA_CONG_CU].sort());
    const thay = o.map((b) => [b.querySelector("span")!.textContent!.split(" · ")[0], b.querySelector("b")!.textContent]);
    expect(thay).toEqual(thuTu.map((m) => [NOI_DUNG[m].ten, NOI_DUNG[m].cauHoi]));
  });

  it("[GGD-W2-11] có lời mời quà ⇒ câu đầu trang nói trước là nhận quà mới cần số điện thoại (khai báo dữ liệu, KHÔNG ẩn theo Owner 05/12)", () => {
    const { container } = render(<TrangCongCu boQua={{ nguon: "suc-khoe", ten: "b", moTa: "m", phienBan: "1", mon: [] }} coWho />);
    expect(container.querySelector(".skv-camket")!.textContent).toBe("Xem kết quả không cần đăng nhập, tên hay số điện thoại. Chỉ khi nhận quà mới cần số điện thoại.");
    // Ba câu cam kết cũ nay là hai dòng liền nhau của CÙNG danh sách ở đầu trang, đúng từng chữ, đúng thứ tự.
    expect(Array.from(container.querySelectorAll(".skv-cam li"), (li) => li.textContent).slice(0, 2)).toEqual([
      "Xem kết quả không cần đăng nhập, tên hay số điện thoại. Chỉ khi nhận quà mới cần số điện thoại.",
      "Câu trả lời và số đo không gửi đi đâu.",
    ]);
  });

  it("câu mời chỉ là câu HỎI: không con số, không ngưỡng, không khẳng định y khoa", () => {
    for (const m of MA_CONG_CU) {
      expect(NOI_DUNG[m].cauHoi, m).toMatch(/^[^.!\d%]+\?$/);
      expect(NOI_DUNG[m].cauHoi, m).not.toMatch(/bệnh|béo|còi|suy dinh dưỡng|nguy cơ|điều trị/i);
    }
  });

  it("bấm một ô là vào đúng công cụ", () => {
    render(<TrangCongCu boQua={null} coWho />);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(NOI_DUNG["van-dong"].cauHoi.replace("?", "\\?")) }));
    // Tiêu đề trang công cụ (Figma) là câu hỏi của chính công cụ vừa chọn; tên công cụ đứng ngay trên.
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(NOI_DUNG["van-dong"].cauHoi);
    expect(document.querySelector(".skv-cc-dau > p")!.textContent).toBe("Vận động");
  });
});
