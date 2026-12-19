// [GGD-MQ] Hai trang mở quà × cấu hình quản trị × thẻ `sr_qua`. Chạy CHÍNH hai trang; chỉ thay thẻ, catalog, renderer, DB cấu hình.
// Luật: tắt LỜI MỜI chỉ chặn người CHƯA có thẻ; tắt MỘT MÓN chặn mọi người.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const h = vi.hoisted(() => ({
  the: [] as string[],
  getSetting: vi.fn(async (_k: string): Promise<unknown> => ({})),
  mon: (id: string, bat: boolean) => ({ id, ten: `Món ${id}`, moTa: "mô tả", loai: "xem" as const, quyMo: "1 trang", bat }),
}));

vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({
  boQuaDaNhan: vi.fn(async () => h.the),
  theQuaDaNhan: vi.fn(async () => h.the.map((nguon) => ({ nguon, het: 4_102_444_800, tuLink: false }))),
}));
vi.mock("@/lib/settings/service", () => ({ getSetting: h.getSetting }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/goc-gia-dinh/qua/disc", () => ({
  BO_QUA_DISC: { nguon: "disc", ten: "Bộ DISC", moTa: "m", phienBan: "1", mon: [h.mon("a", true), h.mon("b", true), h.mon("an", false)] },
}));
vi.mock("@/components/public/goc-gia-dinh/qua/registry", () => ({
  RENDERER_QUA: { disc: { a: () => null, b: () => null, an: () => null }, "suc-khoe": {}, "tu-sach": {} },
}));
vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: function KhoiNhanQua() { return null; } }));
vi.mock("@/components/public/goc-gia-dinh/trang-mo-qua", () => ({ TrangMoQua: function TrangMoQua() { return null; } }));
vi.mock("@/components/public/goc-gia-dinh/man-mo-qua", () => ({ ManMoQua: function ManMoQua() { return null; } }));
vi.mock("@/components/public/goc-gia-dinh/khung-mon-qua", () => ({ KhungMonQua: function KhungMonQua() { return null; } }));
vi.mock("@/components/public/goc-gia-dinh/qua-tam-go", () => ({ QuaTamGo: function QuaTamGo() { return null; } }));

import TrangBo from "@/app/(public)/goc-gia-dinh/qua/[nguon]/page";
import TrangMon from "@/app/(public)/goc-gia-dinh/qua/[nguon]/[mon]/page";
import { cauHinhQuaSchema } from "./hinh";

const cauHinh = (v: unknown) => h.getSetting.mockResolvedValue(cauHinhQuaSchema.parse(v));
const TAT_LOI_MOI = { disc: { tat: true } };
const TAT_MON_A = { disc: { monTat: ["a"] } };

/** Phiếu của người CHƯA có thẻ nằm trong thẻ chặn theo mốc ẩn OD-06 (cả ba bộ từ B5): bóc lớp bọc để đọc phiếu bên trong. */
const boc = (el: ReactElement): ReactElement => ((el.type as { name?: string }).name === "ChanPhieuTheoMocAn" ? ((el.props as { children: ReactElement }).children) : el);

/** Trang trả gì: `"NOT_FOUND"` / `"REDIRECT …"`, hoặc tên component + mã các món nó nhận. */
async function ketQua(chay: () => Promise<unknown>): Promise<string> {
  try {
    const el = boc((await chay()) as ReactElement) as ReactElement<{ boQua?: { mon: { id: string }[] }; mon?: { id: string }; tenMon?: string | null; conMonKhac?: boolean; daNhan?: boolean }>;
    const ten = (el.type as { name: string }).name;
    if (ten === "QuaTamGo") return `QuaTamGo[${el.props.tenMon ?? "cả bộ"}${el.props.conMonKhac ? "|còn món khác" : ""}${el.props.daNhan ? "|đã nhận" : ""}]`;
    const mon = el.props.boQua ? el.props.boQua.mon.map((m) => m.id).join(",") : el.props.mon!.id;
    return `${ten}[${mon}]`;
  } catch (e) {
    return (e as Error).message;
  }
}
const moBo = () => ketQua(() => TrangBo({ params: Promise.resolve({ nguon: "disc" }) }));
const moMon = (mon: string) => ketQua(() => TrangMon({ params: Promise.resolve({ nguon: "disc", mon }) }));

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  vi.stubEnv("DISC_ENABLED", "true");
  h.the = [];
  h.getSetting.mockReset();
  h.getSetting.mockResolvedValue({});
});

describe("[GGD-MQ-01] trang bộ quà — gia đình ĐÃ có thẻ", () => {
  beforeEach(() => {
    h.the = ["disc"];
  });

  it("đối chứng dương: chưa tắt gì ⇒ danh sách đủ món", async () => {
    expect(await moBo()).toBe("TrangMoQua[a,b]");
  });

  it("trang đưa hạn của THẺ trên máy này xuống câu «tối đa N ngày» (thẻ mẫu hết hạn rất xa ⇒ không phải hằng số 180)", async () => {
    const el = (await TrangBo({ params: Promise.resolve({ nguon: "disc" }) })) as ReactElement<{ hanMayNgay?: number }>;
    expect(el.props.hanMayNgay).toBeGreaterThan(1000);
  });

  it("TẮT LỜI MỜI ⇒ vẫn mở được đủ món, KHÔNG 404", async () => {
    cauHinh(TAT_LOI_MOI);
    expect(await moBo()).toBe("TrangMoQua[a,b]");
  });

  it("tắt một món ⇒ món đó biến mất cả với người đã nhận", async () => {
    cauHinh(TAT_MON_A);
    expect(await moBo()).toBe("TrangMoQua[b]");
  });

  it("tắt lời mời + tắt một món ⇒ vẫn mở, thiếu món bị tắt", async () => {
    cauHinh({ disc: { tat: true, monTat: ["a"] } });
    expect(await moBo()).toBe("TrangMoQua[b]");
  });

  it("tắt HẾT các món ⇒ trang nói rõ «đang tạm gỡ», không 404 trơ, không mở nội dung", async () => {
    cauHinh({ disc: { monTat: ["a", "b"] } });
    expect(await moBo()).toBe("QuaTamGo[cả bộ|đã nhận]");
  });
});

describe("[GGD-MQ-02] trang bộ quà — người CHƯA có thẻ", () => {
  it("đối chứng dương: lời mời bật ⇒ phiếu nhận quà với đủ món", async () => {
    expect(await moBo()).toBe("KhoiNhanQua[a,b]");
  });

  it("TẮT LỜI MỜI ⇒ 404, không dẫn tới phiếu", async () => {
    cauHinh(TAT_LOI_MOI);
    expect(await moBo()).toBe("NOT_FOUND");
  });

  it("tắt một món ⇒ phiếu không hứa món đó", async () => {
    cauHinh(TAT_MON_A);
    expect(await moBo()).toBe("KhoiNhanQua[b]");
  });

  it("thẻ của BỘ KHÁC không tính là đã nhận bộ này", async () => {
    h.the = ["tu-sach", "suc-khoe"];
    cauHinh(TAT_LOI_MOI);
    expect(await moBo()).toBe("NOT_FOUND");
  });
});

describe("[GGD-MQ-02b] tắt hết món — người CHƯA có thẻ", () => {
  it("cũng thấy câu «đang tạm gỡ», KHÔNG phải phiếu nhận quà", async () => {
    cauHinh({ disc: { monTat: ["a", "b"] } });
    expect(await moBo()).toBe("QuaTamGo[cả bộ]");
  });
});

describe("[GGD-MQ-04] màn mở quà riêng `?man=mo-qua` — tham số chỉ đổi CÁCH BÀY, đứng sau mọi cổng", () => {
  const moMan = (man: string | undefined) => ketQua(() => TrangBo({ params: Promise.resolve({ nguon: "disc" }), searchParams: Promise.resolve(man === undefined ? {} : { man }) }));

  it("đã có thẻ: `mo-qua` ⇒ màn mở quà đủ món đang bật; đường gốc và giá trị lạ ⇒ bộ quà", async () => {
    h.the = ["disc"];
    cauHinh(TAT_MON_A);
    expect(await moMan("mo-qua")).toBe("ManMoQua[b]");
    expect(await moMan(undefined)).toBe("TrangMoQua[b]");
    expect(await moMan("bo")).toBe("TrangMoQua[b]");
  });

  it("CHƯA có thẻ ⇒ vẫn là phiếu nhận quà; tắt lời mời ⇒ vẫn 404", async () => {
    expect(await moMan("mo-qua")).toBe("KhoiNhanQua[a,b]");
    cauHinh(TAT_LOI_MOI);
    expect(await moMan("mo-qua")).toBe("NOT_FOUND");
  });

  it("tắt HẾT món ⇒ «đang tạm gỡ», không có màn «đã sẵn sàng»; cờ V2 tắt ⇒ 404", async () => {
    h.the = ["disc"];
    cauHinh({ disc: { monTat: ["a", "b"] } });
    expect(await moMan("mo-qua")).toBe("QuaTamGo[cả bộ|đã nhận]");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    expect(await moMan("mo-qua")).toBe("NOT_FOUND");
  });
});

describe("[GGD-MQ-05] phiếu ở trang bộ quà là trang đứng riêng; `tu=ket-qua` chỉ đổi ngữ cảnh", () => {
  const props = async (thamSo: Record<string, string>) =>
    (boc((await TrangBo({ params: Promise.resolve({ nguon: "disc" }), searchParams: Promise.resolve(thamSo) })) as ReactElement) as ReactElement<{ nguCanh?: string; trangRieng?: boolean }>).props;

  it("mặc định «trang-qua»; đúng `ket-qua` mới đổi; chuỗi lạ không đi vào phiếu", async () => {
    expect(await props({})).toMatchObject({ nguCanh: "trang-qua", trangRieng: true });
    expect(await props({ tu: "ket-qua" })).toMatchObject({ nguCanh: "ket-qua", trangRieng: true });
    expect(await props({ tu: "bmi-thua-can" })).toMatchObject({ nguCanh: "trang-qua" });
  });
});

describe("[GGD-MQ-03] trang một món", () => {
  it("đã có thẻ: đối chứng dương mở được; TẮT LỜI MỜI vẫn mở được", async () => {
    h.the = ["disc"];
    expect(await moMon("a")).toBe("KhungMonQua[a]");
    cauHinh(TAT_LOI_MOI);
    expect(await moMon("a")).toBe("KhungMonQua[a]");
  });

  it("đã có thẻ: món bị tắt ⇒ ngừng mở (trang nói rõ, có lối sang món còn lại), món còn lại vẫn mở", async () => {
    h.the = ["disc"];
    cauHinh(TAT_MON_A);
    expect(await moMon("a")).toBe("QuaTamGo[Món a|còn món khác|đã nhận]");
    expect(await moMon("b")).toBe("KhungMonQua[b]");
  });

  it("mã món không có trong catalog ⇒ 404 như cũ", async () => {
    h.the = ["disc"];
    expect(await moMon("khong-co")).toBe("NOT_FOUND");
  });

  it("chưa có thẻ, lời mời bật ⇒ về trang bộ quà như cũ", async () => {
    expect(await moMon("a")).toBe("REDIRECT /goc-gia-dinh/qua/disc");
  });

  it("chưa có thẻ, TẮT LỜI MỜI ⇒ 404 ngay, không chuyển sang phiếu", async () => {
    cauHinh(TAT_LOI_MOI);
    expect(await moMon("a")).toBe("NOT_FOUND");
  });

  it("chưa có thẻ, món bị tắt ⇒ cũng ngừng mở, không chuyển sang phiếu", async () => {
    cauHinh(TAT_MON_A);
    expect(await moMon("a")).toBe("QuaTamGo[Món a]");
  });

  it.each([[["disc"]], [[]]])("món mã để bat:false ⇒ 404 dù có thẻ hay không (thẻ %j)", async (the) => {
    h.the = the as string[];
    expect(await moMon("an")).toBe("NOT_FOUND");
  });
});

describe("[GGD-MQ-04] cờ và lỗi đọc cấu hình", () => {
  it("cờ V2 tắt ⇒ cả hai trang 404 kể cả có thẻ", async () => {
    h.the = ["disc"];
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    expect(await moBo()).toBe("NOT_FOUND");
    expect(await moMon("a")).toBe("NOT_FOUND");
  });

  it("cờ tính năng tắt ⇒ trang bộ quà 404 như trước", async () => {
    h.the = ["disc"];
    vi.stubEnv("DISC_ENABLED", "false");
    expect(await moBo()).toBe("NOT_FOUND");
  });

  it("đọc cấu hình lỗi ⇒ người đã nhận vẫn mở được catalog trong mã, món bat:false vẫn ẩn", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    h.the = ["disc"];
    h.getSetting.mockRejectedValue(new Error("DB hỏng"));
    expect(await moBo()).toBe("TrangMoQua[a,b]");
    expect(await moMon("an")).toBe("NOT_FOUND");
    log.mockRestore();
  });
});
