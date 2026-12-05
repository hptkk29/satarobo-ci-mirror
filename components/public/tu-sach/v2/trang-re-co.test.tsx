/** [GGD-TS-07] Rẽ nhánh ở `app/(public)/tu-sach/page.tsx`: cờ TẮT ⇒ đúng component và metadata đang chạy; cờ BẬT ⇒ V2. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Fragment, type ReactElement } from "react";
import TuSachPage, { generateMetadata } from "@/app/(public)/tu-sach/page";
import { TuSachTrang } from "../tu-sach-trang";
import { TuSachV2 } from "./tu-sach-v2";

vi.mock("@/lib/cong-thong-tin/doc-the", () => ({ daMoKhoa: async () => false }));

afterEach(() => vi.unstubAllEnvs());

const loaiCon = async () => {
  const el = (await TuSachPage()) as ReactElement<{ children: ReactElement<{ children: ReactElement[] }>[] }>;
  const con = el.props.children[1]!;
  return con.type === Fragment ? con.props.children[1]!.type : con.type;
};

describe("[GGD-TS-07] rẽ cờ", () => {
  it("cờ TẮT ⇒ trang cũ + tiêu đề cũ", async () => {
    vi.stubEnv("TU_SACH_ENABLED", "true");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    expect(await loaiCon()).toBe(TuSachTrang);
    expect(generateMetadata().title).toBe("Tủ sách gia đình — 20 ebook miễn phí và sách giáo khoa lớp 1–12 | Sata Robo");
  });
  it("cờ BẬT ⇒ V2; canonical giữ nguyên", async () => {
    vi.stubEnv("TU_SACH_ENABLED", "true");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    expect(await loaiCon()).toBe(TuSachV2);
    const m = generateMetadata();
    expect(String(m.title)).toContain("trò chơi lập trình Robot");
    expect(m.alternates?.canonical).toBe("https://satarobo.vn/tu-sach");
    expect(m.openGraph).toMatchObject({ url: "https://satarobo.vn/tu-sach" });
  });
});
