// PS-v3 B2/VỀ-CHÚNG-TÔI — binding cơ sở + khối + cấu hình trang: dữ liệu thật từ lib/locations, pháp nhân đúng nhãn BCT, ảnh đúng nhóm «Về chúng tôi», một h1, cờ ở page.tsx.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { operationalLocations, SATA_ROBO_CONTACT } from "@/lib/locations";
import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { docGioiThieuCoSo } from "@/lib/public-site/bindings/gioi-thieu";
import { gioiThieuCoSoDto } from "@/lib/public-site/bindings/gioi-thieu-dto";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { DungTrang } from "../../dung-trang";
import { trangGioiThieu } from "../../trang/gioi-thieu";

const ve = (el: unknown) => renderToStaticMarkup(el as React.ReactElement);

describe("[PUB3-GT-01] binding cơ sở", () => {
  it("[PUB3-GT-01a] DTO đúng hình, số cơ sở / địa chỉ / giờ lấy từ lib/locations (repo thắng Figma)", async () => {
    const d = gioiThieuCoSoDto.parse(await docGioiThieuCoSo());
    const ds = operationalLocations();
    expect(d.coSo).toHaveLength(ds.length);
    expect(d.tieuDe).toBe(`${ds.length} CƠ SỞ TẠI ĐÀ NẴNG`);
    ds.forEach((l, i) => {
      expect(d.coSo[i]!.diaChi).toBe(l.address);
      expect(d.coSo[i]!.quan).toBe(l.district);
      expect(d.coSo[i]!.banDo).toContain(encodeURIComponent(l.address));
    });
  });

  it("[PUB3-GT-01b] pháp nhân = SATA_ROBO_CONTACT; nhãn «Địa chỉ», TUYỆT ĐỐI không «Trụ sở» (hồ sơ BCT, V2 đã chốt)", async () => {
    const d = await docGioiThieuCoSo();
    expect(d.phapNhan).toMatchObject({ maSo: SATA_ROBO_CONTACT.businessCode, coQuan: SATA_ROBO_CONTACT.businessCodeIssuer, ngayCap: SATA_ROBO_CONTACT.businessCodeIssuedAt, diaChi: SATA_ROBO_CONTACT.address });
    const html = ve(await DungTrang({ trang: trangGioiThieu, nap: { "gioi-thieu.co-so": async () => d } }));
    expect(html).toContain("Địa chỉ: ");
    expect(html).not.toMatch(/Trụ sở/i);
  });

  it("[PUB3-GT-01c] DTO là strictObject: khoá lạ ⇒ ném", async () => {
    const d = await docGioiThieuCoSo();
    expect(() => gioiThieuCoSoDto.parse({ ...d, thua: 1 })).toThrow();
  });
});

describe("[PUB3-GT-03] ảnh: mọi mã ∈ vi-tri-dung.ts và đúng nhóm «Về chúng tôi»", () => {
  const anhTrong = (x: unknown, ra: string[] = []): string[] => {
    if (Array.isArray(x)) x.forEach((m) => anhTrong(m, ra));
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push(o.id);
      else Object.values(o).forEach((m) => anhTrong(m, ra));
    }
    return ra;
  };
  it("[PUB3-GT-03a] props trang + ảnh từ binding", async () => {
    const ids = [...trangGioiThieu.zones.main.flatMap((m) => anhTrong(m.props)), ...anhTrong(await docGioiThieuCoSo())];
    expect(ids.length).toBeGreaterThan(8);
    expect([...new Set(ids)].filter((i) => !(VI_TRI_DUNG_ANH[i] ?? []).includes("Về chúng tôi"))).toEqual([]);
  });
});

describe("[PUB3-GT-04] trang", () => {
  it("[PUB3-GT-04a] props là JSON thuần", () => {
    for (const m of trangGioiThieu.zones.main) expect(timLoiPropsJson(m.props), m.khoi.key).toBeNull();
  });

  it("[PUB3-GT-04b] đúng MỘT h1, đủ tám khối, không «undefined», CTA học thử trỏ /lien-he?free-trial=true", async () => {
    const html = ve(await DungTrang({ trang: trangGioiThieu, nap: { "gioi-thieu.co-so": () => docGioiThieuCoSo() } }));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/data-pub3-khoi="/g)).toHaveLength(trangGioiThieu.zones.main.length);
    expect(html).not.toContain("undefined");
    expect(html).toContain("/lien-he?free-trial=true");
    expect(html).toContain("Chỉ đường Google Maps");
  });
});

describe("[PUB3-GT-06] đội ngũ: đủ ba chân dung thật (Owner 04/12)", () => {
  it("[PUB3-GT-06a] nhà sáng lập + HAI đồng sáng lập đều có ảnh của chính người đó (alt = tên), không ô «Ảnh đang cập nhật»", async () => {
    const html = ve(await DungTrang({ trang: trangGioiThieu, nap: { "gioi-thieu.co-so": () => docGioiThieuCoSo() } }));
    const dn = html.slice(html.indexOf("pub-gt-dn"), html.indexOf("pub-gt-cs"));
    for (const [ten, id] of [
      ["Ông Hồ Đắc Phúc", "489df08e34c7798e26f6b4dab7d78f81"],
      ["Ông Phùng Ngọc Lợi", "4209a2aaa97e9e1118e16cc04c820955"],
      ["Ông Nguyễn Khiêm", "104fdd55c4c6f6e2e0c60c89f0761366"],
    ] as const) {
      expect(dn).toMatch(new RegExp(`<img[^>]*alt="${ten}"[^>]*${id}|<img[^>]*${id}[^>]*alt="${ten}"`));
    }
    // Owner 18/12/2026: ba người ngang hàng — cả ba cùng một kiểu khung ảnh.
    expect(dn.match(/class="pub-gt-dn-the-anh"/g)).toHaveLength(3);
    expect(dn.match(/class="pub-gt-nguoi pub-gt-dn-the"/g)).toHaveLength(3);
    expect(dn).not.toContain("Ảnh đang cập nhật");
  });
});

describe("[PUB3-GT-05] page.tsx: một lời gọi cờ, JSON-LD + metadata + thân V2 giữ nguyên, ISR", () => {
  const s = readFileSync(resolve(process.cwd(), "app/(public)/ve-chung-toi/page.tsx"), "utf8").replace(/\r\n/g, "\n");
  it("[PUB3-GT-05a] nhánh cờ", () => {
    expect(s.match(/daChuyenV3\(/g)).toHaveLength(1);
    expect(s).toContain('daChuyenV3("ve-chung-toi", danhSachRouteV3())');
    expect(s).toContain("<VeChungToiNoiDung />");
    expect(s).toContain("export const revalidate = 300;");
    expect(s).not.toMatch(/revalidate = 3600/);
    expect(s).toContain("alternates: { canonical");
    expect(s).not.toMatch(/force-dynamic|searchParams|cookies\(|headers\(/);
  });
  it("[PUB3-GT-05b] JSON-LD (AboutPage + breadcrumb) nằm NGOÀI nhánh cờ ⇒ phát ở cả hai thân đúng một lần", () => {
    const i = s.indexOf("daChuyenV3(\"ve-chung-toi\"");
    expect(s.indexOf("aboutPageJsonLd()")).toBeLessThan(i);
    expect(s.indexOf("breadcrumb }")).toBeLessThan(i);
    expect(s.match(/application\/ld\+json/g)).toHaveLength(2);
  });
});
