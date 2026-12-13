// [GGD-Q] Quyền của màn «Góc gia đình»: server action ghi cấu hình và cổng trang. `checkPermission` giả hỏi ĐÚNG ma trận thật
// (`can()` v1) theo vai đang đăng nhập — không gõ lại bảng quyền trong test.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@prisma/client";
import { can, type Action } from "@/lib/auth/permissions";

const h = vi.hoisted(() => ({
  vai: "SUPER_ADMIN" as string | null,
  setGlobalSetting: vi.fn(async (_actor: unknown, _p: unknown): Promise<{ ok: boolean; error?: { code: string; message: string } }> => ({ ok: true })),
  revalidatePath: vi.fn(),
  docDongBaoCao: vi.fn(async (_sdb: unknown, _k: unknown): Promise<unknown[]> => []),
  docCauHinhQua: vi.fn(async (): Promise<unknown> => ({})),
  scopedDb: vi.fn((_actor: unknown) => ({ da: "scope" })),
}));

vi.mock("next/cache", () => ({ revalidatePath: h.revalidatePath, unstable_cache: <T,>(f: T) => f }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => (h.vai ? { user: { id: "u1", name: "Người thử" } } : null)) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: vi.fn(async () => ({ userId: "u1" })) }));
vi.mock("@/lib/auth/check-permission", () => ({
  checkPermission: vi.fn(async (a: string) => can(h.vai as Role, a as Action)),
}));
vi.mock("@/lib/settings/service", () => ({ setGlobalSetting: h.setGlobalSetting, getSetting: vi.fn() }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: h.scopedDb }));
vi.mock("@/lib/goc-gia-dinh/bao-cao/doc", () => ({ docDongBaoCao: h.docDongBaoCao }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ docCauHinhQua: h.docCauHinhQua }));
vi.mock("@/components/admin/goc-gia-dinh/form-cau-hinh-qua", () => ({ FormCauHinhQua: function FormCauHinhQua() { return null; } }));
vi.mock("@/components/admin/goc-gia-dinh/bao-cao-chuyen-doi", () => ({ BaoCaoChuyenDoi: function BaoCaoChuyenDoi() { return null; } }));

import { luuCauHinhQuaAction } from "./_actions";
import GocGiaDinhPage from "./page";

const HOP_LE = { cauHinh: { disc: { tat: true } }, lyDo: "Tạm dừng lời mời DISC" };

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  vi.clearAllMocks();
  h.vai = "SUPER_ADMIN";
  h.docDongBaoCao.mockResolvedValue([]);
  h.docCauHinhQua.mockResolvedValue({});
});

describe("[GGD-Q-01] server action ghi cấu hình", () => {
  it.each(["CENTER_MANAGER", "MARKETING", "SALES_CSM", "ACCOUNTANT", "HR", "TEACHER", "TRAINING", "PARENT"])(
    "vai %s thiếu quyền sửa ⇒ từ chối, KHÔNG ghi",
    async (vai) => {
      h.vai = vai;
      expect(await luuCauHinhQuaAction(HOP_LE)).toEqual({ ok: false, error: "Bạn không có quyền sửa cấu hình này" });
      expect(h.setGlobalSetting).not.toHaveBeenCalled();
      expect(h.revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("đối chứng dương: quản trị tối cao ghi được, kèm lý do để vào AuditLog", async () => {
    expect(await luuCauHinhQuaAction(HOP_LE)).toEqual({ ok: true });
    expect(h.setGlobalSetting).toHaveBeenCalledTimes(1);
    expect(h.setGlobalSetting.mock.calls[0]![1]).toEqual({
      key: "gocGiaDinh.boQua",
      value: { disc: { tat: true, monTat: [], tieuDe: "", moTa: "", nutNhan: "" } },
      reason: "Tạm dừng lời mời DISC",
      actorName: "Người thử",
    });
    expect(h.revalidatePath).toHaveBeenCalledWith("/admin/marketing/goc-gia-dinh");
  });

  it("người thiếu quyền gửi dữ liệu hỏng vẫn chỉ nhận câu «không có quyền»", async () => {
    h.vai = "MARKETING";
    expect(await luuCauHinhQuaAction({ cauHinh: 1 })).toEqual({ ok: false, error: "Bạn không có quyền sửa cấu hình này" });
  });

  it("chưa đăng nhập ⇒ từ chối", async () => {
    h.vai = null;
    expect(await luuCauHinhQuaAction(HOP_LE)).toEqual({ ok: false, error: "Chưa đăng nhập" });
    expect(h.setGlobalSetting).not.toHaveBeenCalled();
  });

  it("cờ V2 tắt ⇒ từ chối cả quản trị tối cao", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    expect((await luuCauHinhQuaAction(HOP_LE)).ok).toBe(false);
    expect(h.setGlobalSetting).not.toHaveBeenCalled();
  });

  it("thiếu lý do / mã món không có trong catalog ⇒ từ chối trước khi ghi", async () => {
    expect((await luuCauHinhQuaAction({ ...HOP_LE, lyDo: "ok" })).ok).toBe(false);
    const kq = await luuCauHinhQuaAction({ cauHinh: { disc: { monTat: ["mon-bia"] } }, lyDo: "Thử mã lạ" });
    expect(kq).toMatchObject({ ok: false, error: expect.stringContaining("disc/mon-bia") });
    expect(h.setGlobalSetting).not.toHaveBeenCalled();
  });

  it("cửa ghi chung từ chối ⇒ trả đúng câu lỗi của nó, không báo thành công", async () => {
    h.setGlobalSetting.mockResolvedValueOnce({ ok: false, error: { code: "FORBIDDEN", message: "Chỉ SUPER_ADMIN được sửa" } });
    expect(await luuCauHinhQuaAction(HOP_LE)).toEqual({ ok: false, error: "Chỉ SUPER_ADMIN được sửa" });
    expect(h.revalidatePath).not.toHaveBeenCalled();
  });
});

type Nut = { type?: unknown; props?: Record<string, unknown> };
function timProps(nut: unknown, ten: string): Record<string, unknown> | null {
  if (Array.isArray(nut)) {
    for (const n of nut) {
      const kq = timProps(n, ten);
      if (kq) return kq;
    }
    return null;
  }
  const el = nut as Nut | null;
  if (!el || typeof el !== "object" || !el.props) return null;
  if (typeof el.type === "function" && el.type.name === ten) return el.props;
  return timProps(el.props.children, ten);
}
const moTrang = (sp: { tu?: string; den?: string } = {}) => GocGiaDinhPage({ searchParams: Promise.resolve(sp) });

describe("[GGD-Q-02] cổng trang", () => {
  it("cờ V2 tắt ⇒ 404", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    await expect(moTrang()).rejects.toThrow("NOT_FOUND");
    expect(h.docDongBaoCao).not.toHaveBeenCalled();
  });

  it.each(["SALES_CSM", "TEACHER", "ACCOUNTANT"])("vai %s thiếu leads:view-all ⇒ về dashboard, không đọc lead", async (vai) => {
    h.vai = vai;
    await expect(moTrang()).rejects.toThrow("REDIRECT /dashboard");
    expect(h.docDongBaoCao).not.toHaveBeenCalled();
  });

  it.each(["CENTER_MANAGER", "MARKETING"])("vai %s xem được nhưng KHÔNG được sửa", async (vai) => {
    h.vai = vai;
    expect(timProps(await moTrang(), "FormCauHinhQua")!.duocSua).toBe(false);
  });

  it("đối chứng dương: quản trị tối cao được sửa; báo cáo đọc qua scopedDb với đúng khoảng ngày", async () => {
    const cay = await moTrang({ tu: "2026-11-01", den: "2026-11-29" });
    expect(timProps(cay, "FormCauHinhQua")!.duocSua).toBe(true);
    expect(h.scopedDb).toHaveBeenCalledWith({ userId: "u1" });
    expect(h.docDongBaoCao).toHaveBeenCalledWith({ da: "scope" }, { tu: "2026-11-01", den: "2026-11-29" });
  });

  it("đọc cấu hình lỗi ⇒ form nhận null (khoá), KHÔNG nhận «chưa tắt gì»", async () => {
    h.docCauHinhQua.mockRejectedValue(new Error("hỏng"));
    expect(timProps(await moTrang(), "FormCauHinhQua")!.banDau).toBeNull();
  });

  it("đọc lead lỗi ⇒ báo cáo nhận null, không nhận bảng toàn số 0", async () => {
    h.docDongBaoCao.mockRejectedValue(new Error("hỏng"));
    expect(timProps(await moTrang(), "BaoCaoChuyenDoi")!.baoCao).toBeNull();
  });

  it("lệnh tắt trỏ món đã gỡ khỏi mã không bị đẩy vào form (kẻo mọi lượt lưu bị từ chối)", async () => {
    h.docCauHinhQua.mockResolvedValue({ disc: { tat: false, monTat: ["mon-da-go"], tieuDe: "", moTa: "", nutNhan: "" } });
    const banDau = timProps(await moTrang(), "FormCauHinhQua")!.banDau as Record<string, { monTat: string[] }>;
    expect(banDau.disc!.monTat).toEqual([]);
  });
});
