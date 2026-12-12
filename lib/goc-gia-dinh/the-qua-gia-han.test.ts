/**
 * [GGD-HAN-*] Link mở lại KHÔNG tự gia hạn vô hạn (kiểm toán W13/F4, đã đo: mở link 90 ngày ⇒ thẻ 180 ngày ⇒ link mới 90 ngày tính
 * từ hôm nay, lặp mãi). Thẻ sinh từ link không sống quá hạn của link; link dựng từ thẻ đó không vượt hạn gốc. Thẻ từ phiếu thật như cũ.
 */
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { docBoQuaTrongThe, docTheQua, kyTheQua, TUOI_THE_QUA_GIAY } from "./the-qua";
import { docLinkMoLai, hanMayConLaiNgay, kyLinkMoLai, linkMoLaiChoThe, HAN_LINK_MO_LAI_NGAY } from "./server/link-mo-lai";

const KHOA = "khoa-test-dai-hon-ba-muoi-hai-ky-tu-0000";
const GOC = new Date("2026-11-30T00:00:00Z");
const NGAY = 86_400;
const sau = (ngay: number) => new Date(GOC.getTime() + ngay * NGAY * 1000);
const s = (d: Date) => Math.floor(d.getTime() / 1000);

/** Đúng phép /mo làm: mở link trên máy đang giữ `theCu` (null = máy mới). */
function moLink(token: string, theCu: string | null, luc: Date) {
  const link = docLinkMoLai(token, { bayGio: luc, khoa: KHOA });
  if (!link.ok) return null;
  const cu = docTheQua(theCu, { bayGio: luc, khoa: KHOA });
  return kyTheQua({ boQua: [], giu: [...cu, ...link.boQua.map((nguon) => ({ nguon, het: link.het, tuLink: true }))], bayGio: luc, khoa: KHOA });
}
/** Đúng phép phiếu nhận quà làm. */
function guiPhieu(nguon: "disc" | "suc-khoe" | "tu-sach", theCu: string | null, luc: Date) {
  const cu = docTheQua(theCu, { bayGio: luc, khoa: KHOA });
  return kyTheQua({ boQua: [nguon, ...cu.filter((x) => !x.tuLink).map((x) => x.nguon)], giu: cu.filter((x) => x.tuLink), bayGio: luc, khoa: KHOA });
}
const hetCua = (the: string, luc: Date) => Object.fromEntries(docTheQua(the, { bayGio: luc, khoa: KHOA }).map((x) => [x.nguon, x.het]));
const tokenCua = (duongDan: string) => new URL(duongDan, "https://x.test").searchParams.get("t")!;

describe("[GGD-HAN-01] chuỗi link → thẻ → link không bao giờ vượt hạn của link đầu", () => {
  it("chuyển tiếp 20 chặng, mỗi chặng cách 10 ngày ⇒ chết đúng hạn gốc", () => {
    let link = kyLinkMoLai({ boQua: ["disc"], bayGio: GOC, khoa: KHOA });
    const hanGoc = s(sau(HAN_LINK_MO_LAI_NGAY));
    let chang = 0;
    for (let ngay = 0; ngay <= 200; ngay += 10) {
      const the = moLink(link, null, sau(ngay));
      if (!the) break;
      chang += 1;
      expect(hetCua(the, sau(ngay))).toEqual({ disc: hanGoc });
      const moi = linkMoLaiChoThe("disc", docTheQua(the, { bayGio: sau(ngay), khoa: KHOA }), { bayGio: sau(ngay), khoa: KHOA });
      if (!moi) break;
      link = tokenCua(moi.duongDan);
      expect(docLinkMoLai(link, { bayGio: sau(ngay), khoa: KHOA })).toMatchObject({ ok: true, het: hanGoc });
      // Số ngày bày ra không bao giờ nói quá phần còn lại.
      expect(moi.hanNgay).toBe(HAN_LINK_MO_LAI_NGAY - ngay);
    }
    expect(chang).toBe(9); // ngày 0..80; ngày 90 link hết hạn
    expect(docLinkMoLai(link, { bayGio: sau(HAN_LINK_MO_LAI_NGAY), khoa: KHOA })).toEqual({ ok: false, lyDo: "HET_HAN" });
  });

  it("còn chưa tới một ngày ⇒ không bày nút (không hứa «0 ngày»)", () => {
    const the = moLink(kyLinkMoLai({ boQua: ["disc"], bayGio: GOC, khoa: KHOA }), null, GOC)!;
    const luc = sau(HAN_LINK_MO_LAI_NGAY - 0.5);
    expect(linkMoLaiChoThe("disc", docTheQua(the, { bayGio: luc, khoa: KHOA }), { bayGio: luc, khoa: KHOA })).toBeNull();
    expect(linkMoLaiChoThe("tu-sach", docTheQua(the, { bayGio: GOC, khoa: KHOA }), { bayGio: GOC, khoa: KHOA })).toBeNull(); // chưa nhận bộ đó
  });
});

describe("[GGD-HAN-03] «máy này giữ quyền mở quà tối đa N ngày» đọc từ thẻ trên máy (QA L7-07)", () => {
  const han = (the: string, luc: Date, nguon: "disc" | "tu-sach" = "disc") => hanMayConLaiNgay(nguon, docTheQua(the, { bayGio: luc, khoa: KHOA }), luc);

  it("máy mở bằng link: số ngày còn lại làm tròn XUỐNG, cùng số với dòng link", () => {
    const the = moLink(kyLinkMoLai({ boQua: ["disc"], bayGio: GOC, khoa: KHOA }), null, GOC)!;
    const luc = new Date(GOC.getTime() + 3000);
    expect(han(the, luc)).toBe(89);
    expect(linkMoLaiChoThe("disc", docTheQua(the, { bayGio: luc, khoa: KHOA }), { bayGio: luc, khoa: KHOA })!.hanNgay).toBe(89);
    expect(han(the, sau(HAN_LINK_MO_LAI_NGAY - 0.5))).toBe(0);
  });

  it("máy tự để số: vừa nhận vẫn là 180; về sau không bao giờ nói ít hơn thật; bộ chưa nhận ⇒ không có số", () => {
    const the = guiPhieu("disc", null, GOC);
    expect(han(the, new Date(GOC.getTime() + 3000))).toBe(180);
    expect(han(the, sau(99.5))).toBe(81);
    expect(han(the, GOC, "tu-sach")).toBeUndefined();
  });
});

describe("[GGD-HAN-02] mở link không làm mới bộ đang có; phiếu thật giữ hành vi cũ", () => {
  it("máy đã có quà từ phiếu (còn 10 ngày) mở link bộ KHÁC ⇒ bộ cũ vẫn hết đúng ngày cũ", () => {
    const theCu = guiPhieu("suc-khoe", null, GOC);
    const luc = sau(170);
    const the = moLink(kyLinkMoLai({ boQua: ["disc"], bayGio: luc, khoa: KHOA }), theCu, luc)!;
    expect(hetCua(the, luc)).toEqual({ disc: s(sau(170 + HAN_LINK_MO_LAI_NGAY)), "suc-khoe": s(sau(180)) });
    expect(docBoQuaTrongThe(the, { bayGio: sau(181), khoa: KHOA })).toEqual(["disc"]);
  });

  it("link ngắn hơn quà đang giữ của CHÍNH bộ đó ⇒ giữ hạn dài (không cắt quà đã nhận)", () => {
    const theCu = guiPhieu("disc", null, GOC);
    const the = moLink(kyLinkMoLai({ boQua: ["disc"], bayGio: GOC, khoa: KHOA }), theCu, sau(1))!;
    expect(hetCua(the, sau(1))).toEqual({ disc: s(GOC) + TUOI_THE_QUA_GIAY });
    expect(docTheQua(the, { bayGio: sau(1), khoa: KHOA })[0]!.tuLink).toBe(false);
  });

  it("gửi phiếu cho bộ khác KHÔNG kéo dài bộ mở bằng link; gửi phiếu cho CHÍNH bộ đó thì được đủ 180 ngày", () => {
    const tuLink = moLink(kyLinkMoLai({ boQua: ["disc"], bayGio: GOC, khoa: KHOA }), null, GOC)!;
    const khac = guiPhieu("tu-sach", tuLink, sau(5));
    expect(hetCua(khac, sau(5))).toEqual({ disc: s(sau(90)), "tu-sach": s(sau(5)) + TUOI_THE_QUA_GIAY });
    const chinh = guiPhieu("disc", khac, sau(6));
    expect(hetCua(chinh, sau(6))).toEqual({ disc: s(sau(6)) + TUOI_THE_QUA_GIAY, "tu-sach": s(sau(6)) + TUOI_THE_QUA_GIAY });
  });

  it("thẻ từ phiếu thật: nội dung y như trước, và link của nó vẫn 90 ngày kể từ lúc tạo", () => {
    const the = guiPhieu("disc", null, GOC);
    expect(JSON.parse(Buffer.from(the.split(".")[0]!, "base64url").toString())).toEqual({ v: 1, g: ["disc"], e: s(GOC) + TUOI_THE_QUA_GIAY });
    const luc = sau(150);
    const moi = linkMoLaiChoThe("disc", docTheQua(the, { bayGio: luc, khoa: KHOA }), { bayGio: luc, khoa: KHOA })!;
    expect(moi.hanNgay).toBe(HAN_LINK_MO_LAI_NGAY);
  });

  it("cookie phát TRƯỚC bản vá (không có hạn riêng) vẫn đọc được", () => {
    const payload = Buffer.from(JSON.stringify({ v: 1, g: ["tu-sach"], e: s(sau(100)) })).toString("base64url");
    const cu = `${payload}.${createHmac("sha256", KHOA).update(`qua.v1.${payload}`).digest("base64url")}`;
    expect(docTheQua(cu, { bayGio: GOC, khoa: KHOA })).toEqual([{ nguon: "tu-sach", het: s(sau(100)), tuLink: false }]);
  });

  it("ba bộ, mỗi bộ một hạn riêng và đều từ link ⇒ thẻ vẫn trong trần độ dài, đọc đủ", () => {
    let the: string | null = null;
    (["disc", "suc-khoe", "tu-sach"] as const).forEach((n, i) => {
      the = moLink(kyLinkMoLai({ boQua: [n], bayGio: sau(i), khoa: KHOA }), the, sau(i));
    });
    expect(the!.length).toBeLessThanOrEqual(400);
    expect(docBoQuaTrongThe(the, { bayGio: sau(3), khoa: KHOA })).toEqual(["disc", "suc-khoe", "tu-sach"]);
  });
});
