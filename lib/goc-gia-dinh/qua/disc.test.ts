/** [GGD-DISC-QUA-*] Bộ quà «Thế giới riêng của con»: đếm đúng thứ đã hứa; bản chia sẻ không chứa tên. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BO_QUA_DISC } from "./disc";
import { CAM_NANG, CAU_RAO_CAM_NANG, MAU_NHOM, THONG_DIEP_THE, THU_THACH, TINH_HUONG } from "./disc-noi-dung";
import { STICKER } from "./disc-sticker";
import { veHinhNen, veThe, type AnhVe, type ButVe } from "./disc-ve";
import { MON_QUA_DISC } from "@/components/public/goc-gia-dinh/qua/disc";
import { duLieuThe } from "@/components/public/goc-gia-dinh/qua/disc/the-suu-tam";
import { DUONG_DAN_ROBOT } from "@/components/public/disc/v2/robot";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";

const NHOM = ["D", "I", "S", "C"] as const;
const mon = (id: string) => BO_QUA_DISC.mon.find((m) => m.id === id)!;
const moiOCamNang = () => NHOM.flatMap((n) => TINH_HUONG.flatMap((t) => Object.values(CAM_NANG[n][t.id])));

describe("[GGD-DISC-QUA-01] cẩm nang: đủ 6 tình huống × 4 xu hướng, không lặp", () => {
  it("đúng sáu tình huống Owner nêu", () => {
    expect(TINH_HUONG.map((t) => t.id)).toEqual(["bai-kho", "mac-loi", "mat-tap-trung", "nhom-moi", "tu-lam", "khich-le"]);
    expect(mon("cam-nang").quyMo).toContain(`${TINH_HUONG.length} tình huống × ${NHOM.length} xu hướng`);
  });
  it("24 ô đủ ba phần, không câu nào dùng lại", () => {
    const moi = moiOCamNang();
    expect(moi).toHaveLength(72);
    for (const c of moi) expect(c.trim().length).toBeGreaterThan(15);
    expect(new Set(moi).size).toBe(moi.length);
  });
  it("lời rào nói rõ không phải lời/suy nghĩ thật; không ô nào khẳng định về đứa trẻ", () => {
    expect(CAU_RAO_CAM_NANG).toMatch(/KHÔNG phải lời nói hay suy nghĩ thật/);
    expect(moiOCamNang().join("\n")).not.toMatch(/con (là người|vốn|luôn luôn|không bao giờ)|thông minh|năng khiếu|\bIQ\b|rối loạn|tăng động/i);
  });
});

describe("[GGD-DISC-QUA-02] 14 thử thách đủ thông tin an toàn", () => {
  it("đúng 14, tên không trùng, mỗi cái có tuổi · thời lượng · vật liệu · cách làm · an toàn", () => {
    expect(THU_THACH).toHaveLength(14);
    expect(new Set(THU_THACH.map((t) => t.ten)).size).toBe(14);
    for (const t of THU_THACH) {
      expect(t.tuoi, t.ten).toMatch(/\d+–\d+ tuổi/);
      expect(t.thoiLuong, t.ten).toMatch(/\d.*phút/);
      expect(t.vatLieu.length, t.ten).toBeGreaterThan(5);
      expect(t.cachLam.length, t.ten).toBeGreaterThanOrEqual(3);
      expect(t.anToan.length, t.ten).toBeGreaterThan(20);
    }
    expect(mon("14-thu-thach").quyMo).toBe("14 thử thách, 7 trang A4");
  });
});

/** Context giả ghi lại mọi chữ được vẽ. */
function butGia() {
  const chu: string[] = [];
  const but = {
    fillStyle: "",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    fillRect: () => undefined,
    beginPath: () => undefined,
    arc: () => undefined,
    fill: () => undefined,
    drawImage: () => undefined,
    measureText: (s: string) => ({ width: s.length * 24 }),
    fillText: (s: string) => void chu.push(s),
  } as unknown as ButVe;
  return { but, chu };
}
const ANH = { width: 500, height: 600 } as unknown as AnhVe;

describe("[GGD-DISC-QUA-03] thẻ chia sẻ không chứa tên/tuổi/điểm", () => {
  it.each(NHOM)("thẻ %s mặc định: chỉ tên Robot, thông điệp, tên trang", (ma) => {
    const { but, chu } = butGia();
    const d = duLieuThe({ ma, nhanVat: `Robot ${ma}` });
    expect(Object.keys(d).sort()).toEqual(["mau", "nhanVat", "thongDiep"]);
    veThe(but, ANH, d);
    expect(chu.join(" ")).toBe(`Robot ${ma} ${THONG_DIEP_THE[ma]} Sata Robo · satarobo.vn`);
  });
  it("chỉ bản «có tên» mới vẽ tên; tên toàn khoảng trắng coi như không có", () => {
    const co = butGia();
    veThe(co.but, ANH, duLieuThe({ ma: "D", nhanVat: "R" }, "Bắp"));
    expect(co.chu).toContain("Thẻ của Bắp");
    expect(duLieuThe({ ma: "D", nhanVat: "R" }, "   ")).not.toHaveProperty("tenGoi");
  });
  it("hình nền chỉ có thông điệp và chữ ký thương hiệu", () => {
    const { but, chu } = butGia();
    veHinhNen(but, ANH, { thongDiep: THONG_DIEP_THE.S, mau: MAU_NHOM.S });
    expect(chu.join(" ")).toBe(`${THONG_DIEP_THE.S} Sata Robo · satarobo.vn`);
  });
  it("tên dài hết cỡ (24 chữ rộng) được hạ cỡ chữ cho vừa thẻ, không bị cắt hai mép", () => {
    // Context giả có bề rộng chữ TỈ LỆ VỚI CỠ CHỮ (W ≈ 0,95 em) để phép hạ cỡ có nghĩa.
    const { but } = butGia();
    const ve: { chu: string; rong: number }[] = [];
    const rongCua = (s: string) => s.length * Number(/(\d+)px/.exec(but.font)?.[1] ?? 0) * 0.95;
    but.measureText = ((s: string) => ({ width: rongCua(s) })) as ButVe["measureText"];
    but.fillText = ((s: string) => void ve.push({ chu: s, rong: rongCua(s) })) as ButVe["fillText"];
    veThe(but, ANH, duLieuThe({ ma: "D", nhanVat: "R" }, "W".repeat(24)));
    const dong = ve.find((d) => d.chu.startsWith("Thẻ của "))!;
    expect(dong.chu).toBe(`Thẻ của ${"W".repeat(24)}`);
    expect(dong.rong).toBeLessThanOrEqual(1080 - 120);
  });
});

describe("[GGD-DISC-QUA-04] catalog khớp thứ đang có", () => {
  it("năm món, mỗi món đều có renderer", () => {
    expect(BO_QUA_DISC.mon.map((m) => m.id)).toEqual(["ho-so-robot", "cam-nang", "the-suu-tam", "hinh-nen", "14-thu-thach"]);
    for (const m of BO_QUA_DISC.mon) expect(MON_QUA_DISC[m.id], m.id).toBeTypeOf("function");
  });
  it("sticker khai trong danh sách = tệp thật trong public/portal/sticker", () => {
    const that = readdirSync(join(process.cwd(), "public/portal/sticker")).filter((f) => f.endsWith(".webp"));
    expect(STICKER.map((s) => s.tep).sort()).toEqual(that.sort());
    expect(mon("hinh-nen").quyMo).toBe(`4 hình nền, ${that.length} sticker`);
  });
  it("ảnh Robot dùng cho canvas là tệp có thật; nội dung engine đã thay hết đại từ", () => {
    for (const n of NHOM) expect(existsSync(join(process.cwd(), "public", DUONG_DAN_ROBOT(n)))).toBe(true);
    expect(hoSoRobotChung()).toHaveLength(4);
    expect(JSON.stringify(hoSoRobotChung())).not.toMatch(/\{[Cc]huThe\}/);
  });
});

describe("[GGD-DISC-QUA-05] tờ quà không bị hiệu ứng của site làm trắng", () => {
  it("CSS giữ luật tắt animation + ép hiện <li>/tiêu đề (public/pub/fx.js ẩn <li> trong <article>; đo bằng PDF ngày 29/11)", () => {
    const css = readFileSync(join(process.cwd(), "app/(public)/pub-design/disc-v2.css"), "utf8");
    expect(css).toMatch(/\.page \.ggd-trang-in \*\{animation:none!important\}/);
    expect(css).toMatch(/\.page \.ggd-trang-in li,[^{]*\{opacity:1!important/);
  });
});

describe("[GGD-DISC-QUA-07] «14 thử thách» đọc được TRÊN MÀN HÌNH, không chỉ trên giấy", () => {
  // jsdom không dàn trang nên ghim đúng nguyên nhân đã đo bằng Chromium 30/11: thẻ `flex:1 1 0` + `overflow:hidden` trong khung KHÔNG có chiều cao
  // cố định co còn 16px (nội dung 340–513px bị giấu). Chia đều chiều cao chỉ được phép trong `@media print`.
  const css = readFileSync(join(process.cwd(), "app/(public)/pub-design/disc-qua.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const [manHinh, banIn] = [css.slice(0, css.indexOf("@media print")), css.slice(css.indexOf("@media print"))];
  it("ngoài bản in, thẻ cao theo nội dung", () => {
    expect(manHinh).toContain(":where(.page) .dq-tt{flex:0 0 auto;");
    expect(manHinh).not.toMatch(/\.dq-tt\{[^}]*flex:1 1 0/);
  });
  it("bản in vẫn chia đều chiều cao tờ giấy cho hai thử thách", () => {
    expect(banIn).toContain(".page .dq-tt{flex:1 1 0;min-height:0}");
  });
});

describe("[GGD-DISC-QUA-06] CSS in dùng chung của trang quà (đo bằng PDF 29/11)", () => {
  const css = readFileSync(join(process.cwd(), "app/(public)/pub-design/goc-gia-dinh-qua.css"), "utf8");
  const khoiHas = /@supports selector\(body:has\(a\)\)\{([\s\S]*?)\n {2}\}/.exec(css)?.[1] ?? "";
  it("nhánh ngoài vùng quà bị BỎ KHỎI bố cục (không chỉ ẩn) ⇒ món một trang không in thêm tờ trắng; luật chỉ bật khi trang có vùng quà", () => {
    expect(khoiHas).toContain("body:has(.ggd-vung-in) *:not(.ggd-vung-in):not(.ggd-vung-in *):not(:has(.ggd-vung-in)){display:none!important}");
    // mọi luật trong khối đều có phạm vi «đang có vùng quà»: CSS còn nằm lại sau khi đi sang trang khác không được làm trắng trang đó
    const boChon = [...khoiHas.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].map((m) => m[1]!.trim());
    expect(boChon.length).toBeGreaterThanOrEqual(3);
    for (const s of boChon) expect(s).toMatch(/:has\(\.ggd-vung-in\)/);
  });
  it("vùng quà bị ÉP hiện — CSS in của trang Sức khỏe (body * ẩn !important) còn nạp sau khi bấm Back không làm quà ra tờ trắng", () => {
    const sk = readFileSync(join(process.cwd(), "app/(public)/pub-design/suc-khoe-in.css"), "utf8");
    // 30/11: thủ phạm đã bị khoá phạm vi — ở trình duyệt có :has(), MỌI luật ẩn trong tệp đó chỉ áp khi trang đang có khối kết quả của nó (trang
    // quà không có khối nào). Trình duyệt không có :has() giữ luật cũ (khối dự phòng), kèm dòng ép hiện vùng quà.
    const khoiCu = /@supports not selector\(:has\(\*\)\) \{[\s\S]*?\n {2}\}/;
    expect(khoiCu.exec(sk)![0]).toContain(".ggd-vung-in, .ggd-vung-in * { visibility: visible !important; }");
    const luatAn = [...sk.replace(/\/\*[\s\S]*?\*\//g, "").replace(khoiCu, "").matchAll(/([^{};]+)\{[^{}]*(?:visibility:\s*hidden|display:\s*none)[^{}]*\}/g)].map((m) => m[1]!.trim());
    expect(luatAn.length).toBeGreaterThanOrEqual(4);
    for (const boChon of luatAn.flatMap((x) => x.split(/,\s*(?![^()]*\))/))) expect(boChon).toMatch(/^(body:has\((#sk-kq|\.sk2-kq|\.sk2-so #sk-kq)\)|#sk-kq |\.sk2-kq )/);
    // Lớp ép hiện ở CSS quà vẫn giữ làm lưới thứ hai.
    expect(khoiHas).toContain("body:has(.ggd-vung-in) .ggd-vung-in,body:has(.ggd-vung-in) .ggd-vung-in *{visibility:visible!important}");
  });
});
