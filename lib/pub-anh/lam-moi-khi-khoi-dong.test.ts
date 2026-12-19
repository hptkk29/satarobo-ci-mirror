import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

import { DUONG_LAM_MOI, HEADER_VE, dungVe, goiLamMoi, nenLamMoiKhiKhoiDong, phatVe } from "./lam-moi-khi-khoi-dong";
import { POST } from "@/app/api/pub-anh/lam-moi-sau-khoi-dong/route";

function yeuCau(ve?: string) {
  return new Request(`http://127.0.0.1:3000${DUONG_LAM_MOI}`, { method: "POST", headers: ve ? { [HEADER_VE]: ve } : {} }) as unknown as Parameters<typeof POST>[0];
}

describe("[LMI] làm mới ISR khi khởi động (Owner 04/12, VI.1–3)", () => {
  beforeEach(() => revalidatePath.mockClear());

  it("[LMI-01] vé một lần: đúng vé ⇒ true rồi huỷ; sai vé / rỗng / dùng lại ⇒ false", () => {
    const ve = phatVe();
    expect(dungVe("sai")).toBe(false);
    expect(dungVe(ve.slice(0, -1) + (ve.endsWith("A") ? "B" : "A"))).toBe(false);
    expect(dungVe(null)).toBe(false);
    expect(dungVe(ve)).toBe(true);
    expect(dungVe(ve)).toBe(false);
  });

  it("[LMI-02] route: sai vé ⇒ 404 và KHÔNG làm mới; đúng vé ⇒ 204 + revalidatePath('/', 'layout') đúng một lần; gọi lại ⇒ 404", async () => {
    const ve = phatVe();
    expect((await POST(yeuCau())).status).toBe(404);
    expect((await POST(yeuCau("ve-gia"))).status).toBe(404);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect((await POST(yeuCau(ve))).status).toBe(204);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect((await POST(yeuCau(ve))).status).toBe(404);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it("[LMI-03] chỉ bật ở máy chủ production nodejs thật; tắt lúc build, dev, edge, hoặc env LAM_MOI_ISR_KHI_KHOI_DONG=false", () => {
    const goc = { NEXT_RUNTIME: "nodejs", NODE_ENV: "production", NEXT_PHASE: "phase-production-server" };
    expect(nenLamMoiKhiKhoiDong(goc)).toBe(true);
    expect(nenLamMoiKhiKhoiDong({ ...goc, NEXT_PHASE: "phase-production-build" })).toBe(false);
    expect(nenLamMoiKhiKhoiDong({ ...goc, NODE_ENV: "development" })).toBe(false);
    expect(nenLamMoiKhiKhoiDong({ ...goc, NEXT_RUNTIME: "edge" })).toBe(false);
    expect(nenLamMoiKhiKhoiDong({ ...goc, LAM_MOI_ISR_KHI_KHOI_DONG: "false" })).toBe(false);
  });

  it("[LMI-04] gọi lại tới khi máy chủ nghe cổng rồi dừng ở 204; 404 ⇒ bỏ ngay; hết lượt ⇒ null; không ném lỗi", async () => {
    const goi = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce({ status: 503 })
      .mockResolvedValueOnce({ status: 204 });
    expect(await goiLamMoi(goi, "3000", "v", 10, 0)).toBe(3);
    expect(goi).toHaveBeenLastCalledWith(`http://127.0.0.1:3000${DUONG_LAM_MOI}`, { method: "POST", headers: { [HEADER_VE]: "v" } });
    const goi404 = vi.fn().mockResolvedValue({ status: 404 });
    expect(await goiLamMoi(goi404, "3000", "v", 10, 0)).toBeNull();
    expect(goi404).toHaveBeenCalledTimes(1);
    const hong = vi.fn().mockRejectedValue(new Error("x"));
    expect(await goiLamMoi(hong, "3000", "v", 3, 0)).toBeNull();
    expect(hong).toHaveBeenCalledTimes(3);
  });

  it("[LMI-05] instrumentation.ts nối đúng: kiểm nenLamMoiKhiKhoiDong(env tường minh), phát vé, gọi goiLamMoi với PORT", () => {
    const s = readFileSync("instrumentation.ts", "utf8");
    // KHÔNG truyền nguyên process.env (Next chỉ thay process.env.NEXT_RUNTIME dạng truy cập trực tiếp; đối tượng lúc chạy không có khoá này).
    expect(s).not.toMatch(/nenLamMoiKhiKhoiDong\(process\.env\)/);
    expect(s).toMatch(/NEXT_RUNTIME: process\.env\.NEXT_RUNTIME/);
    expect(s).toMatch(/nenLamMoiKhiKhoiDong\(env\)/);
    expect(s).toMatch(/const ve = phatVe\(\)/);
    expect(s).toMatch(/goiLamMoi\([^]*process\.env\.PORT \?\? "3000", ve\)/);
  });
});
