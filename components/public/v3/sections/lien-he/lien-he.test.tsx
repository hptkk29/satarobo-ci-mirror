// PS-v3 B1/LIÊN-HỆ — binding + khối + cấu hình trang: dữ liệu thật từ lib/locations đi qua DTO, bộ chọn cơ sở CSS khớp id, ảnh đúng vị trí, một h1, cờ ở page.tsx, JSON-LD V2 giữ nguyên.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tachGioMoCua } from "@/lib/co-so-thuan";
import { SATA_ROBO_CONTACT, SATA_ROBO_PHONE, operationalLocations } from "@/lib/locations";
import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { docLienHe } from "@/lib/public-site/bindings/lien-he";
import { lienHeDto } from "@/lib/public-site/bindings/lien-he-dto";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { trangLienHe } from "../../trang/lien-he";
import { CoSo } from "./co-so";
import { Dau } from "./dau";
import { MangXaHoi } from "./mang-xa-hoi";

const ve = (el: React.ReactElement) => renderToStaticMarkup(el);
const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8");
const CO_SO_PROPS = { tieuDe: "TÌM CƠ SỞ GẦN NHÀ", anh: { loai: "thiet-ke", id: "ae64602080af6eeebb18341c8404c4e4" } as const, anhAlt: "Linh vật robot Sata Robo" };
const DAU_PROPS = {
  tieuDe: "BA MẸ CẦN TƯ VẤN?\nSATA ROBO GỌI LẠI NGAY",
  dan: "Chọn cách liên hệ thuận tiện nhất cho ba mẹ.",
  ghiChuZalo: "Nhanh nhất",
  ghiChuEmail: "Hợp tác",
  form: { tieuDe: "ĐẶT BUỔI HỌC THỬ 1-1", thanhCongTieuDe: "Cảm ơn ba mẹ!", nhanGuiThem: "Gửi thêm" },
};

describe("[PUB3-LH-01] giờ mở cửa tách từ chuỗi thật", () => {
  it("[PUB3-LH-01a] «T3 - CN: 8:00 - 21:00» ⇒ một dòng khoảng ngày + một dòng «Thứ 2 · Nghỉ» (đúng bảng giờ của Figma)", () => {
    expect(tachGioMoCua("T3 - CN: 8:00 - 21:00")).toEqual([
      { ngay: "Thứ 3 – Chủ nhật", gio: "8:00 – 21:00" },
      { ngay: "Thứ 2", gio: "Nghỉ" },
    ]);
  });
  it("[PUB3-LH-01b] cả tuần mở ⇒ không có dòng nghỉ; dạng lạ ⇒ giữ nguyên văn, KHÔNG đoán", () => {
    expect(tachGioMoCua("T2 - CN: 7:00 - 20:00")).toEqual([{ ngay: "Thứ 2 – Chủ nhật", gio: "7:00 – 20:00" }]);
    expect(tachGioMoCua("Theo lịch hẹn")).toEqual([{ ngay: "", gio: "Theo lịch hẹn" }]);
  });
});

describe("[PUB3-LH-02] binding", () => {
  it("[PUB3-LH-02a] đọc từ lib/locations (REPO THẮNG): số điện thoại, email, mạng xã hội, đủ cơ sở; DTO qua zod", async () => {
    const d = lienHeDto.parse(await docLienHe());
    expect(d.dienThoai).toBe(SATA_ROBO_PHONE.hien);
    expect(d.dienThoaiTho).toBe(SATA_ROBO_PHONE.tho);
    expect(d.zaloHref).toBe(SATA_ROBO_PHONE.zalo);
    expect(d.email).toBe(SATA_ROBO_CONTACT.emails.general);
    expect(d.mangXaHoi.map((m) => m.href)).toEqual([SATA_ROBO_CONTACT.facebook, SATA_ROBO_CONTACT.youtube]);
    expect(d.coSo).toHaveLength(operationalLocations().length);
    expect(d.coSo[0]!.ten).toMatch(/^Sata Robo /);
    expect(d.coSo[0]!.hrefBanDo).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(d.phanHoi).toBe("Phản hồi trong vòng 30 phút trong giờ làm việc");
    expect(d.gioLamViec).toBe("8:00 – 21:00 · Thứ 3 – Chủ nhật");
  });
});

describe("[PUB3-LH-03] khối vẽ ra", () => {
  const nap = async () => ({ "lien-he": await docLienHe() });

  it("[PUB3-LH-03a] đầu trang: MỘT h1; ba kênh là liên kết thật (Zalo, tel:, mailto:); form có mặt với id dang-ky; không số liệu bịa", async () => {
    const html = ve(<Dau props={DAU_PROPS} data={await nap()} />);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(`href="${SATA_ROBO_PHONE.zalo}"`);
    expect(html).toContain(`href="tel:${SATA_ROBO_PHONE.tho}"`);
    expect(html).toContain(`href="mailto:${SATA_ROBO_CONTACT.emails.general}"`);
    expect(html).toContain('id="dang-ky"');
    expect(html).toContain("<form");
    expect(html).toContain(SATA_ROBO_PHONE.hien);
    expect(html).toContain("8:00 – 21:00 · Thứ 3 – Chủ nhật");
  });

  it("[PUB3-LH-03b] cơ sở: radio và nhãn khớp id mà CSS dùng; mỗi chi tiết mang data-cs; địa chỉ + giờ + «Nghỉ» + liên kết bản đồ ra từ dữ liệu", async () => {
    const html = ve(<CoSo props={CO_SO_PROPS} data={await nap()} />);
    const css = doc("components/public/v3/sections/lien-he/pub3-lien-he.css");
    operationalLocations().forEach((l, i) => {
      expect(html, `radio ${i}`).toContain(`id="pub-lh-cs-${i}"`);
      expect(html, `nhãn ${i}`).toContain(`for="pub-lh-cs-${i}"`);
      expect(html).toContain(`data-cs="${i}"`);
      expect(html).toContain(l.address);
      expect(css).toContain(`#pub-lh-cs-${i}:checked`);
    });
    expect(html).toContain("Giờ mở cửa");
    expect(html).toContain("Nghỉ");
    expect(html).toContain("Chỉ đường Google Maps");
    expect(html.match(/<input[^>]*type="radio"[^>]*checked/g)).toHaveLength(1);
    // ảnh cơ sở = robot/thiết bị (thay ảnh lớp học có trẻ em — Owner 01/12): mỗi cơ sở có khung ảnh với alt
    expect(html.match(/pub-lh-co-so-anh/g)).toHaveLength(operationalLocations().length);
    expect(html).toContain('alt="Linh vật robot Sata Robo"');
    expect(html).toMatch(/href="https:\/\/www\.google\.com\/maps[^"]*"[^>]*rel="noopener noreferrer"|rel="noopener noreferrer"[^>]*href="https:\/\/www\.google\.com\/maps/);
  });

  it("[PUB3-LH-03c] mạng xã hội: liên kết mở tab mới có rel an toàn và nhãn nói rõ «mở tab mới»", async () => {
    const html = ve(<MangXaHoi props={{ tieuDe: "KẾT NỐI", moTa: "m" }} data={await nap()} />);
    expect(html).toContain(`href="${SATA_ROBO_CONTACT.facebook}"`);
    expect(html).toContain(`href="${SATA_ROBO_CONTACT.youtube}"`);
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(2);
    expect(html).toContain("Facebook Sata Robo (mở tab mới)");
  });

  it("[PUB3-LH-03d] data sai hình ⇒ khối ném (không vẽ nửa vời)", () => {
    expect(() => ve(<CoSo props={{ ...CO_SO_PROPS, tieuDe: "X" }} data={{ "lien-he": { lung: 1 } }} />)).toThrow();
  });
});

describe("[PUB3-LH-04] cấu hình trang + ảnh + cờ + SEO", () => {
  const anhTrong = (x: unknown, ra: string[] = []): string[] => {
    if (Array.isArray(x)) x.forEach((v) => anhTrong(v, ra));
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push(o.id);
      else Object.values(o).forEach((v) => anhTrong(v, ra));
    }
    return ra;
  };

  it("[PUB3-LH-04a] MỌI mã ảnh dùng ở trang liên hệ đã được ghi cho nhóm «Liên hệ» (lib/pub-anh/vi-tri-dung.ts); ảnh cơ sở là robot/thiết bị, KHÔNG ảnh trẻ em", () => {
    const ids = trangLienHe.zones.main.flatMap((m) => anhTrong(m.props));
    expect(ids.length).toBeGreaterThanOrEqual(1);
    for (const id of ids) expect(VI_TRI_DUNG_ANH[id], id).toContain("Liên hệ");
    // ảnh lớp học có trẻ em của cơ sở (Figma) tuyệt đối không dùng ở trang này
    expect(ids).not.toContain("13da897c33250d37f7f5ee9047ef2b1b");
    expect(ids).not.toContain("c677879211312a5ef81bc9af29c69e92");
    const nguon = ["dau", "co-so", "mang-xa-hoi"].map((k) => doc(`components/public/v3/sections/lien-he/${k}/index.tsx`)).join("\n") + doc("components/public/v3/ui/lien-he-form-v3.tsx");
    // không nhúng mã ảnh viết tay trong khối
    expect(nguon).not.toMatch(/\b[0-9a-f]{32}\b/);
  });

  it("[PUB3-LH-04b] props là JSON thuần; khoá trang đúng; page.tsx có ĐÚNG MỘT lời gọi theo cờ, giữ revalidate 60 và metadata", () => {
    for (const m of trangLienHe.zones.main) expect(timLoiPropsJson(m.props)).toBeNull();
    const p = doc("app/(public)/lien-he/page.tsx");
    expect(p.match(/daChuyenV3\(/g)).toHaveLength(1);
    expect(p).toContain('daChuyenV3("lien-he", danhSachRouteV3())');
    expect(p).toMatch(/export const revalidate = 60;/);
    expect(p).toContain("export const metadata");
    expect(p).not.toMatch(/force-dynamic|searchParams|cookies\(|headers\(/);
  });

  it("[PUB3-LH-04c] cả V2 và V3 phát JSON-LD qua CÙNG một thành phần ⇒ bật cờ không đổi JSON-LD", () => {
    expect(doc("app/(public)/lien-he/page.tsx")).toContain("<JsonLdLienHe />");
    expect(doc("components/public/v3/trang/lien-he-v3.tsx")).toContain("<JsonLdLienHe />");
  });

  it("[PUB3-LH-04d] giữ hợp đồng gửi: form V3 chỉ dùng `dungPayloadLienHe` + `POST /api/leads` (không tự dựng payload); `leadCreateSchema` không bị sửa trong PR này", () => {
    const f = doc("components/public/v3/ui/lien-he-form-v3.tsx");
    expect(f).toContain("dungPayloadLienHe(");
    expect(f).toContain('fetch("/api/leads"');
    expect(f).not.toMatch(/parentName|childName|consentMarketing/);
  });
});
