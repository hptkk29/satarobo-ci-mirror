// PS-v3 — [PUB3-ANH-01] ảnh có người (trẻ em) chỉ được dùng ở NHÓM TRANG mà `lib/pub-anh/vi-tri-dung.ts` đã ghi (QA Codex FIX-1 mục 1).
// KHÔNG thêm vị trí mới vào vi-tri-dung.ts để hợp thức hoá một ảnh: ảnh không có vị trí tương ứng thì đổi sang ảnh robot / thiết bị / không người.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { BO_ROBOT } from "@/components/public/home/home-thuan";
import { NOI_DUNG_KHOA } from "@/components/public/khoa-hoc/noi-dung-khoa";
import { dungBoRobot, dungKhoaTheoLop } from "@/lib/public-site/bindings/trang-chu";
import { ANH_MEGA_HOC_THU } from "./khung/dau-trang-dao";
import { trangTrangChu } from "./trang/trang-chu";

const GOC = resolve(process.cwd(), "components/public/v3");
const HEX32 = /\b[0-9a-f]{32}\b/g;

/** Mọi `{ loai: "thiet-ke", id }` trong props (đệ quy). */
function idAnh(giaTri: unknown, ra: string[] = []): string[] {
  if (Array.isArray(giaTri)) giaTri.forEach((x) => idAnh(x, ra));
  else if (giaTri && typeof giaTri === "object") {
    const o = giaTri as Record<string, unknown>;
    if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push(o.id);
    else Object.values(o).forEach((x) => idAnh(x, ra));
  }
  return ra;
}

/** Nhóm trang cho phép theo khối. `chon-khoa` là bản V3 của mục «Khoá học» trên Trang chủ V2 ⇒ nhận cả hai nhóm. */
const CHO_PHEP: Record<string, readonly string[]> = {
  "pub.trang-chu.hero": ["Trang chủ"],
  "pub.trang-chu.bat-dau": ["Trang chủ"],
  "pub.trang-chu.trong-buoi-hoc": ["Trang chủ"],
  "pub.trang-chu.thi-dau": ["Trang chủ"],
  "pub.trang-chu.hoi-dap": ["Trang chủ"],
  "pub.trang-chu.chon-khoa": ["Khoá học", "Trang chủ"],
  "pub.trang-chu.robot": ["Trang chủ"],
};
const co = (id: string, nhom: readonly string[]) => (VI_TRI_DUNG_ANH[id] ?? []).some((v) => nhom.includes(v));

describe("[PUB3-ANH-01] ảnh V3 đúng vị trí đã duyệt", () => {
  it("[PUB3-ANH-01a] ảnh trong cấu hình trang chủ: mỗi id có trong vi-tri-dung cho nhóm của khối", () => {
    for (const { khoi, props } of trangTrangChu.zones.main) {
      const ids = idAnh(props);
      for (const id of ids) {
        const nhom = CHO_PHEP[khoi.key];
        expect(nhom, `khối ${khoi.key} có ảnh nhưng chưa khai nhóm cho phép`).toBeDefined();
        expect(co(id, nhom!), `${khoi.key}: ${id} → ${JSON.stringify(VI_TRI_DUNG_ANH[id] ?? "KHÔNG CÓ")} không có ${nhom!.join("/")}`).toBe(true);
      }
    }
  });

  it("[PUB3-ANH-01b] ảnh do binding cấp (khoá theo lớp, bộ robot) và ảnh bảng xổ Khoá học đúng nhóm", () => {
    const khoa = dungKhoaTheoLop({ combo: null, sata3: null, sata4: null, sata5: null }, NOI_DUNG_KHOA);
    for (const k of khoa) expect(co(k.anh, CHO_PHEP["pub.trang-chu.chon-khoa"]!), `${k.slug}: ${k.anh}`).toBe(true);
    for (const b of dungBoRobot(BO_ROBOT)) for (const m of b.moHinh) expect(co(m.anh, CHO_PHEP["pub.trang-chu.robot"]!), `${m.ten}: ${m.anh}`).toBe(true);
    expect(co(ANH_MEGA_HOC_THU, ["Khoá học"]), "ảnh bảng Khoá học phải thuộc nhóm «Khoá học»").toBe(true);
  });

  it("[PUB3-ANH-01c] ảnh lớp học 029a… (chỉ duyệt cho «Tuyển dụng») KHÔNG xuất hiện ở tệp nguồn V3 nào NGOÀI khu Tuyển dụng (trang/tuyen-dung.ts, sections/tuyen-dung/**); mọi mã ảnh trong nguồn V3 đều có trong vi-tri-dung", () => {
    const tep = readdirSync(GOC, { recursive: true, encoding: "utf8" })
      .map((f) => f.replace(/\\/g, "/"))
      .filter((f) => /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f));
    for (const f of tep) {
      const ids = readFileSync(resolve(GOC, f), "utf8").match(HEX32) ?? [];
      for (const id of ids) {
        // 029a… đã được ghi cho nhóm «Tuyển dụng» (vi-tri-dung.ts) ⇒ chỉ được nằm trong CẤU HÌNH TRANG và KHỐI của chính khu Tuyển dụng; mọi tệp khác ⇒ đỏ.
        if (id.startsWith("029a2847") && !/^(trang\/tuyen-dung\.ts|sections\/tuyen-dung\/)/.test(f)) expect.fail(`${f} dùng ảnh 029a… (chỉ «Tuyển dụng»)`);
        expect(Object.hasOwn(VI_TRI_DUNG_ANH, id), `${f}: ${id} chưa có trong vi-tri-dung.ts`).toBe(true);
      }
    }
  });

  it("[PUB3-ANH-01d] ĐỐI CHỨNG: 029a… ở hero sẽ bị lưới BẮT (nhóm duy nhất của nó là «Tuyển dụng»)", () => {
    expect(VI_TRI_DUNG_ANH["029a284702854cdb0fb142cbce5bc3fb"]).toEqual(["Tuyển dụng"]);
    expect(co("029a284702854cdb0fb142cbce5bc3fb", CHO_PHEP["pub.trang-chu.hero"]!)).toBe(false);
  });
});
