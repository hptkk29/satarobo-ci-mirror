// @vitest-environment jsdom
/**
 * [GGD-KC-*] Cờ V2: trang Góc gia đình KHÔNG bị che — không cụm nút nổi, không thanh đáy «Đặt học thử», không popup mời học, không dải
 * quét của fx.js. Quyết định KHÔNG được lấy từ cờ trong layout chung.
 *
 * Lỗi đã tái hiện (29/11): trang tĩnh dựng lúc build (không có cờ) ⇒ layout mang cờ V2 = false, GIỮ NGUYÊN khi chuyển trang trong trình
 * duyệt ⇒ sang `/suc-khoe` vẫn còn nút nổi và popup đè lên. Bài này mô phỏng đúng ca đó: khung chung không nhận cờ nào, chỉ trang đích
 * (khung khu Góc gia đình, đọc cờ lúc chạy) báo tín hiệu.
 */
import { existsSync, readFileSync } from "node:fs";
import { posix, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";

let duong = "/ve-chung-toi";
vi.mock("next/navigation", () => ({ usePathname: () => duong }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode; className?: string }) => <a {...p}>{p.children}</a> }));

import { FloatingCta } from "./floating-cta";
import { PopupHocThu11 } from "./popup-hoc-thu-1-1";
import { KhungTrangGocGiaDinh } from "./goc-gia-dinh/khung-trang";

type W = Window & { __noBoot?: boolean; __sataFx?: number };
const DU_CHATBOT = { coSo: [{ code: "CS1", name: "Cơ sở 1", address: "211 Nguyễn Hữu Thọ" }], khoaQuanTam: ["Sata3"] };

/** Khung chung của layout public: KHÔNG có prop cờ V2 nào — đúng thứ mà một trang tĩnh «đóng băng» đang giữ. */
function KhungChung({ children }: { children: React.ReactNode }) {
  return (
    <div className="page">
      <main>{children}</main>
      <FloatingCta discEnabled congThongTin={{ tuSach: true, sucKhoe: true }} chatbot={DU_CHATBOT} />
      <PopupHocThu11 />
    </div>
  );
}
const trangTinh = () => (
  <KhungChung>
    <p key="tinh">Về chúng tôi</p>
  </KhungChung>
);
const trangGoc = () => (
  <KhungChung>
    <KhungTrangGocGiaDinh key="goc">
      <h1>Sức khỏe cả nhà</h1>
    </KhungTrangGocGiaDinh>
  </KhungChung>
);

const fab = () => document.querySelector(".fab");
const mbar = () => document.querySelector(".mbar");
const popup = () => document.querySelector('[aria-labelledby="popup-hoc-thu-title"]');
const troi = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.unstubAllEnvs();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  duong = "/ve-chung-toi";
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  delete (window as W).__noBoot;
});

describe("[GGD-KC-01] layout mang cờ «tắt» (đóng băng lúc build) + trang đích báo BẬT lúc chạy", () => {
  it.each(["/suc-khoe", "/tu-sach", "/disc/bat-dau", "/goc-gia-dinh/qua/disc"])("trang tĩnh → %s: hết nút nổi, hết thanh đáy, popup không bật", (dich) => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    const r = render(trangTinh());
    expect(fab()).not.toBeNull();
    expect(mbar()).not.toBeNull();
    troi(19_000); // popup sắp bật (hẹn 20 giây)
    duong = dich;
    r.rerender(trangGoc());
    expect(fab()).toBeNull();
    expect(mbar()).toBeNull();
    expect(screen.queryByText(/đặt học thử miễn phí/i)).toBeNull();
    troi(180_000);
    expect(popup()).toBeNull();
    expect((window as W).__noBoot).toBe(true);
  });

  it("popup ĐANG mở ở trang tĩnh ⇒ sang trang Góc gia đình thì đóng", () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    const r = render(trangTinh());
    troi(21_000);
    expect(popup()).not.toBeNull();
    duong = "/suc-khoe";
    r.rerender(trangGoc());
    expect(popup()).toBeNull();
  });

  it("rời trang Góc gia đình ⇒ mọi thứ trở lại (chứng minh việc ẩn là do tín hiệu, không phải hỏng)", () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    duong = "/suc-khoe";
    const r = render(trangGoc());
    expect(fab()).toBeNull();
    duong = "/ve-chung-toi";
    r.rerender(trangTinh());
    expect(fab()).not.toBeNull();
    expect(mbar()).not.toBeNull();
    expect((window as W).__noBoot).toBeUndefined();
    troi(21_000);
    expect(popup()).not.toBeNull();
  });

  it.each(["/suc-khoe", "/tu-sach"])("ĐỐI CHỨNG cờ TẮT lúc chạy, %s ⇒ y như cũ: còn nút nổi, thanh đáy, popup vẫn bật", (dich) => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    duong = dich;
    render(trangGoc());
    expect(document.querySelector("[data-ggd-v2]")).toBeNull();
    expect(fab()).not.toBeNull();
    expect(mbar()).not.toBeNull();
    expect((window as W).__noBoot).toBeUndefined();
    troi(21_000);
    expect(popup()).not.toBeNull();
  });
});

describe("[GGD-KC-02] lượt vẽ máy chủ: CSS ẩn nút nổi ngay, chưa cần JavaScript", () => {
  const css = readFileSync(resolve(process.cwd(), "components/public/pub-design/phan-bo-sung.css"), "utf8");
  const dong = css.split(/\r?\n/).filter((d) => d.startsWith(".page:has([data-ggd-v2])"));

  const khop = (v2: boolean) => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", v2 ? "true" : "");
    duong = "/suc-khoe";
    document.body.innerHTML = renderToString(trangGoc());
    const chon = dong[0]!.slice(0, dong[0]!.indexOf("{"));
    const ra = [".fab", ".mbar"].map((c) => document.querySelector(c)?.matches(chon) ?? "không vẽ");
    document.body.innerHTML = "";
    return ra;
  };

  it("HTML máy chủ vẫn có .fab/.mbar nhưng quy tắc ẩn khớp khi trang tự đánh dấu; cờ tắt thì không khớp", () => {
    expect(dong).toHaveLength(1);
    expect(dong[0]).toMatch(/\{display:none!important\}$/);
    expect(khop(true)).toEqual([true, true]);
    expect(khop(false)).toEqual([false, false]);
  });

  it("tệp CSS đó được nạp cho mọi trang public (PubRoot)", () => {
    expect(readFileSync(resolve(process.cwd(), "components/public/pub-root.tsx"), "utf8")).toContain('import "@/components/public/pub-design/phan-bo-sung.css";');
  });
});

describe("[GGD-KC-03] fx.js thật tôn trọng __noBoot", () => {
  /** Chạy CHÍNH `public/pub/fx.js` trong jsdom, ở lượt mở THỨ HAI của tab (lượt có dải quét): lớp phủ trên DOM là bằng chứng. */
  function chayFx(noBoot: boolean): boolean {
    document.body.innerHTML = '<div class="page sr-pub"></div>';
    const w = window as W & { __sataLite?: boolean };
    delete w.__sataFx;
    w.__sataLite = false; // chế độ máy yếu thoát trước đoạn này ⇒ ca «không thấy gì» sẽ xanh mà chẳng kiểm gì
    if (noBoot) w.__noBoot = true;
    else delete w.__noBoot;
    window.sessionStorage.setItem("sata-boot", "1");
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    vi.stubGlobal("requestAnimationFrame", () => 0);
    new Function(readFileSync(resolve(process.cwd(), "public/pub/fx.js"), "utf8"))();
    const co = document.querySelector(".fx-wipe") !== null;
    document.body.innerHTML = "";
    delete w.__sataLite;
    return co;
  }

  it("không có __noBoot thì có dải quét phủ trang; có __noBoot thì không", () => {
    try {
      expect(chayFx(false), "đối chứng dương: dải quét phải hiện khi không chặn").toBe(true);
      expect(chayFx(true)).toBe(false);
    } finally {
      vi.clearAllTimers();
      delete (window as W).__sataFx;
    }
  });
});

describe("[GGD-KC-04] dây nối: khung chung KHÔNG đọc cờ V2; bốn khu tự đọc lúc chạy", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

  it.each(["app/(auth)/layout.tsx", "app/not-found.tsx", "components/public/pub-root.tsx", "components/public/header.tsx", "components/public/floating-cta.tsx", "components/public/popup-hoc-thu-1-1.tsx", "components/public/pub-design/pub-fx.tsx"])(
    "%s không đọc cờ V2 (trang tĩnh sẽ nướng nó vào bản dựng)",
    (p) => {
      expect(doc(p)).not.toMatch(/isGocGiaDinhV2Enabled|GOC_GIA_DINH_V2_ENABLED\b(?![^\n]*\*)/);
    },
  );

  /**
   * NGOẠI LỆ DUY NHẤT (Điều phối duyệt 30/11/2026, lát 9; hồ sơ 05 mục 7): layout công khai đọc cờ V2 ĐÚNG MỘT LẦN để quyết có chèn thẻ
   * `<AnLoiMoiSom />` (script phải đứng trước header — QA L7-04). Trang tĩnh nướng giá trị này vào bản dựng; chỉ an toàn VÌ CẢ HAI:
   *  (a) `/suc-khoe` là trang ĐỘNG (ca «khu /suc-khoe» ngay dưới khẳng định) nên ở đó cờ được đọc lúc chạy;
   *  (b) script KHÔNG LÀM GÌ ở mọi đường dẫn khác (`[SK-SOM-01]` khẳng định) nên thẻ nướng thừa hay thiếu ở trang tĩnh đều vô hại.
   * Mất một trong hai điều đó thì phải bỏ ngoại lệ. Lời đọc cờ thứ hai trong tệp này, hay đọc cho việc khác, đều đỏ.
   */
  it("app/(public)/layout.tsx chỉ đọc cờ V2 ở đúng dòng dựng <AnLoiMoiSom />", () => {
    const s = doc("app/(public)/layout.tsx");
    expect(s.match(/isGocGiaDinhV2Enabled\s*\(/g)).toHaveLength(1);
    // Đúng hai lần nhắc tên: dòng import và lời gọi đó. Gán bí danh / truyền hàm đi nơi khác sẽ thành lần thứ ba.
    expect(s.match(/isGocGiaDinhV2Enabled/g)).toHaveLength(2);
    const dongGoi = s.split(/\r?\n/).filter((d) => /isGocGiaDinhV2Enabled\s*\(/.test(d)).map((d) => d.trim());
    expect(dongGoi).toEqual(["{isGocGiaDinhV2Enabled() && isSucKhoeEnabled() ? <AnLoiMoiSom /> : null}"]);
    expect(s).not.toMatch(/GOC_GIA_DINH_V2_ENABLED/);
    // Không lách bằng cách đẩy việc đọc cờ vào trong thành phần.
    expect(doc("components/public/suc-khoe/an-loi-moi-som.tsx")).not.toMatch(/isGocGiaDinhV2Enabled|GOC_GIA_DINH_V2_ENABLED|process\.env|@\/lib\/flags/);
  });

  /**
   * `[GGD-KC-05]` (đồng bộ Figma, Điều phối duyệt 30/11): trang chủ (ISR) đọc cờ V2 ĐÚNG MỘT LẦN để dựng đoạn «Góc gia đình». Trang chủ
   * không phải khung giữ nguyên qua chuyển trang, nên chỉ lệch tối đa một chu kỳ dựng lại (≤ 60 giây). Không nới sang tệp nào khác.
   */
  it("[GGD-KC-05] app/(public)/page.tsx chỉ đọc cờ V2 ở đúng dòng dựng đoạn Góc gia đình", () => {
    const s = doc("app/(public)/page.tsx");
    expect(s.match(/isGocGiaDinhV2Enabled\s*\(/g)).toHaveLength(1);
    expect(s.match(/isGocGiaDinhV2Enabled/g)).toHaveLength(2);
    const dongGoi = s.split(/\r?\n/).filter((d) => /isGocGiaDinhV2Enabled\s*\(/.test(d)).map((d) => d.trim());
    expect(dongGoi).toHaveLength(1);
    expect(dongGoi[0]).toMatch(/^\{isGocGiaDinhV2Enabled\(\) \? <KhoiGocGiaDinhTrangChu .*\/> : null\}$/);
    expect(s).not.toMatch(/GOC_GIA_DINH_V2_ENABLED/);
  });

  /**
   * Ngoại lệ của trang chủ chỉ đứng được khi việc đọc cờ KHÔNG bị đẩy xuống dưới (QA đợt vá 4): khối «Góc gia đình» và MỌI tệp nó kéo theo
   * (đi hết cây `import`, tính lại mỗi lượt chạy) không được đọc cờ V2, biến môi trường hay mô-đun cờ — như layout công khai ở trên.
   */
  it("[GGD-KC-05] khối trang chủ và mọi tệp nó kéo theo không tự đọc cờ V2 / biến môi trường", () => {
    const goc = "components/public/goc-gia-dinh/v2/khoi-trang-chu.tsx";
    const co = (p: string) => existsSync(resolve(process.cwd(), p));
    const tim = (tu: string, d: string) => {
      const b = d.startsWith("@/") ? d.slice(2) : posix.join(posix.dirname(tu), d);
      return [".tsx", ".ts", "/index.tsx", "/index.ts", ""].map((x) => b + x).find((p) => /\.tsx?$/.test(p) && co(p));
    };
    // import … from · export … from · import "x" · import("x"). Bỏ `import type` (không chạy lúc dựng trang).
    const NHAP = /(?:^|\n)[ \t]*(?:import|export)[ \t\r\n]+(?!type\b)[^;'"]*?\bfrom[ \t\r\n]*["']([^"']+)["']|(?:^|\n)[ \t]*import[ \t]*["']([^"']+)["']|\bimport\([ \t\r\n]*["']([^"']+)["']/g;
    const cay = new Set<string>();
    const khongGiai: string[] = [];
    const hang = [goc];
    while (hang.length) {
      const t = hang.pop()!;
      if (cay.has(t)) continue;
      cay.add(t);
      for (const m of doc(t).matchAll(NHAP)) {
        const d = (m[1] ?? m[2] ?? m[3])!;
        if (!/^(@\/|\.)/.test(d) || /\.(css|json|svg|png|webp)$/.test(d)) continue;
        const f = tim(t, d);
        if (f) hang.push(f);
        else khongGiai.push(`${t} → ${d}`);
      }
    }
    // Đối chứng: bộ dò không mù — đi được nhiều tầng, không bỏ sót đường nhập nào.
    expect(khongGiai).toEqual([]);
    expect(cay.size).toBeGreaterThanOrEqual(15);
    for (const t of ["components/public/goc-gia-dinh/v2/hinh-loi-vao.tsx", "components/public/goc-gia-dinh/v2/phong.ts", "components/public/pub-design/pub-anh.tsx", "lib/disc/ket-qua-cong-khai/cham.ts"]) expect([...cay]).toContain(t);
    const viPham = [...cay].filter((t) => /isGocGiaDinhV2Enabled|GOC_GIA_DINH_V2_ENABLED|process\.env|["']@\/lib\/flags["']|\/flags["']/.test(doc(t)));
    expect(viPham).toEqual([]);
  });

  it.each(["disc", "suc-khoe", "tu-sach", "goc-gia-dinh"])("khu /%s có layout ĐỘNG bọc khung tự đọc cờ", (khu) => {
    const s = doc(`app/(public)/${khu}/layout.tsx`);
    expect(s).toMatch(/^export const dynamic = "force-dynamic";$/m);
    // FA2-W1: ba khu có kết quả (/disc /suc-khoe /tu-sach) thêm MỘT dấu «khách chưa đăng nhập» (máy chủ, `khach-goc-gia-dinh.tsx`) bên trong khung; hub giữ nguyên.
    const coDauKhach = khu !== "goc-gia-dinh";
    // FA2-W-HS: ba khu thêm MỘT `<BeTuHoSo />` (máy chủ, `be-tu-ho-so.tsx`) ngay sau dấu khách.
    // FA2-W2: /suc-khoe thêm MỘT dấu «PH đã xác minh được gửi kết quả của bé» (máy chủ, `ph-nhan-ket-qua-goc-gia-dinh.tsx`), đứng ngay sau dấu khách; hai khu còn lại không có.
    expect(s).toMatch(coDauKhach ? /return \(\s*<KhungTrangGocGiaDinh>\s*<DanhDauKhachGocGiaDinh \/>\s*<BeTuHoSo \/>\s*(?:<DanhDauPhNhanKetQuaGocGiaDinh \/>\s*)?<TaiKhoanGocGiaDinh>(?:\{children\}|\s*(?:\{\/\*[^\n]*\*\/\}\s*)?<div data-sentry-block="" className="contents">\{children\}<\/div>\s*)<\/TaiKhoanGocGiaDinh>\s*<\/KhungTrangGocGiaDinh>\s*\);/ : /return <KhungTrangGocGiaDinh>\{children\}<\/KhungTrangGocGiaDinh>;/);
  });
});
