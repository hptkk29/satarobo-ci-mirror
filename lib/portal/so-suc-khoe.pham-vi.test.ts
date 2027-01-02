/**
 * [SKTK-PV-*] Dữ liệu sức khỏe gia đình KHÔNG rò sang nơi khác (Owner 27/12/2026): không CRM, không chấm điểm, không quảng cáo, không analytics, không email, không báo cáo, không màn nhân sự.
 * Quét MÃ NGUỒN: một tệp mới chạm bảng / module này là đỏ ngay, kể cả qua tên quan hệ trên `User` hay SQL thô.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const GOC = resolve(__dirname, "../..");
const BO_QUA = new Set(["node_modules", ".next", ".git", "migrations"]);
function* tep(d: string): Generator<string> {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (BO_QUA.has(e.name)) continue;
    const p = join(d, e.name);
    if (e.isDirectory()) yield* tep(p);
    else if (/\.(ts|tsx|js|mjs|cjs|sql|py|sh)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) yield p;
  }
}
const MA = ["app", "lib", "components", "scripts", "prisma"].flatMap((d) => [...tep(join(GOC, d))].map((p) => ({ ten: relative(GOC, p).replaceAll("\\", "/"), chu: readFileSync(p, "utf8") })));
const chua = (re: RegExp) => MA.filter((m) => re.test(m.chu)).map((m) => m.ten).sort();
const doc = (t: string) => MA.find((m) => m.ten === t)!.chu;

describe("[SKTK-PV] phạm vi dữ liệu sức khỏe gia đình", () => {
  it("[SKTK-PV-01] chỉ MỘT tệp chạm năm bảng (delegate, quan hệ trên User, tên bảng SQL)", () => {
    expect(MA.length).toBeGreaterThan(2000); // quét rỗng thì các ca dưới xanh giả
    expect(chua(/family_?health/i)).toEqual(["lib/portal/so-suc-khoe.ts"]);
  });

  it("[SKTK-PV-02] module đọc/ghi chỉ được gọi từ trang, route của cổng và luồng xoá tài khoản; luồng xoá chỉ lấy hàm XOÁ", () => {
    expect(chua(/["'][^"']*\/so-suc-khoe["']/)).toEqual(["app/(admin)/admin/users/_actions.ts", "app/(portal)/portal/suc-khoe/page.tsx", "app/api/portal/suc-khoe/so/route.ts"]);
    expect(doc("app/(admin)/admin/users/_actions.ts")).toMatch(/import \{ xoaSoSucKhoeKhiXoaTaiKhoan \} from "@\/lib\/portal\/so-suc-khoe";/);
  });

  it("[SKTK-PV-03] hợp đồng + động cơ của sổ không được nơi nào ngoài cổng phụ huynh dùng", () => {
    const ngoai = chua(/["'][^"']*\/(so-may-chu|dung-so-tai-khoan|so-tren-may|suc-khoe-cong-v2)["']/).filter((t) => !/^(components\/portal\/suc-khoe\/|app\/\(portal\)\/portal\/suc-khoe\/|app\/api\/portal\/suc-khoe\/|lib\/portal\/so-suc-khoe\.ts$)/.test(t));
    expect(ngoai).toEqual([]);
  });

  it("[SKTK-PV-04] tệp của sổ không import analytics, bộ đếm phễu, CRM, quảng cáo, email, Zalo, Sentry, nhật ký", () => {
    const cua = MA.filter((m) => /^(components\/portal\/suc-khoe\/|app\/\(portal\)\/portal\/suc-khoe\/|app\/api\/portal\/suc-khoe\/|lib\/suc-khoe\/|lib\/portal\/so-suc-khoe)/.test(m.ten));
    expect(cua.length).toBeGreaterThan(15);
    for (const m of cua) {
      // Ngoại lệ DUY NHẤT: hàm thuần làm sạch mã lỗi, cổng phụ huynh dùng chung (tu-sach, kho-qua).
      const nguon = [...m.chu.replace('import { maLoiAnToan } from "@/lib/disc/crm";', "").matchAll(/(?:from|import\()\s*["']([^"']+)["']/g)].map((x) => x[1]!);
      expect(nguon.filter((n) => /analytics|su-kien|tracking|sentry|\/lead|\/crm|affiliate|email|zalo|\/ads|audit|marketing|goc-gia-dinh|gtag|pixel/i.test(n)), m.ten).toEqual([]);
      expect(m.chu, m.ten).not.toMatch(/window\.confirm|\bconfirm\(|dataLayer|gtag\(|fbq\(|sendBeacon/);
    }
  });

  it("[SKTK-PV-05] mọi console ở tầng máy chủ chỉ in mã lỗi đã làm sạch", () => {
    for (const t of ["lib/portal/so-suc-khoe.ts", "app/api/portal/suc-khoe/so/route.ts"])
      for (const d of doc(t).split("\n").filter((x) => /console\./.test(x))) expect(d, t).toMatch(/console\.\w+\("[^"]+", (maLoiAnToan\(e\)|[a-zA-Z.]*(ma|loi))\);/);
  });

  it("[SKTK-PV-06] xoá mềm tài khoản: xoá sổ NẰM TRONG giao dịch của deleteUserAction, sau khi khoá tài khoản", () => {
    const m = doc("app/(admin)/admin/users/_actions.ts");
    const than = m.slice(m.indexOf("export async function deleteUserAction"));
    const [tx, capNhat, xoa, het] = ["$transaction(", "tx.user.update(", "await xoaSoSucKhoeKhiXoaTaiKhoan(tx, id);", "logUserAudit("].map((s) => than.indexOf(s)) as [number, number, number, number];
    expect(tx).toBeGreaterThan(0);
    expect([tx < capNhat, capNhat < xoa, xoa < het]).toEqual([true, true, true]);
  });

  it("[SKTK-PV-07] trang: cờ tắt ⇒ chỉ hỏi «còn sổ không», không còn thì màn cũ, còn thì màn tạm dừng; vỏ cổng chỉ vẽ dải nhắc khi cờ bật, không đọc sổ", () => {
    const p = doc("app/(portal)/portal/suc-khoe/page.tsx");
    const tat = p.slice(p.indexOf("if (!isSucKhoeLuuMayChuEnabled()) {"), p.indexOf("await docSoSucKhoe(userId)"));
    expect(tat).toContain("await docSoKhiTamDung(userId)");
    expect(tat).toContain('conLai === "KHONG_DUOC" ? <Man.SucKhoeCong nguoiNha={nguoiNha} /> : <Man.SucKhoeCongV2 soBanDau={conLai} tamDung nguoiNha={nguoiNha} />;');
    const l = doc("app/(portal)/portal/layout.tsx");
    expect(l).toContain("coSucKhoe && isSucKhoeLuuMayChuEnabled() ? <NhacSucKhoe /> : null");
    expect(l.match(/\{nhacSucKhoe\}/g)).toHaveLength(3);
  });
});
