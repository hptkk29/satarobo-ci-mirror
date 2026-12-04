import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * [FA-B1-LUOI] Lưới ghim: MỌI nơi GHI `Student.parentUserId` (hoặc chọn `User` theo SĐT để nối) phải đi qua vị từ dùng chung `dau-fa.ts`.
 * Thêm đường ghi MỚI mà chưa gắn vị từ ⇒ lưới ĐỎ (tên tệp trong thông báo). Muốn miễn một tệp phải thêm vào `AN_TOAN` KÈM LÝ DO.
 */
const GOC = process.cwd();
const DA_GAN: Record<string, RegExp> = {
  "lib/parents/provision.ts": /tkFaChuaXacMinhSdtTheoId\(/,
  "lib/crm/convert-lead-v2.ts": /tkFaChuaXacMinhSdtTheoId\([\s\S]*tkFaChuaXacMinhSdtTheoSdt\(|tkFaChuaXacMinhSdtTheoSdt\([\s\S]*tkFaChuaXacMinhSdtTheoId\(/,
  "lib/crm/convert-lead.ts": /tkFaChuaXacMinhSdtTheoSdt\(tx/,
  "lib/orders/chuyen-doi-ghi.ts": /tkFaChuaXacMinhSdtTheoId\(tx/,
  "app/(admin)/admin/students/_actions.ts": /tkFaChuaXacMinhSdtTheoIdHeThong\(/,
  "app/(admin)/admin/convert-conflicts/actions.ts": /tkFaChuaXacMinhSdtTheoIdHeThong\(/,
};
const AN_TOAN: Record<string, string> = {
  "app/api/admin/import/leads/registered/route.ts": "chỉ truyền `parentUserId` của NGUỒN giới thiệu vào snapshot, không ghi Student.parentUserId",
  "app/api/portal/anh-dai-dien/route.ts": "đọc/ghi ảnh theo quyền sở hữu của phiên (parentUserId = session)",
  "lib/mobile-api/dich-vu/ho-so-ghi.ts": "Mobile: PH sửa thông tin phụ huynh 2 trên học viên CỦA CHÍNH PH (where parentUserId = userId từ phiên); không nối học viên theo SĐT, không đổi parentUserId (cần L4 rà)",
  "lib/online-checkout/hoc-vien-chi-online.ts": "Online: PH đang đăng nhập tạo hồ sơ con của CHÍNH MÌNH với parentUserId = userId phiên (khoá FOR UPDATE trên User); không nối theo SĐT vào TK khác (cần L4 rà)",
  "app/(auth)/quen-mat-khau/_actions.ts": "L5-1: gắn LẠI học viên parentUserId=null theo SĐT CHỈ trong giao dịch tiếp quản F6, sau khi chủ số chứng minh bằng Zalo (ghim ở FA-B1-LUOI-07)",
};

function duyet(thuMuc: string, ra: string[]): void {
  for (const ten of readdirSync(thuMuc)) {
    if (ten === "node_modules" || ten === ".next" || ten.startsWith(".")) continue;
    const p = join(thuMuc, ten);
    const st = statSync(p);
    if (st.isDirectory()) duyet(p, ra);
    else if (/\.(ts|tsx)$/.test(ten) && !/\.test\.(ts|tsx)$/.test(ten)) ra.push(p);
  }
}

const GHI_HV = /student\s*\.\s*(create|createMany|update|updateMany|upsert)\(/;
const CO_PARENT_USER_ID = /parentUserId\s*(:|,|\}|=)/;

describe("[FA-B1-LUOI] mọi đường nối học viên theo SĐT đều gắn vị từ TK-gia-đình-chưa-xác-minh", () => {
  const tep: string[] = [];
  duyet(resolve(GOC, "lib"), tep);
  duyet(resolve(GOC, "app"), tep);
  const dacTrung = tep
    .map((p) => relative(GOC, p).split(sep).join("/"))
    .filter((r) => !r.startsWith("lib/uat/") && !r.startsWith("lib/seed"))
    .filter((r) => {
      const s = readFileSync(resolve(GOC, r), "utf8");
      return GHI_HV.test(s) && CO_PARENT_USER_ID.test(s);
    });

  it("[FA-B1-LUOI-01] không có tệp ghi `Student` + `parentUserId` ngoài danh sách đã gắn / đã miễn có lý do", () => {
    const la = dacTrung.filter((r) => !(r in DA_GAN) && !(r in AN_TOAN));
    expect(la, `đường GHI mới chưa gắn vị từ dau-fa: ${la.join(", ")}`).toEqual([]);
  });

  it("[FA-B1-LUOI-02] mỗi tệp trong DA_GAN còn tồn tại và còn gọi vị từ", () => {
    for (const [r, re] of Object.entries(DA_GAN)) {
      const s = readFileSync(resolve(GOC, r), "utf8");
      expect(s, r).toMatch(re);
      expect(s, r).toMatch(/@\/lib\/parents\/dau-fa/);
    }
  });

  it("[FA-B1-LUOI-03] mọi tệp DA_GAN nằm trong tập quét (lưới thấy được chúng)", () => {
    for (const r of Object.keys(DA_GAN)) expect(dacTrung, r).toContain(r);
  });
});

describe("[FA-B1-LUOI] số lần gọi vị từ (trước giao dịch VÀ trong giao dịch) — bài học cấy lỗi B03", () => {
  const dem = (s: string, re: RegExp) => (s.match(re) ?? []).length;
  const doc = (r: string) => readFileSync(resolve(GOC, r), "utf8");
  it("[FA-B1-LUOI-04] convert-lead-v2: kiểm TRONG giao dịch (theo id khi dùng lại, theo SĐT khi sắp tạo) VÀ kiểm LẠI theo parent.id sau ghi (L5-6)", () => {
    const s = doc("lib/crm/convert-lead-v2.ts");
    expect(dem(s, /tkFaChuaXacMinhSdtTheoId\(/g)).toBeGreaterThanOrEqual(2);
    expect(s).toMatch(/tkFaChuaXacMinhSdtTheoId\(tx, parentMatch\.userId\)/);
    expect(s).toMatch(/tkFaChuaXacMinhSdtTheoSdt\(tx, parentPhone\)/);
    expect(s).toMatch(/parent && \(await tkFaChuaXacMinhSdtTheoId\(tx, parent\.id\)\)/);
  });
  it("[FA-B1-LUOI-06] L5-1: ba đường TIỀN/GHI DANH KHÔNG chặn vì vị từ — chỉ trả canhBao (v1/v2 chỉ ném ở nhánh khe đua sau ghi)", () => {
    for (const r of ["lib/crm/convert-lead.ts", "lib/crm/convert-lead-v2.ts", "lib/orders/chuyen-doi-ghi.ts"]) {
      expect(doc(r), r).toMatch(/CANH_BAO_KHONG_NOI_PH/);
      expect(doc(r), r).not.toMatch(/TK_GIA_DINH_KHONG_KIEM_DUOC/);
    }
    expect(doc("lib/orders/chuyen-doi-ghi.ts")).not.toMatch(/throw new Error\(THONG_BAO_TK_FA/);
    expect(doc("lib/crm/convert-lead-v2.ts")).not.toMatch(/ok: false, error: \{ code: LY_DO_TK_FA_CHUA_XAC_MINH_SDT/);
    // Cảnh báo PHẢI đi ra kết quả (bỏ dòng này ⇒ nhân viên không biết ca nào chưa nối) + học viên ghi null khi không nối + dedupe tắt.
    expect(doc("lib/crm/convert-lead.ts")).toMatch(/canhBao: khongNoiPh \? CANH_BAO_KHONG_NOI_PH : null/);
    expect(doc("lib/orders/chuyen-doi-ghi.ts")).toMatch(/canhBao: khongNoiPh \? CANH_BAO_KHONG_NOI_PH : null/);
    expect(doc("lib/crm/convert-lead-v2.ts")).toMatch(/result\.khongNoiPh \? \{ canhBao: CANH_BAO_KHONG_NOI_PH \}/);
    expect(doc("lib/crm/convert-lead-v2.ts")).toMatch(/parentUserId: parent\?\.id \?\? ""/);
    expect(doc("lib/crm/convert-lead-v2.ts")).toMatch(/parentUserId: parent\?\.id \?\? null/);
    expect(doc("lib/crm/convert-lead-v2.ts")).toMatch(/if \(khongNoiPh\) \{\r?\n\s*\/\/ không ghi/);
    expect(doc("lib/orders/chuyen-doi-ghi.ts")).toMatch(/parentUserId: parentUserId \?\? ""/);
  });
  it("[FA-B1-LUOI-08] L5-6: addChildToParent (nhân viên nối con vào phụ huynh) gọi vị từ TRƯỚC giao dịch ghi", () => {
    const s = doc("app/(admin)/admin/students/_actions.ts");
    const i = s.indexOf("export async function addChildToParent(");
    expect(i).toBeGreaterThan(-1);
    const thân = s.slice(i);
    const iVt = thân.indexOf("tkFaChuaXacMinhSdtTheoIdHeThong(parent.id)");
    expect(iVt).toBeGreaterThan(-1);
    expect(iVt).toBeLessThan(thân.indexOf("$transaction("));
  });
  it("[FA-B1-LUOI-07] F6: gắn lại học viên theo SĐT nằm TRONG nhánh `if (tiepQuan) {` của giao dịch đặt lại mật khẩu", () => {
    const s = doc("app/(auth)/quen-mat-khau/_actions.ts").replace(/\r/g, "");
    const i = s.indexOf("student.updateMany(");
    expect(i).toBeGreaterThan(-1);
    const mo = s.lastIndexOf("if (tiepQuan) {", i);
    expect(mo).toBeGreaterThan(s.lastIndexOf("$transaction(", i));
    expect(s.slice(mo, i)).not.toMatch(/\n {4}\}\n/);
  });
  it("[FA-B1-LUOI-05] chuyen-doi-ghi: kiểm trong giao dịch cho cả hai nhánh (dùng lại theo id / sắp tạo theo SĐT)", () => {
    const s = doc("lib/orders/chuyen-doi-ghi.ts");
    expect(s).toMatch(/tkFaChuaXacMinhSdtTheoId\(tx,/);
    expect(s).toMatch(/tkFaChuaXacMinhSdtTheoSdt\(tx,/);
  });
});
