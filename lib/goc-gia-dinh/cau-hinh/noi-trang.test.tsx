// [GGD-NOI] Dây nối cấu hình quản trị → ba trang tính năng + lối «Mở quà đã nhận» (phía máy chủ). Chạy CHÍNH các trang với catalog THẬT;
// chỉ thay DB cấu hình và hộp cookie — thẻ `sr_qua` được ký và kiểm bằng mã thật.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react";

const h = vi.hoisted(() => ({ getSetting: vi.fn(async (_k: string): Promise<unknown> => ({})), the: null as string | null }));
vi.mock("@/lib/settings/service", () => ({ getSetting: h.getSetting }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (ten: string) => (ten === "sr_qua" && h.the ? { value: h.the } : undefined) }) }));
vi.mock("@/lib/cong-thong-tin/doc-the", () => ({ daMoKhoa: async () => false }));

import TrangBatDau from "@/app/(public)/disc/bat-dau/page";
import TrangSucKhoe from "@/app/(public)/suc-khoe/page";
import TrangTuSach from "@/app/(public)/tu-sach/page";
import { ThanhQuaDaNhan } from "@/components/public/goc-gia-dinh/thanh-qua-da-nhan";
import { GET } from "@/app/api/goc-gia-dinh/qua-da-nhan/route";
import { NGUON_QUA, type BoQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { getSigningSecret } from "@/lib/security/signing-key";
import { cauHinhQuaSchema } from "./hinh";

const cauHinh = (v: unknown) => h.getSetting.mockResolvedValue(cauHinhQuaSchema.parse(v));
const capThe = (boQua: NguonQua[]) => (h.the = kyTheQua({ boQua, bayGio: new Date(), khoa: getSigningSecret() }));

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("NEXTAUTH_SECRET", "n".repeat(48));
  // W15: trang DISC mới theo cờ riêng DISC_MOI_ENABLED — lời mời quà ở /disc/bat-dau là trạng thái S4 (DISC MỚI ∧ V2).
  for (const co of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "DISC_MOI_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"]) vi.stubEnv(co, "true");
  h.the = null;
  h.getSetting.mockReset();
  h.getSetting.mockResolvedValue({});
});
afterEach(() => vi.unstubAllEnvs());

/** Mọi giá trị của prop `boQua` có trong cây trang (đi qua fragment). */
function boQuaTrongCay(nut: ReactNode, ra: (BoQua | null)[] = []): (BoQua | null)[] {
  if (Array.isArray(nut)) for (const x of nut) boQuaTrongCay(x, ra);
  else if (isValidElement(nut)) {
    const props = nut.props as { boQua?: BoQua | null; children?: ReactNode };
    if ("boQua" in props) ra.push(props.boQua ?? null);
    boQuaTrongCay(props.children, ra);
  }
  return ra;
}

const TRANG: readonly [NguonQua, string, () => Promise<ReactNode>][] = [
  [
    "disc",
    "/disc/bat-dau",
    async () => {
      const el = TrangBatDau() as ReactElement<Record<string, unknown>>;
      return el.type === Fragment ? el : (el.type as (p: unknown) => Promise<ReactNode>)(el.props);
    },
  ],
  ["suc-khoe", "/suc-khoe", async () => TrangSucKhoe({ searchParams: Promise.resolve({}) })],
  ["suc-khoe", "/suc-khoe?mo=so-gia-dinh", async () => TrangSucKhoe({ searchParams: Promise.resolve({ mo: "so-gia-dinh" }) })],
  ["tu-sach", "/tu-sach", async () => TrangTuSach()],
];

describe.each(TRANG)("[GGD-NOI-01] %s — trang %s lấy lời mời theo cấu hình quản trị", (nguon, _duong, mo) => {
  it("đối chứng dương: chưa sửa gì ⇒ mời đúng các món mã đang bật, không mang chữ riêng", async () => {
    const [bo, ...thua] = boQuaTrongCay(await mo());
    expect(thua).toEqual([]);
    expect(bo?.mon.map((m) => m.id)).toEqual(boQuaDangBat(nguon)!.mon.map((m) => m.id));
    expect(bo?.loiMoi).toBeUndefined();
  });
  it("sửa tiêu đề + chữ nút ở quản trị ⇒ trang nhận đúng chữ đó", async () => {
    cauHinh({ [nguon]: { tieuDe: "Tiêu đề QT", nutNhan: "Nút QT" } });
    expect(boQuaTrongCay(await mo())[0]?.loiMoi).toEqual({ tieuDe: "Tiêu đề QT", moTa: null, nutNhan: "Nút QT" });
  });
  it("tắt lời mời ⇒ trang không còn gì để mời", async () => {
    cauHinh({ [nguon]: { tat: true } });
    expect(boQuaTrongCay(await mo())).toEqual([null]);
  });
  it("tắt một món ⇒ lời mời không hứa món đó", async () => {
    const dau = boQuaDangBat(nguon)!.mon[0]!.id;
    cauHinh({ [nguon]: { monTat: [dau] } });
    expect(boQuaTrongCay(await mo())[0]?.mon.map((m) => m.id)).not.toContain(dau);
  });
});

describe("[GGD-NOI-02] cờ V2 TẮT ⇒ ba trang không đọc cấu hình quà", () => {
  it("không lượt getSetting nào", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    TrangBatDau();
    await TrangSucKhoe({ searchParams: Promise.resolve({}) });
    await TrangTuSach();
    expect(h.getSetting).not.toHaveBeenCalled();
  });
});

const api = async () => {
  const r = await GET();
  return r.status === 200 ? ((await r.json()) as { boQua: string[] }).boQua : r.status;
};
describe("[GGD-NOI-03] lối mở lại quà — chỉ theo thẻ hợp lệ, dùng phép người đã nhận (khu «Quà của gia đình», menu)", () => {
  it("[HF4-D3] banner đầu trang tính năng đã GỠ: không vẽ gì kể cả khi thẻ hợp lệ — quyền vẫn còn ở API", async () => {
    capThe(["disc", "suc-khoe", "tu-sach"]);
    for (const n of NGUON_QUA) expect(ThanhQuaDaNhan({ nguon: n }), n).toBeNull();
    expect(await api()).toEqual(["disc", "suc-khoe", "tu-sach"]);
  });
  it("không thẻ ⇒ không lối nào", async () => {
    expect(await api()).toEqual([]);
  });
  it("có thẻ đúng bộ ⇒ đúng bộ đó; bộ khác không có", async () => {
    capThe(["tu-sach"]);
    expect(await api()).toEqual(["tu-sach"]);
  });
  it("TẮT LỜI MỜI không giấu lối mở lại của người đã nhận", async () => {
    capThe(["disc"]);
    cauHinh({ disc: { tat: true } });
    expect(await api()).toEqual(["disc"]);
  });
  it("gỡ hết món ⇒ không còn gì để mở ⇒ không bày lối vào", async () => {
    capThe(["disc"]);
    cauHinh({ disc: { monTat: boQuaDangBat("disc")!.mon.map((m) => m.id) } });
    expect(await api()).toEqual([]);
  });
  it("tính năng tắt ⇒ không bày lối vào bộ đó", async () => {
    capThe(["disc", "suc-khoe"]);
    vi.stubEnv("DISC_ENABLED", "false");
    expect(await api()).toEqual(["suc-khoe"]);
  });
  it("thẻ giả / thẻ ký bằng khoá khác ⇒ không tin", async () => {
    h.the = kyTheQua({ boQua: ["disc"], bayGio: new Date(), khoa: "k".repeat(48) });
    expect(await api()).toEqual([]);
    h.the = "disc,tu-sach";
    expect(await api()).toEqual([]);
  });
  it("cờ V2 tắt ⇒ API 404; phản hồi không cho đệm", async () => {
    capThe(["disc"]);
    expect((await GET()).headers.get("cache-control")).toBe("private, no-store");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    expect(await api()).toBe(404);
  });
});

describe("[GGD-NOI-04] dây nối trong mã", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  it.each(["app/(public)/layout.tsx", "app/not-found.tsx", "app/(public)/goc-gia-dinh/layout.tsx"])("%s KHÔNG đọc cookie (route ISR sẽ lỗi 500 — sự cố 30/10)", (p) => {
    expect(doc(p)).not.toMatch(/from ["']next\/headers["']|boQuaDaNhan|cacBoQuaMoLaiDuoc/);
  });
  it.each(["app/(public)/disc/page.tsx", "app/(public)/disc/bat-dau/page.tsx"])("%s không còn banner quà đã nhận (HF4-D3)", (p) => {
    expect(doc(p)).not.toMatch(/ThanhQuaDaNhan/);
    expect(doc(p)).not.toMatch(/boQuaDangBat/);
  });
  it.each([
    "app/(public)/disc/page.tsx",
    "app/(public)/disc/bat-dau/page.tsx",
    "app/(public)/suc-khoe/page.tsx",
    "app/(public)/tu-sach/page.tsx",
  ])("%s không còn banner quà đã nhận (HF4-D3), không đọc thẳng catalog để mời", (p) => {
    expect(doc(p)).not.toMatch(/<ThanhQuaDaNhan/);
    expect(doc(p)).not.toMatch(/boQuaDangBat/);
  });
});
