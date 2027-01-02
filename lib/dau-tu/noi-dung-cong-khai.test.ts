// Nội dung công khai (trang, thư) không được mang điều khoản thương vụ — các con số đó chỉ trao đổi trực tiếp.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { thuCamOn, thuMoiBaoMat, type HoSoThu } from "./thu-noi-dung";

const CAM = [/\d[\d.,]*\s*tỷ/i, /\d+\s*%\s*(cổ phần|equity|stake)/i, /\bVND\b|\bbillion\b/i, /định giá|valuation/i, /cổ tức|dividend/i, /niêm yết (năm )?20\d\d|mốc niêm yết|IPO\b/, /lần vốn|return multiple/i, /gọi vốn|funding round/i];
const h = (ngonNgu: "vi" | "en"): HoSoThu => ({ id: "1", hoTen: "A B", phone: "84900000000", email: "a@example.com", tinhTen: "Đà Nẵng", donVi: null, ngayGap: "2027-01-10", khungGio: "sang", hinhThuc: "truc-tiep", huongDongHanh: null, noiDung: null, ngonNgu });

describe("nội dung công khai không nêu điều khoản thương vụ", () => {
  const nguon = ["components/public/dau-tu/noi-dung.ts", "components/public/dau-tu/trang-dau-tu.tsx", "components/public/dau-tu/bieu-mau.tsx", "app/(public)/dau-tu/page.tsx"];
  it.each(nguon)("%s", (f) => {
    // Bỏ chú thích mã: chỉ soát chữ đến tay người đọc.
    const chu = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    for (const re of CAM) expect(chu.match(re)?.[0] ?? null).toBeNull();
  });
  it.each(["vi", "en"] as const)("thư cảm ơn và thư mời (%s)", (nn) => {
    const chu = [thuCamOn(h(nn)), thuMoiBaoMat(h(nn), "https://example.com/x", 7)].map((t) => `${t.subject}\n${t.text}`).join("\n");
    for (const re of CAM) expect(chu.match(re)?.[0] ?? null).toBeNull();
  });
});
