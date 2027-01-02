import { describe, expect, it } from "vitest";
import { docBoQuaTrongThe, kyTheQua } from "./the-qua";

const KHOA = "khoa-test-dai-hon-ba-muoi-hai-ky-tu-0000";
const LUC = new Date("2026-11-29T08:00:00Z");

describe("thẻ nhận quà", () => {
  const the = kyTheQua({ boQua: ["tu-sach", "disc"], bayGio: LUC, khoa: KHOA, tuoiGiay: 60 });

  it("[GGD-THE-01] đọc lại đúng bộ đã cấp", () => {
    expect(docBoQuaTrongThe(the, { bayGio: LUC, khoa: KHOA })).toEqual(["disc", "tu-sach"]);
  });

  it("[GGD-THE-02] sai khoá, sửa nội dung, hết hạn, rác ⇒ không cấp gì", () => {
    expect(docBoQuaTrongThe(the, { bayGio: LUC, khoa: `${KHOA}x` })).toEqual([]);
    const [, chuKy] = the.split(".");
    const gia = Buffer.from(JSON.stringify({ v: 1, g: ["suc-khoe"], e: 9999999999 })).toString("base64url");
    expect(docBoQuaTrongThe(`${gia}.${chuKy}`, { bayGio: LUC, khoa: KHOA })).toEqual([]);
    expect(docBoQuaTrongThe(the, { bayGio: new Date(LUC.getTime() + 61_000), khoa: KHOA })).toEqual([]);
    expect(docBoQuaTrongThe("abc", { bayGio: LUC, khoa: KHOA })).toEqual([]);
    expect(docBoQuaTrongThe(`${the}.thua`, { bayGio: LUC, khoa: KHOA })).toEqual([]);
  });
});
