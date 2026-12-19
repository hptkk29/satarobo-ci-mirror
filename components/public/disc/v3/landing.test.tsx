// @vitest-environment jsdom
/**
 * [DISC-V3-LD-*] Trang giới thiệu DISC bản thử V3 (Owner 18/12/2026): cùng dữ liệu với V2, vỏ Public Site V3, và cổng bật chỉ khi
 * danh sách route V3 gọi tên `disc` (`*` không bật).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({ Barlow_Condensed: () => ({ variable: "f-barlow" }), Be_Vietnam_Pro: () => ({ variable: "f-bvp" }) }));

import { LandingDiscV3 } from "./landing";
import { ketQuaMinhHoa, nhomHienThi } from "@/lib/disc/ket-qua-cong-khai/cham";

const nhom = (["D", "I", "S", "C"] as const).map(nhomHienThi);
const dung = (moBai = true) =>
  render(
    <LandingDiscV3
      moBai={moBai}
      nhom={nhom}
      soCau="44–48"
      phut="11–16"
      haiPhan={{ baMe: { soCau: "24", phut: "5–7" }, con: { soCau: "20–24", phut: "6–9" } }}
      mau={ketQuaMinhHoa()}
    />,
  );

describe("[DISC-V3-LD-01] vỏ V3 + nội dung", () => {
  it("gốc `.pub3`, tiêu đề hỏi ba mẹ, không còn ảnh Robot ở đầu trang / mục «Bốn Robot»", () => {
    const { container } = dung();
    expect(container.querySelector(".pub3.dsc3[data-pub3='disc']")).not.toBeNull();
    expect(container.querySelector("h1")?.textContent).toBe("Ba mẹ có muốn hiểu con mình hơn không?");
    expect(container.textContent).not.toContain("Bốn Robot, bốn cách nhìn thế giới");
    expect(container.querySelector(".dsc3-dau img")).toBeNull();
    expect(within(container.querySelector(".dsc3-nhom")! as HTMLElement).getAllByRole("listitem").map((li) => li.textContent)).toEqual(nhom.map((n) => `${n.ma}${n.ten}`));
  });

  it("ba nút làm bài (đầu trang + ô mời cạnh kết quả minh hoạ + khối kêu gọi cuối) đều tới /disc/bat-dau; thứ tự khối: ba bước → làm xong → hỏi đáp → kêu gọi", () => {
    const { container } = dung();
    const lk = [...container.querySelectorAll('a[href="/disc/bat-dau"]')].map((a) => a.textContent);
    expect(lk).toEqual(["Cùng con làm bài ngay", "Cùng con làm bài ngay", "Cùng con làm bài ngay"]);
    expect(container.querySelector('[data-testid="disc-v3-moi-nhan"] a[href="/disc/bat-dau"]')).not.toBeNull();
    const h2 = [...container.querySelectorAll("h2")].map((h) => h.textContent!);
    const vt = [/^Ba bước/, /Làm xong, ba mẹ có gì trong tay/, /Về DISC và bài làm/, /Cùng con làm bài ngay hôm nay/].map((r) => h2.findIndex((t) => r.test(t)));
    expect(vt.every((i) => i >= 0)).toBe(true);
    expect([...vt].sort((a, b) => a - b)).toEqual(vt);
    expect(container.querySelector('[data-testid="disc-v2-mau"]')).not.toBeNull();
    expect(container.querySelector('a[href="/chinh-sach-bao-mat"]')).not.toBeNull();
  });

  it("chưa mở bài ⇒ nút tắt, không nói «ngay», không có khối kêu gọi cuối", () => {
    const { container } = dung(false);
    expect(container.querySelector('a[href="/disc/bat-dau"]')).toBeNull();
    expect(container.querySelector("button[disabled]")?.textContent).toBe("Cùng con làm bài");
    expect(container.querySelector(".dsc3-mo")?.textContent).not.toContain("ngay");
    expect(container.querySelector(".pub-keu-goi")).toBeNull();
    expect(container.querySelector('[data-testid="disc-v3-moi-nhan"]')).toBeNull();
  });
});

describe("[DISC-V3-LD-02] cổng bật ở page.tsx", () => {
  const s = readFileSync(resolve(process.cwd(), "app/(public)/disc/page.tsx"), "utf8");
  it("chỉ khi có bộ quà (DISC MỚI + V2 bật) VÀ danh sách route GỌI TÊN `disc` (`*` không đủ)", () => {
    expect(s).toContain("const coQua = moi && isGocGiaDinhV2Enabled();");
    expect(s).toContain('const v3 = coQua && daChuyenV3("disc", danhSachRouteV3()) && routeV3DuocGoiTen("disc");');
    expect(s.match(/daChuyenV3\(/g)).toHaveLength(1);
  });
});
