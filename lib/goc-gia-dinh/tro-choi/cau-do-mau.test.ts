/** [GGD-CD-*] Đáp án câu đố xem thử được TÍNH LẠI bằng máy, không so với chữ gõ tay. */
import { describe, expect, it } from "vitest";
import { CAU_DO_MAU, SAN_GIAY } from "./cau-do-mau";
import { buoc, docBanDo, trangThaiDau } from "./engine";

const cau = (id: string) => CAU_DO_MAU.find((c) => c.id === id)!;
const chon = (id: string) => cau(id).luaChon[cau(id).dung];

describe("[GGD-CD] câu đố xem thử", () => {
  it("đủ bốn câu, mỗi câu có đúng một chỉ số đáp án hợp lệ, lựa chọn không trùng, có giải thích", () => {
    expect(CAU_DO_MAU.map((c) => c.id)).toEqual(["day-so", "ai-nuoi-ca", "robot-giay", "hinh-lap"]);
    for (const c of CAU_DO_MAU) {
      expect(new Set(c.luaChon).size).toBe(c.luaChon.length);
      expect(c.luaChon[c.dung]).toBeDefined();
      expect(c.giaiThich.length).toBeGreaterThan(30);
    }
  });

  it("[GGD-CD-01] dãy số: sinh từ quy tắc hiệu tăng 1", () => {
    const day = [2];
    for (let d = 1; day.length < 6; d++) day.push(day[day.length - 1]! + d);
    expect(cau("day-so").de).toContain(day.slice(0, 5).join(" · "));
    expect(chon("day-so")).toBe(String(day[5]));
  });

  it("[GGD-CD-02] suy luận: vét cạn 6 cách chia ⇒ đúng MỘT nghiệm", () => {
    const vat = ["mèo", "chó", "cá"];
    const nghiem: string[][] = [];
    for (const a of vat) for (const b of vat) for (const c of vat) {
      if (new Set([a, b, c]).size < 3) continue;
      if (a === "chó" || a === "cá" || b === "cá") continue;
      nghiem.push([a, b, c]);
    }
    expect(nghiem).toHaveLength(1);
    expect(chon("ai-nuoi-ca")).toBe(["An", "Bình", "Chi"][nghiem[0]!.indexOf("cá")]);
  });

  it("[GGD-CD-03] lập trình giấy: engine thật đưa Robot tới ô giữa cạnh phải", () => {
    const b = docBanDo(SAN_GIAY.ban.map((d, i) => (i === 0 ? "T.." : d))); // trạm đặt ở góc không đi qua
    let tt = trangThaiDau(b);
    for (const l of SAN_GIAY.lenh) {
      const r = buoc(b, tt, l);
      expect(r.ket).toBe("di");
      tt = r.tt;
    }
    expect([tt.x, tt.y]).toEqual([2, 1]);
    expect(chon("robot-giay")).toBe("Ô giữa cạnh bên phải");
    expect(cau("robot-giay").de).toContain("Tiến, Tiến, Quay trái, Tiến");
  });

  it("[GGD-CD-04] hình lặp: chu kỳ 4", () => {
    const day = cau("hinh-lap").de.match(/[▲●■]/g)!;
    const chuKy = [1, 2, 3, 4, 5].find((k) => day.every((h, i) => h === day[i % k]))!;
    expect(chuKy).toBe(4);
    expect(chon("hinh-lap")).toBe(day[day.length % chuKy]);
  });
});
