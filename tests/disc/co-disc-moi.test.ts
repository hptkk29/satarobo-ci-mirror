/**
 * [DISC-MOI-CO-*] Lưới quét NGUỒN cho cờ riêng DISC MỚI (`DISC_MOI_ENABLED`, W15 — lệnh Owner 06/12).
 *
 *  01 mọi route của luồng DISC MỚI gọi `isDiscMoiEnabled()` và rẽ 404 TRƯỚC mọi việc có tác dụng phụ (cổng V2 KHÔNG thay được);
 *  02 `isGocGiaDinhV2Enabled` dưới `app/api/disc` + `app/(public)/disc` chỉ còn ở chỗ được phép, mỗi chỗ có lý do (quà = nghiệp vụ V2; CSRF luu);
 *  03 danh sách tệp đọc `isDiscMoiEnabled` là danh sách ĐÓNG: thêm nơi đọc mới ⇒ ĐỎ, buộc người thêm khai lý do ở đây;
 *     tệp dưới `app/` đọc cờ phải là `route.ts` hoặc trang `force-dynamic` (không ISR/tĩnh nào bake cờ vào bản dựng);
 *  04 cờ gửi thư `DISC_EMAIL_SEND_ENABLED` (W15 D-2): danh sách đóng nơi đọc; module cổng thư chỉ được route/server import.
 *  Hai cờ là CHỈ-RUNTIME (coordinator 06/12, phương án B): `so-co-build-runtime.sh` KHÔNG so chúng ⇒ lưới 03/04 là bằng chứng build không bake.
 * Chỉ đọc chuỗi/tệp; không DB, không mạng.
 */
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { boChuThich, docTep, GOC_REPO, lietKeTep, tuongDoi } from "./_quet";

const ma = (rel: string) => boChuThich(docTep(join(GOC_REPO, rel)));

const ROUTE_DISC_MOI = [
  "app/api/disc/bat-dau/route.ts",
  "app/api/disc/tien-trinh/route.ts",
  "app/api/disc/ket-qua/route.ts",
  "app/api/disc/gui-ho-so/route.ts",
  "app/api/disc/xem/route.ts",
];

/** Cổng DISC MỚI hợp lệ: `isDiscMoiEnabled()` trong câu rẽ 404 đứng TRƯỚC await / đọc body / auth / db. */
function kiemCongDiscMoi(rel: string, s: string): string[] {
  const viTri = s.search(/isDiscMoiEnabled\s*\(\s*\)/);
  if (viTri === -1) return [`${rel}: không gọi isDiscMoiEnabled()`];
  const loi: string[] = [];
  const dong = s.slice(s.lastIndexOf("\n", viTri) + 1, s.indexOf("\n", viTri));
  if (!/\bif\s*\(/.test(dong) || !/status:\s*404|khongCo\s*\(\s*\)|notFound\s*\(/.test(dong)) loi.push(`${rel}: cổng DISC MỚI không rẽ 404 trên cùng dòng`);
  const viec = /\bawait\b|\.(?:json|text|formData)\s*\(\s*\)|\bauth\s*\(|\bdb\.|scopedDb|portalDb|rateLimit\s*\(/;
  const m = viec.exec(s);
  if (m && m.index < viTri) loi.push(`${rel}: "${m[0]}" chạy TRƯỚC cổng DISC MỚI`);
  return loi;
}

describe("[DISC-MOI-CO-01] route DISC MỚI: cổng cờ riêng đứng đầu", () => {
  it.each(ROUTE_DISC_MOI)("%s", (rel) => {
    expect(kiemCongDiscMoi(rel, ma(rel))).toEqual([]);
  });
  it("trang /disc/xem (vỏ liên kết thư E01) rẽ notFound theo cờ DISC MỚI", () => {
    expect(ma("app/(public)/disc/xem/page.tsx")).toMatch(/if\s*\(\s*!isDiscEnabled\(\)\s*\|\|\s*!isDiscMoiEnabled\(\)\s*\)\s*notFound\(\)/);
  });
  it("tự kiểm: lưới bắt cổng đặt SAU await và cổng không 404", () => {
    expect(kiemCongDiscMoi("x", "const a = await f();\nif (!isDiscMoiEnabled()) return khongCo();")).not.toEqual([]);
    expect(kiemCongDiscMoi("x", "const b = isDiscMoiEnabled();")).not.toEqual([]);
    expect(kiemCongDiscMoi("x", "if (!isGocGiaDinhV2Enabled()) return khongCo();")).not.toEqual([]);
  });
});

/** Chỗ được phép đọc cờ V2 dưới cây DISC — mỗi chỗ là nghiệp vụ Góc gia đình V2 thật, KHÔNG phải cổng mở luồng DISC MỚI. */
const DUOC_DOC_V2: Record<string, string> = {
  "app/api/disc/luu/route.ts": "chặn yêu cầu ngoài trang (W13/F3) khi DISC MỚI HOẶC V2 bật — không nới chỗ W13 đã chặn",
  "app/api/disc/bat-dau/route.ts": "phần QUÀ của bước 1 (cấu hình quà, bộ quà vào lead, thẻ sr_qua) chỉ khi V2 bật — W15 P1",
  "app/(public)/disc/page.tsx": "khối bộ quà ở landing chỉ khi DISC MỚI ∧ V2",
  "app/(public)/disc/bat-dau/page.tsx": "lời mời nhận quà / «Khám phá bộ quà» chỉ khi V2 (prop coQua) — W15 P2/P3",
};

/** Route nằm dưới cây DISC nhưng là nghiệp vụ Sổ gia đình (V2), không thuộc luồng DISC MỚI ⇒ cờ V2 ĐÚNG là cổng 404 của nó. Danh sách đóng. */
const CONG_LA_V2: Record<string, string> = {
  "app/api/disc/vao-so/route.ts": "lưu bài vào Sổ gia đình trong tài khoản: V2 tắt thì không có Sổ để lưu",
};

describe("[DISC-MOI-CO-02] cờ V2 dưới cây DISC chỉ còn ở chỗ được phép", () => {
  const tep = [...lietKeTep("app/api/disc", /\.(ts|tsx)$/), ...lietKeTep("app/(public)/disc", /\.(ts|tsx)$/)].filter((p) => !/\.(test|spec)\.(ts|tsx)$/.test(p));
  const docV2 = tep.filter((p) => /\bisGocGiaDinhV2Enabled\b/.test(boChuThich(docTep(p)))).map(tuongDoi).sort();

  it("đúng tập được phép (thêm ⇒ ĐỎ; bỏ ⇒ ĐỎ để gỡ dòng miễn)", () => {
    expect(docV2).toEqual([...Object.keys(DUOC_DOC_V2), ...Object.keys(CONG_LA_V2)].sort());
  });
  it("route Sổ gia đình: tắt cờ DISC HOẶC V2 ⇒ 404 trước mọi việc khác", () => {
    for (const rel of Object.keys(CONG_LA_V2)) {
      const m = ma(rel);
      const cong = m.search(/if\s*\(\s*!isDiscEnabled\(\)\s*\|\|\s*!isGocGiaDinhV2Enabled\(\)\s*\)\s*return[^\n]*status:\s*404/);
      expect(cong, rel).toBeGreaterThan(-1);
      expect(m.search(/\bawait\b/), rel).toBeGreaterThan(cong);
    }
  });
  it("ở các chỗ đó cờ V2 KHÔNG phải cổng 404 của route (cổng là cờ DISC MỚI)", () => {
    for (const rel of Object.keys(DUOC_DOC_V2)) {
      expect(ma(rel), rel).not.toMatch(/if\s*\(\s*!isGocGiaDinhV2Enabled\(\)\s*\)\s*(?:return|notFound)/);
      expect(ma(rel), rel).not.toMatch(/!isDiscEnabled\(\)\s*\|\|\s*!isGocGiaDinhV2Enabled\(\)/);
    }
  });
});

/** Danh sách ĐÓNG các tệp (không phải test) đọc `isDiscMoiEnabled`. */
const DOC_CO_DISC_MOI: Record<string, string> = {
  "lib/flags.ts": "định nghĩa cờ",
  "lib/disc/tien-trinh/server.ts": "`docPhienLuu`: cookie cũ sr_disc_tt không mở luồng mới khi cờ tắt",
  "lib/disc/crm-that.ts": "`dongYCuaLuotDisc`: lượt lưu V1 không ghi bậc đồng ý",
  "app/api/disc/bat-dau/route.ts": "cổng route",
  "app/api/disc/tien-trinh/route.ts": "cổng route",
  "app/api/disc/ket-qua/route.ts": "cổng route",
  "app/api/disc/gui-ho-so/route.ts": "cổng route",
  "app/api/disc/xem/route.ts": "cổng route",
  "app/api/disc/luu/route.ts": "tắt ⇒ V1 như main (tokenTai thật, không sr_disc_hs); bật ⇒ HF5 F4",
  "app/api/disc/tai/route.ts": "bật ⇒ HF4 (404); tắt ⇒ thân origin/main",
  "app/api/goc-gia-dinh/nhan-qua/route.ts": "chỉ cấp cookie tiến trình sr_disc_tt khi DISC MỚI bật (cổng V2 của route giữ nguyên)",
  "app/(public)/disc/page.tsx": "landing mới vs V1",
  "app/(public)/disc/bat-dau/page.tsx": "hành trình mới vs V1",
  "app/(public)/disc/xem/page.tsx": "cổng trang vỏ E01",
};

describe("[DISC-MOI-CO-03] nơi đọc cờ DISC MỚI là danh sách đóng; chỉ đọc ở tầng ĐỘNG", () => {
  const tep = [...lietKeTep("app", /\.(ts|tsx)$/), ...lietKeTep("lib", /\.(ts|tsx)$/), ...lietKeTep("components", /\.(ts|tsx)$/)].filter(
    (p) => !/\.(test|spec)\.(ts|tsx)$/.test(p),
  );
  const doc = tep.filter((p) => /\bisDiscMoiEnabled\b/.test(boChuThich(docTep(p)))).map(tuongDoi).sort();

  it("đúng danh sách đóng", () => {
    expect(doc).toEqual(Object.keys(DOC_CO_DISC_MOI).sort());
  });
  it("tệp dưới app/ đọc cờ: là route.ts hoặc trang `force-dynamic` (không revalidate/ISR)", () => {
    for (const rel of doc.filter((r) => r.startsWith("app/"))) {
      const s = ma(rel);
      if (/\/route\.tsx?$/.test(rel)) continue;
      expect(s, rel).toMatch(/export const dynamic\s*=\s*"force-dynamic"/);
      expect(s, rel).not.toMatch(/export const revalidate\b/);
    }
  });
  it("không component client nào đọc cờ (cờ là biến máy chủ)", () => {
    for (const rel of doc) expect(ma(rel), rel).not.toMatch(/^\s*["']use client["']/);
  });
});

/** Danh sách ĐÓNG nơi đọc cờ gửi thư DISC MỚI (trực tiếp hoặc qua hàm cổng). */
const DOC_CO_GUI_THU: Record<string, string> = {
  "lib/flags.ts": "định nghĩa cờ `isDiscEmailSendEnabled`",
  "lib/disc/email-cho-phep-gui.ts": "`kiemTraDuocGuiDiscMoi` / `chiGuiKhiChoPhepDiscMoi` (THUẦN, env tiêm)",
  "app/api/disc/gui-ho-so/route.ts": "route gửi thư E01 của DISC MỚI (force-dynamic)",
};

describe("[DISC-MOI-CO-04] cờ DISC_EMAIL_SEND_ENABLED: chỉ đọc ở tầng ĐỘNG", () => {
  const tep = [...lietKeTep("app", /\.(ts|tsx)$/), ...lietKeTep("lib", /\.(ts|tsx)$/), ...lietKeTep("components", /\.(ts|tsx)$/)].filter(
    (p) => !/\.(test|spec)\.(ts|tsx)$/.test(p),
  );
  // Đọc MỘT lần lúc thu thập (không tính vào testTimeout) — quét lại trong `it` vượt 15 s trên ổ HDD.
  const noiDung = tep.map((p) => [tuongDoi(p), boChuThich(docTep(p))] as const);
  const doc = noiDung
    .filter(([, s]) => /\b(?:isDiscEmailSendEnabled|kiemTraDuocGuiDiscMoi|chiGuiKhiChoPhepDiscMoi|DISC_EMAIL_SEND_ENABLED)\b/.test(s))
    .map(([rel]) => rel)
    .sort();
  it("đúng danh sách đóng", () => {
    expect(doc).toEqual(Object.keys(DOC_CO_GUI_THU).sort());
  });
  it("module cổng thư (`email-cho-phep-gui`) không bị trang/component nào import — chỉ route.ts hoặc mã server dưới lib/", () => {
    const nhap = noiDung.filter(([, s]) => /["'](?:@\/lib\/disc\/|\.\/)email-cho-phep-gui["']/.test(s));
    expect(nhap.length).toBeGreaterThan(0);
    for (const [rel, s] of nhap) {
      expect(rel.startsWith("components/"), rel).toBe(false);
      if (rel.startsWith("app/")) expect(rel, rel).toMatch(/\/route\.tsx?$/);
      expect(s, rel).not.toMatch(/^\s*["']use client["']/);
    }
  });
  it("route gửi thư là force-dynamic", () => {
    expect(ma("app/api/disc/gui-ho-so/route.ts")).toMatch(/export const dynamic\s*=\s*"force-dynamic"/);
  });
});
