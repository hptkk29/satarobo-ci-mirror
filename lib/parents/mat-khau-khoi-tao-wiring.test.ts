import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * [FA-MK-W] Ghim đấu dây cổng «mật khẩu khởi tạo» trong `lib/auth.ts` (authorize).
 * Lý do: `authorize` khó test đầu-cuối ở mức đơn vị; lỗi nguy hiểm nhất là gỡ/đổi điều kiện cổng mà không đỏ test nào.
 */
const src = readFileSync(resolve(process.cwd(), "lib/auth.ts"), "utf8").replace(/\r/g, "");
const iGoi = src.indexOf("choPhepDangNhapMatKhauKhoiTao(");
// Điều kiện `if (...) {` gần nhất đứng TRƯỚC lời gọi.
const iIf = src.lastIndexOf("if (", src.lastIndexOf("try {", iGoi));
const dieuKien = src.slice(iIf, src.indexOf("{", iIf));
const khoi = src.slice(iIf, iIf + 600);

describe("[FA-MK-W] cổng mật khẩu khởi tạo ở authorize", () => {
  it("[FA-MK-W1] có đúng một lời gọi, nằm SAU bcrypt.compare và TRƯỚC khi cập nhật lastLoginAt", () => {
    expect(src.split("choPhepDangNhapMatKhauKhoiTao(").length - 1).toBe(1);
    expect(src.indexOf("bcrypt.compare")).toBeGreaterThan(-1);
    expect(iGoi).toBeGreaterThan(src.indexOf("bcrypt.compare"));
    expect(iGoi).toBeLessThan(src.indexOf("lastLoginAt: new Date()"));
    // `lastLoginAt` ghi trong `dungUserPhien` (dùng chung với đường Google) ⇒ ghim cả CHỖ GỌI trong authorize.
    expect(src.indexOf("dungUserPhien(user)")).toBeGreaterThan(iGoi);
  });

  it("[FA-MK-W2] điều kiện = PARENT ∧ mustChangePassword — KHÔNG phụ thuộc cờ Góc gia đình V2 (F-B của W6b)", () => {
    expect(dieuKien).toMatch(/role === "PARENT"/);
    expect(dieuKien).toMatch(/mustChangePassword/);
    expect(dieuKien).not.toMatch(/isPhTuDangKyEnabled|GOC_GIA_DINH|flags/);
    // Cờ chỉ quyết MỨC NGHIÊM (nghiemNgat), không quyết CÓ GÁC hay không.
    expect(khoi).toMatch(/const nghiemNgat = isPhTuDangKyEnabled\(\);/);
  });

  it("[FA-MK-W3] cổng trả false ⇒ từ chối; lỗi tra: cờ BẬT ⇒ từ chối (fail-closed), cờ TẮT ⇒ đường cũ (L5-3)", () => {
    expect(khoi).toMatch(/if \(!\(await choPhepDangNhapMatKhauKhoiTao\(\{[^}]*nghiemNgat[^}]*\}\)\)\) return null;/);
    expect(khoi).toMatch(/catch \{\s*if \(nghiemNgat\) return null;\s*\}/);
  });

  it("[FA-MK-W4] select lấy `mustChangePassword` của user (nếu thiếu, cổng không bao giờ chạy)", () => {
    expect(src).toMatch(/mustChangePassword: true/);
  });
});

describe("[FA-CAP-W] đấu dây action công khai xin cấp tài khoản", () => {
  const act = readFileSync(resolve(process.cwd(), "app/(public)/goc-gia-dinh/xac-nhan-tai-khoan/_actions/actions.ts"), "utf8").replace(/\r/g, "");
  it("[FA-CAP-W1] bước 1 chạy phần chậm SAU phản hồi (after) — F-D của W6b; bỏ ⇒ thời gian lộ nhánh", () => {
    expect(act).toMatch(/import \{ after \} from "next\/server"/);
    expect(act).toMatch(/lamSau:\s*\(viec\)\s*=>\s*after\(viec\)/);
  });
  it("[FA-CAP-W3] L5-2: action «xem 4 số cuối» CHỈ xem (xemYeuCau), KHÔNG tiêu yêu cầu — tiêu là việc của nút «Xác nhận»", () => {
    const i = act.indexOf("export async function xemYeuCauXacNhanAction(");
    expect(i).toBeGreaterThan(-1);
    const j = act.indexOf("export async function", i + 10);
    const than = act.slice(i, j > 0 ? j : undefined);
    expect(than).toMatch(/khoYeuCauThat\.xemYeuCau\(token\)/);
    expect(than).not.toMatch(/tieuYeuCau/);
  });
  it("[FA-CAP-W2] cổng cờ ở cả BA action (xin cấp, xem 4 số cuối, xác nhận) + sàn thời gian ở hai action ghi VÀ ở nhánh ô bẫy (FA2-W1)", () => {
    expect((act.match(/if \(!isPhTuDangKyEnabled\(\)\) notFound\(\);/g) ?? []).length).toBe(3);
    // 3 = kết quả xin cấp + nhánh ô bẫy (cùng độ trễ, không phân biệt được) + xác nhận
    expect((act.match(/sanThoiGian\(batDau,/g) ?? []).length).toBe(3);
    expect(act).toMatch(/input\.bay\.trim\(\) !== ""\) return sanThoiGian\(batDau, \{ ok: true \}\)/);
  });
});
