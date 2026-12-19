import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * [EL-URL-NAV-*] — LƯỚI GHIM: địa chỉ E-learning chính thức là `https://satarobo.vn/elearning` (Owner 07/12/2026).
 * Host `e-learning.satarobo.vn` chưa có DNS (DNS_PROBE_POSSIBLE) ⇒ KHÔNG mã chạy thật nào được SINH liên kết tới nó.
 *
 * Quét mã nguồn chạy thật (bỏ test + chú thích — chú thích giải thích bản vá chứa đúng chuỗi đang cấm, luật 11):
 *   • không còn literal `e-learning.satarobo.vn` / `elearning.satarobo.vn` ngoài danh sách cho phép;
 *   • không nối `/elearning` vào sau `elearningHomeUrl()` (home đã mang `/elearning` ⇒ thành `/elearning/elearning`);
 *   • QR chứng nhận lấy gốc từ `elearningOrigin()` (một nguồn), không từ `gocXacThuc(elearningHomeUrl())`.
 * Không đụng tài liệu lịch sử, audit log, migration.
 */

const GOC = process.cwd();
// `scripts/` KHÔNG quét: lên gương CI theo từng tệp (xuat-ban-guong.sh) nên cây ở gương khác cây ở đây — lưới sẽ đỏ oan.
const THU_MUC = ["app", "components", "lib"];
const TEP_GOC = ["proxy.ts"];
const DUOI = /\.(ts|tsx|mjs|js)$/;
const BO_QUA_THU_MUC = new Set(["node_modules", ".next", "__snapshots__"]);
const LA_TEST = /(\.test\.|\.spec\.|\.golden\.)|(^|\/)tests?\//;

/** Tệp được PHÉP nhắc host cũ, kèm lý do. Thêm tệp vào đây = quyết định có chủ đích. */
const CHO_PHEP: Readonly<Record<string, string>> = {
  "proxy.ts": "bảng tra tên host (HostKind `elearning`) — vẫn nhận request nếu sau này có DNS; KHÔNG sinh link",
  "lib/auth/hosts.ts": "HOSTS_DANG_NHAP_HOP_LE — tập Origin/Referer hợp lệ của biểu mẫu đăng nhập (kiểm đầu vào), KHÔNG sinh liên kết; các hàm elearning*Url được ghim riêng ở [EL-URL-NAV-02]",
  "lib/elearning/notification-href.ts": "CHỈ ĐỌC href tuyệt đối cũ đã lưu trong DB (thông báo trước 07/12/2026)",
};

function duyet(thuMuc: string, ra: string[]): void {
  for (const ten of readdirSync(thuMuc)) {
    if (BO_QUA_THU_MUC.has(ten)) continue;
    const p = join(thuMuc, ten);
    const st = statSync(p);
    if (st.isDirectory()) duyet(p, ra);
    else if (DUOI.test(ten)) ra.push(p);
  }
}

function bocChuThich(src: string): string {
  return src
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((d) => {
      const t = d.trim();
      return !(t.startsWith("//") || t.startsWith("*") || t.startsWith("/*"));
    })
    .map((d) => d.replace(/\s\/\/\s.*$/, ""))
    .join("\n");
}

function docMaChayThat(): Map<string, string> {
  const dsTep: string[] = [];
  for (const m of THU_MUC) duyet(join(GOC, m), dsTep);
  for (const f of TEP_GOC) dsTep.push(join(GOC, f));
  const kq = new Map<string, string>();
  for (const f of dsTep) {
    const rel = relative(GOC, f).split(sep).join("/");
    if (LA_TEST.test(rel)) continue;
    kq.set(rel, bocChuThich(readFileSync(f, "utf8")));
  }
  return kq;
}

const MA = docMaChayThat();

describe("[EL-URL-NAV-01] không còn liên kết sinh ra trỏ về host E-learning cũ", () => {
  it("quét được đủ mã (tránh lưới 'xanh vì không quét gì')", () => {
    expect(MA.size).toBeGreaterThan(500);
    expect(MA.has("lib/auth/hosts.ts")).toBe(true);
    expect(MA.has("proxy.ts")).toBe(true);
  });

  it("literal e-learning.satarobo.vn / elearning.satarobo.vn chỉ nằm ở tệp được phép", () => {
    const vi_pham: string[] = [];
    for (const [rel, src] of MA) {
      if (rel in CHO_PHEP) continue;
      if (/\be-?learning\.satarobo\.vn\b/i.test(src)) vi_pham.push(rel);
    }
    expect(vi_pham).toEqual([]);
  });

  it("mỗi tệp trong danh sách cho phép THẬT SỰ còn chứa literal (danh sách không được mục)", () => {
    for (const rel of Object.keys(CHO_PHEP)) {
      expect(/e-?learning\.satarobo\.vn/i.test(MA.get(rel) ?? ""), rel).toBe(true);
    }
  });

  it("luật định tuyến KHÔNG đá người dùng sang host E-learning (redirectHost → elearning)", () => {
    const rp = MA.get("lib/auth/route-policy.ts") ?? "";
    expect(rp).not.toMatch(/host:\s*"elearning"\s*,\s*path/);
  });
});

describe("[EL-URL-NAV-02] một nguồn URL: lib/auth/hosts.ts", () => {
  it("không nối `/elearning` sau elearningHomeUrl() (home đã mang /elearning ⇒ /elearning/elearning)", () => {
    const vi_pham: string[] = [];
    for (const [rel, src] of MA) {
      if (/elearningHomeUrl\(\)[^\n;]*\/elearning\b/.test(src)) vi_pham.push(rel);
      if (/elearningHomeUrl\(\)\s*\.replace\(/.test(src)) vi_pham.push(`${rel} (replace)`);
    }
    expect(vi_pham).toEqual([]);
  });

  it("QR chứng nhận lấy gốc từ elearningOrigin(), cả đường PDF lẫn trang chứng nhận", () => {
    for (const rel of ["app/api/elearning/chung-nhan/route.ts", "app/(elearning)/elearning/chung-nhan-cua-toi/[certCode]/page.tsx"]) {
      const src = MA.get(rel) ?? "";
      expect(src, rel).toMatch(/elearningOrigin\(\)\}\/xac-thuc\//);
      expect(src, rel).not.toMatch(/gocXacThuc\(\s*elearningHomeUrl/);
    }
  });

  it("các hàm elearning*Url trong hosts.ts không hardcode host E-learning; mặc định là satarobo.vn", () => {
    const src = MA.get("lib/auth/hosts.ts") ?? "";
    const dau = src.indexOf("export const GOC_ELEARNING_MAC_DINH");
    const cuoi = src.indexOf("export function adminHomeUrl");
    expect(dau).toBeGreaterThan(-1);
    expect(cuoi).toBeGreaterThan(dau);
    expect(src.slice(dau, cuoi)).not.toMatch(/e-?learning\.satarobo\.vn/i);
    expect(src).toMatch(/GOC_ELEARNING_MAC_DINH\s*=\s*"https:\/\/satarobo\.vn"/);
  });
});
