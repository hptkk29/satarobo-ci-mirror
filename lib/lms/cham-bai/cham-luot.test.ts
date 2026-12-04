import { describe, expect, it } from "vitest";

import { idMu } from "./chieu";
import { chamCauHopNhat, chamLuotThi, lamTronDiem, laCauConCho, type HangTraLoi, type KetQuaChamHopNhat } from "./cham-luot";
import { chuanChu, chuanChuMoRong, soChu } from "./chuan-chu";
import { MA_DANG, chuanHoaCau, type CauHoiGoc, type MaDang } from "./chuan-hoa";
import { moTaDapAnChoNguoiCham, moTaTraLoiChoNguoiCham } from "./mo-ta-tra-loi";
import { chuanSo } from "@/lib/assignments/lam-bai";
import type { TraLoi } from "./cham";

/**
 * [ENG] MOBILE-25 — ENGINE CHẤM DUY NHẤT, đủ 13 dạng + `CODE`, và MỌI đầu vào mà hai bộ luật cũ (web / ứng dụng) từng cho hai kết quả khác nhau
 * (đo trên mã `f862a89a7`: `E:/tmp/mobile25-do-truoc/bang-truoc.json`). Chạy trong `test:unit` (CI gương). Thuần, không DB.
 */
const HAT = "hat-thu";
const lc = (n: number, dung: number[]) => Array.from({ length: n }, (_, i) => ({ id: `c${i + 1}`, order: i + 1, text: `LC ${i + 1}`, isCorrect: dung.includes(i + 1) }));
const cau = (type: string, o: Partial<CauHoiGoc> = {}): CauHoiGoc => ({ id: "q", type, text: "Đề", correctAnswer: null, meta: null, choices: [], points: 2, ...o });
const mu = (loai: string, i: number) => idMu(HAT, "q", loai, i);

const BAN_DO = { rows: 4, cols: 4, walls: [[1, 1]], goal: [0, 2], start: [2, 0], dir: "N" };
const PALETTE = [{ id: "di", label: "Đi", kind: "move" }, { id: "phai", label: "Phải", kind: "turnR" }, { id: "lap2", label: "Lặp 2", kind: "repeat", times: 2 }];

type Ca = { goc: CauHoiGoc; dung: TraLoi; sai: TraLoi | null };
const BANG: Record<MaDang, Ca> = {
  chon_mot: { goc: cau("MULTIPLE_CHOICE", { choices: lc(3, [1]) }), dung: { dang: "chon_mot", luaChonId: "c1" }, sai: { dang: "chon_mot", luaChonId: "c2" } },
  chon_nhieu: { goc: cau("MULTIPLE_CHOICE", { meta: { ui: "multiple" }, choices: lc(3, [1, 2]) }), dung: { dang: "chon_nhieu", luaChonIds: ["c2", "c1"] }, sai: { dang: "chon_nhieu", luaChonIds: ["c1"] } },
  dung_sai: { goc: cau("TRUE_FALSE", { choices: lc(2, [1]) }), dung: { dang: "dung_sai", luaChonId: "c1" }, sai: { dang: "dung_sai", luaChonId: "c2" } },
  ngan: { goc: cau("SHORT_ANSWER", { correctAnswer: "robot" }), dung: { dang: "ngan", vanBan: " Robot " }, sai: { dang: "ngan", vanBan: "rô bốt" } },
  tu_luan: { goc: cau("ESSAY"), dung: { dang: "tu_luan", vanBan: "bài" }, sai: null },
  dien_khuyet: { goc: cau("FILL_BLANK", { text: "Robot có ___ bánh", meta: { answers: ["bốn"] } }), dung: { dang: "dien_khuyet", cho: ["Bốn"] }, sai: { dang: "dien_khuyet", cho: ["hai"] } },
  ghep_cap: { goc: cau("MATCHING", { meta: { pairs: [{ left: "T1", right: "P1" }, { left: "T2", right: "P2" }] } }), dung: { dang: "ghep_cap", cap: [{ traiId: mu("t", 0), phaiId: mu("p", 0) }, { traiId: mu("t", 1), phaiId: mu("p", 1) }] }, sai: { dang: "ghep_cap", cap: [{ traiId: mu("t", 0), phaiId: mu("p", 1) }, { traiId: mu("t", 1), phaiId: mu("p", 0) }] } },
  sap_xep: { goc: cau("ORDERING", { meta: { items: ["B1", "B2", "B3"] } }), dung: { dang: "sap_xep", thuTu: [mu("m", 0), mu("m", 1), mu("m", 2)] }, sai: { dang: "sap_xep", thuTu: [mu("m", 2), mu("m", 1), mu("m", 0)] } },
  nop_san_pham: { goc: cau("VIDEO"), dung: { dang: "nop_san_pham", tepIds: ["ve1"] }, sai: null },
  phan_loai: { goc: cau("CLASSIFY", { meta: { groups: [{ id: "g1", name: "N1" }, { id: "g2", name: "N2" }], cards: [{ id: "a", text: "A", group: "g1" }, { id: "b", text: "B", group: "g2" }] } }), dung: { dang: "phan_loai", gan: [{ theId: mu("c", 0), nhomId: mu("n", 0) }, { theId: mu("c", 1), nhomId: mu("n", 1) }] }, sai: { dang: "phan_loai", gan: [{ theId: mu("c", 0), nhomId: mu("n", 1) }, { theId: mu("c", 1), nhomId: mu("n", 0) }] } },
  chon_tren_hinh: { goc: cau("HOTSPOT", { meta: { image: { url: "private:exam-img/a.png", w: 400, h: 300 }, regions: [{ shape: "rect", x: 0.1, y: 0.1, w: 0.2, h: 0.2 }] } }), dung: { dang: "chon_tren_hinh", diem: [{ x: 0.2, y: 0.2 }] }, sai: { dang: "chon_tren_hinh", diem: [{ x: 0.9, y: 0.9 }] } },
  nhap_so: { goc: cau("NUMERIC", { meta: { value: "60", tolerance: "0.5", unit: "cm" } }), dung: { dang: "nhap_so", giaTri: "60.5", donVi: "cm" }, sai: { dang: "nhap_so", giaTri: "61", donVi: "cm" } },
  sap_khoi_lenh: { goc: cau("BLOCK_PROGRAM", { meta: { palette: PALETTE, grid: BAN_DO, maxBlocks: 6 } }), dung: { dang: "sap_khoi_lenh", chuongTrinh: [{ khoiId: "lap2", con: [{ khoiId: "di" }] }, { khoiId: "phai" }, { khoiId: "lap2", con: [{ khoiId: "di" }] }] }, sai: { dang: "sap_khoi_lenh", chuongTrinh: [{ khoiId: "di" }] } },
};

/** Dòng như ỨNG DỤNG lưu (cấu trúc + hai cột cũ cho dạng đơn giản). */
const hangApp = (tl: TraLoi): HangTraLoi => ({
  answerData: tl,
  selectedChoiceIds: tl.dang === "chon_mot" || tl.dang === "dung_sai" ? [tl.luaChonId] : tl.dang === "chon_nhieu" ? tl.luaChonIds : [],
  textAnswer: tl.dang === "ngan" || tl.dang === "tu_luan" ? tl.vanBan.trim() : null,
});
/** Dòng như WEB lưu (chỉ hai cột cũ). */
const hangWeb = (o: Partial<HangTraLoi>): HangTraLoi => ({ answerData: null, selectedChoiceIds: [], textAnswer: null, ...o });

const tom = (k: KetQuaChamHopNhat) => (k.trangThai === "cho_cham" ? `CHO:${k.lyDo}` : `${k.dung ? "DUNG" : "SAI"}:${k.diem}`);
const cham = (goc: CauHoiGoc, hang: HangTraLoi | null) => tom(chamCauHopNhat(goc, hang, HAT));
const CHAM_TAY: MaDang[] = ["tu_luan", "nop_san_pham"];
const AI_CUNG_LAM_DUOC: MaDang[] = ["chon_mot", "chon_nhieu", "dung_sai", "ngan"];

describe("[ENG] đủ 13 dạng", () => {
  it("[ENG-01] bảng ca phủ đúng 13 dạng, và mỗi đề chuẩn hoá ra đúng dạng đó", () => {
    expect(Object.keys(BANG).sort()).toEqual([...MA_DANG].sort());
    for (const d of MA_DANG) {
      const r = chuanHoaCau(BANG[d].goc);
      expect(r.ok && r.cau.dang, d).toBe(d);
    }
  });

  it.each(MA_DANG.map((d) => [d] as const))("[ENG-02] %s: trả lời đúng ⇒ máy cho đủ điểm (dạng chấm tay ⇒ chờ giáo viên)", (d) => {
    expect(cham(BANG[d].goc, hangApp(BANG[d].dung))).toBe(CHAM_TAY.includes(d) ? "CHO:CHAM_TAY" : "DUNG:2");
  });

  it.each(MA_DANG.filter((d) => !CHAM_TAY.includes(d)).map((d) => [d] as const))("[ENG-03] %s: trả lời sai (đọc được) ⇒ sai thật, 0 điểm (trả lời ngắn: cả hai phép so đều sai)", (d) => {
    expect(cham(BANG[d].goc, hangApp(BANG[d].sai!))).toBe("SAI:0");
  });

  it.each(MA_DANG.map((d) => [d] as const))("[ENG-04] %s: BỎ TRỐNG, KHÔNG bằng chứng ⇒ chỉ dạng giao diện nào cũng làm được mới tính 0; dạng khác chờ giáo viên", (d) => {
    const mong = CHAM_TAY.includes(d) ? "CHO:CHAM_TAY" : AI_CUNG_LAM_DUOC.includes(d) ? "SAI:0" : "CHO:BO_TRONG_CHUA_XAC_NHAN";
    expect([cham(BANG[d].goc, null), cham(BANG[d].goc, hangWeb({}))]).toEqual([mong, mong]);
  });

  it.each(MA_DANG.map((d) => [d] as const))("[ENG-14] %s: BỎ TRỐNG trong lượt mà câu khác do ỨNG DỤNG lưu ⇒ kết quả Y HỆT như không có dấu vết nào (MOBILE-32: không còn bằng chứng tính cho cả lượt)", (d) => {
    const mong = CHAM_TAY.includes(d) ? "CHO:CHAM_TAY" : AI_CUNG_LAM_DUOC.includes(d) ? "SAI:0" : "CHO:BO_TRONG_CHUA_XAC_NHAN";
    const de = [{ ...BANG.chon_mot.goc, id: "a" }, { ...BANG[d].goc, id: "x" }];
    const r = chamLuotThi({ de, traLoi: new Map([["a", hangApp(BANG.chon_mot.dung)]]), hat: HAT });
    expect([tom(r.cau[0]!.kq), tom(r.cau[1]!.kq)]).toEqual(["DUNG:2", mong]);
  });

  const CAU_TRUC: MaDang[] = ["dien_khuyet", "ghep_cap", "sap_xep", "phan_loai", "chon_tren_hinh", "nhap_so", "sap_khoi_lenh"];
  it.each(CAU_TRUC.map((d) => [d] as const))("[ENG-05] %s: chữ gõ ở ô chữ (không đọc được thành cấu trúc) ⇒ chờ giáo viên, KHÔNG 0 điểm", (d) => {
    expect(cham(BANG[d].goc, hangWeb({ textAnswer: "em gõ chữ" }))).toBe("CHO:KHONG_DOC_DUOC");
  });

  it("[ENG-06] chọn một đáp án mà lưu HAI lựa chọn ⇒ chờ giáo viên (không 0, không lấy ô đầu); id lựa chọn lạ / dạng lệch / cấu trúc hỏng cũng vậy", () => {
    const q = BANG.chon_mot.goc;
    expect(cham(q, hangWeb({ selectedChoiceIds: ["c1", "c2"] }))).toBe("CHO:KHONG_DOC_DUOC");
    expect(cham(q, hangWeb({ selectedChoiceIds: ["khong-co"] }))).toBe("CHO:KHONG_DOC_DUOC");
    expect(cham(q, hangApp({ dang: "chon_nhieu", luaChonIds: ["c1"] }))).toBe("CHO:KHONG_DOC_DUOC");
    expect(cham(BANG.dien_khuyet.goc, { answerData: { dang: "dien_khuyet" }, selectedChoiceIds: [], textAnswer: null })).toBe("CHO:KHONG_DOC_DUOC");
    expect(cham(BANG.dien_khuyet.goc, hangApp({ dang: "dien_khuyet", cho: ["a", "b"] }))).toBe("CHO:KHONG_DOC_DUOC");
  });

  it("[ENG-07] dòng chỉ có hai cột cũ (web) cho 4 dạng đơn giản chấm Y HỆT dòng của ứng dụng", () => {
    for (const d of AI_CUNG_LAM_DUOC) {
      for (const tl of [BANG[d].dung, BANG[d].sai!]) {
        const a = hangApp(tl);
        expect(cham(BANG[d].goc, hangWeb({ selectedChoiceIds: a.selectedChoiceIds, textAnswer: a.textAnswer })), d).toBe(cham(BANG[d].goc, a));
      }
    }
  });

  it.each([
    ["thừa khoảng trắng giữa từ", "robot di", "robot  di"],
    ["tab + xuống dòng", "robot di", "\trobot\n\r di \n"],
    ["cách không ngắt U+00A0 và cách rộng U+3000", "robot di", "\u00a0robot\u3000di\u202f"],
    ["Unicode tổ hợp (NFD) ở câu trả lời", "điều khiển", "điều khiển".normalize("NFD")],
    ["Unicode tổ hợp (NFD) ở đáp án", "điều khiển".normalize("NFD"), "điều khiển"],
    ["hoa/thường (như trước)", "Điều Khiển", "ĐIỀU khiển"],
  ])("[ENG-08] trả lời ngắn khớp SAU CHUẨN HOÁ thì ĐÚNG: %s", (_t, dapAn, nhap) => {
    const q = cau("SHORT_ANSWER", { correctAnswer: dapAn });
    expect([cham(q, hangWeb({ textAnswer: nhap })), cham(q, hangApp({ dang: "ngan", vanBan: nhap }))]).toEqual(["DUNG:2", "DUNG:2"]);
  });

  it.each([
    ["thiếu dấu", "bốn", "bon"],
    ["đ khác d", "đi", "di"],
    ["dấu câu", "robot", "robot."],
    ["phẩy khác chấm", "1,5", "1.5"],
    ["dính hai chữ", "robot di", "robotdi"],
    ["không NFKC: chữ toàn chiều", "robot", "ｒobot"],
    ["không NFKC: số mũ", "m2", "m²"],
    ["dấu thanh khác hẳn chứ không phải vị trí (hỏi ≠ ngã)", "hoả", "hoã"],
    ["đổi dấu ở cặp không phải oa/oe/uy (sắc ≠ huyền)", "cá", "cà"],
  ])("[ENG-15] KHÔNG tự nới: %s ⇒ sai 0 (khác thật, không phải chỉ khác vị trí dấu / ký tự vô hình)", (_t, dapAn, nhap) => {
    expect(soChu(dapAn, nhap)).toBe("lech");
    expect(cham(cau("SHORT_ANSWER", { correctAnswer: dapAn }), hangWeb({ textAnswer: nhap }))).toBe("SAI:0");
  });

  // MOBILE-32 (P1-1) — «gần đúng»: chỉ khác vị trí dấu thanh ở oa/oe/uy hoặc ký tự rộng-bằng-không ⇒ KHÔNG 0, KHÔNG tự cho đúng ⇒ chờ giáo viên.
  const GAN: [string, string, string][] = [
    ["hoà / hòa", "hoà", "hòa"],
    ["khoẻ / khỏe", "khoẻ", "khỏe"],
    ["thuỷ / thủy", "thuỷ", "thủy"],
    ["thuý / thúy", "thuý", "thúy"],
    ["hoạ sĩ / họa sĩ", "hoạ sĩ", "họa sĩ"],
    ["Uỷ Ban / ỦY ban (hoa-thường cộng vị trí dấu)", "Uỷ Ban", "ỦY ban"],
    ["U+200B ở đáp án giáo viên (dán từ Word/Zalo)", "to\u200bán", "toán"],
    ["U+200B ở bài học viên", "robot", "ro\u200bbot"],
    ["U+200C", "robot", "rob\u200cot"],
    ["U+200D", "robot", "r\u200dobot"],
    ["U+00AD (nối mềm)", "robot", "ro\u00adbot"],
    ["U+FEFF giữa chữ (không phải khoảng trắng hai đầu)", "robot", "ro\ufeffbot"],
    ["vô hình CỘNG vị trí dấu", "hoà\u200b", "hòa"],
  ];
  it.each(GAN)("[ENG-21] trả lời ngắn, gần đúng — %s ⇒ chờ giáo viên (không 0), ở CẢ ứng dụng lẫn web, CẢ hai chiều đáp án/bài làm", (_t, a, b) => {
    for (const [dapAn, nhap] of [[a, b], [b, a]] as const) {
      expect(chuanChu(dapAn), "luật chấm hiện tại phải cho hai chuỗi KHÁC nhau (nếu bằng nhau thì ca này chạy không)").not.toBe(chuanChu(nhap));
      expect(soChu(dapAn, nhap)).toBe("gan");
      const q = cau("SHORT_ANSWER", { correctAnswer: dapAn });
      expect([cham(q, hangWeb({ textAnswer: nhap })), cham(q, hangApp({ dang: "ngan", vanBan: nhap }))]).toEqual(["CHO:CHU_GAN_DUNG", "CHO:CHU_GAN_DUNG"]);
    }
  });

  it("[ENG-22] khớp THEO LUẬT HIỆN TẠI vẫn ĐÚNG như cũ; gần đúng KHÔNG BAO GIỜ tự thành ĐÚNG", () => {
    const q = (a: string) => cau("SHORT_ANSWER", { correctAnswer: a });
    expect(cham(q("hòa"), hangWeb({ textAnswer: " HÒA " }))).toBe("DUNG:2");
    expect(cham(q("hoà"), hangWeb({ textAnswer: "hoà".normalize("NFD") }))).toBe("DUNG:2"); // NFD ↔ NFC vẫn là khớp
    expect(cham(q("robot"), hangWeb({ textAnswer: "\ufeffrobot\ufeff" }))).toBe("DUNG:2"); // FEFF ở hai đầu: từ trước đã bị cắt như khoảng trắng
    expect(cham(q("robot"), hangWeb({ textAnswer: "ro\u200bbot" }))).not.toBe("DUNG:2");
    expect(cham(q("hoà"), hangWeb({ textAnswer: "hòa" }))).not.toBe("DUNG:2");
    expect(chuanChuMoRong("Hoà\u200b ")).toBe(chuanChuMoRong("hòa")); // hai dạng về MỘT dạng chuẩn
  });

  it("[ENG-23] bài chỉ có ký tự vô hình / chỉ khoảng trắng không «gần đúng» với đáp án thật ⇒ vẫn sai 0", () => {
    const q = cau("SHORT_ANSWER", { correctAnswer: "robot" });
    expect([cham(q, hangApp({ dang: "ngan", vanBan: "\u200b" })), cham(q, hangApp({ dang: "ngan", vanBan: "   " }))]).toEqual(["SAI:0", "SAI:0"]);
  });

  it("[ENG-24] điền khuyết nhiều chỗ: gần đúng chỉ làm câu chờ khi nó QUYẾT ĐỊNH kết quả — thử cả hai chính sách điểm một phần", () => {
    const q = cau("FILL_BLANK", { text: "___ và ___ và ___", meta: { answers: ["hoà", "bốn", ["đỏ", "đỏ rực"]] } });
    const ket = (cho: string[], dmp: boolean) => tom(chamCauHopNhat(q, hangApp({ dang: "dien_khuyet", cho }), HAT, { diemMotPhan: dmp, saiSoMacDinh: "0" }));
    for (const dmp of [false, true]) {
      expect(ket(["hoà", "bốn", "đỏ"], dmp), "tất cả khớp").toBe("DUNG:2");
      expect(ket(["hòa", "bốn", "đỏ"], dmp), "một chỗ gần đúng, còn lại đúng ⇒ nếu tính đúng thì đủ điểm").toBe("CHO:CHU_GAN_DUNG");
      expect(ket(["hòa", "bốn", "đỏ rực"], dmp), "đáp án chấp nhận thứ hai vẫn khớp").toBe("CHO:CHU_GAN_DUNG");
    }
    // một chỗ gần đúng + một chỗ SAI chắc chắn: tất-cả-hoặc-không ⇒ sai chắc chắn (0); điểm một phần ⇒ còn tuỳ chỗ gần đúng ⇒ chờ.
    expect(ket(["hòa", "sai", "đỏ"], false)).toBe("SAI:0");
    expect(ket(["hòa", "sai", "đỏ"], true)).toBe("CHO:CHU_GAN_DUNG");
    expect(ket(["sai", "sai", "đỏ"], true), "không có chỗ gần đúng ⇒ chấm như cũ: 1/3 điểm").toBe("SAI:0.67");
    expect(ket(["hoà", "sai", "đỏ"], true), "không có chỗ gần đúng ⇒ chấm như cũ: 2/3 điểm").toBe("SAI:1.33");
    // đáp án giáo viên có ký tự vô hình: mọi học viên gõ đúng đều «gần đúng» (không còn 0 hàng loạt)
    const gv = cau("FILL_BLANK", { text: "___", meta: { answers: ["bốn\u200b"] } });
    expect(tom(chamCauHopNhat(gv, hangApp({ dang: "dien_khuyet", cho: ["bốn"] }), HAT))).toBe("CHO:CHU_GAN_DUNG");
  });

  it("[ENG-25] ghép cặp / sắp xếp: nội dung hai mục chỉ khác vị trí dấu ⇒ chờ, không 0 (hai mục khác hẳn vẫn sai)", () => {
    const ghep = cau("MATCHING", { meta: { pairs: [{ left: "T1", right: "hoà" }, { left: "T2", right: "hòa" }] } });
    const cheo: TraLoi = { dang: "ghep_cap", cap: [{ traiId: mu("t", 0), phaiId: mu("p", 1) }, { traiId: mu("t", 1), phaiId: mu("p", 0) }] };
    const thang: TraLoi = { dang: "ghep_cap", cap: [{ traiId: mu("t", 0), phaiId: mu("p", 0) }, { traiId: mu("t", 1), phaiId: mu("p", 1) }] };
    expect([cham(ghep, hangApp(cheo)), cham(ghep, hangApp(thang))]).toEqual(["CHO:CHU_GAN_DUNG", "DUNG:2"]);
    const xep = cau("ORDERING", { meta: { items: ["hoà", "hòa", "dừng"] } });
    expect(cham(xep, hangApp({ dang: "sap_xep", thuTu: [mu("m", 1), mu("m", 0), mu("m", 2)] }))).toBe("CHO:CHU_GAN_DUNG");
    expect(cham(xep, hangApp({ dang: "sap_xep", thuTu: [mu("m", 2), mu("m", 1), mu("m", 0)] }))).toBe("SAI:0"); // «dừng» ở chỗ khác hẳn
  });

  it("[ENG-26] nhập số: giá trị đúng mà KHÔNG gửi đơn vị ⇒ chờ (không 0); đơn vị khác hẳn ⇒ sai; đơn vị gần đúng ⇒ chờ; giá trị sai ⇒ sai", () => {
    const q = cau("NUMERIC", { meta: { value: "60", tolerance: "0.5", unit: "cm" } });
    const k = (tl: { giaTri: string; donVi?: string | null }) => cham(q, hangApp({ dang: "nhap_so", ...tl }));
    expect([k({ giaTri: "60" }), k({ giaTri: "60", donVi: null }), k({ giaTri: "60", donVi: "" }), k({ giaTri: "60", donVi: " \u200b " })]).toEqual(Array(4).fill("CHO:THIEU_DON_VI"));
    expect(k({ giaTri: "60", donVi: "CM " })).toBe("DUNG:2");
    expect(k({ giaTri: "60", donVi: "centimet" })).toBe("SAI:0");
    expect(k({ giaTri: "60", donVi: "m" })).toBe("SAI:0");
    expect(k({ giaTri: "61" })).toBe("SAI:0");
    expect(k({ giaTri: "61", donVi: "cm" })).toBe("SAI:0");
    const lech = cau("NUMERIC", { meta: { value: "60", unit: "thuỷ ngân" } });
    expect(cham(lech, hangApp({ dang: "nhap_so", giaTri: "60", donVi: "thủy ngân" }))).toBe("CHO:CHU_GAN_DUNG");
    const khongDonVi = cau("NUMERIC", { meta: { value: "60" } });
    expect(cham(khongDonVi, hangApp({ dang: "nhap_so", giaTri: "60" }))).toBe("DUNG:2"); // đề không có đơn vị ⇒ không cần gửi
  });

  it("[ENG-16] MỘT quy tắc cho MỌI phép so chữ: điền khuyết · đơn vị của câu nhập số · nội dung ghép cặp / sắp xếp trùng nhau sau chuẩn hoá · bài tập từng câu", () => {
    const lech = (x: string) => `  ${x.toUpperCase().normalize("NFD")}\u00a0 `;
    expect(cham(cau("FILL_BLANK", { text: "___", meta: { answers: ["bốn  bánh"] } }), hangApp({ dang: "dien_khuyet", cho: [lech("bốn bánh")] }))).toBe("DUNG:2");
    expect(cham(cau("NUMERIC", { meta: { value: "6", unit: "vòng quay" } }), hangApp({ dang: "nhap_so", giaTri: "6", donVi: lech("vòng quay") }))).toBe("DUNG:2");
    const ghep = cau("MATCHING", { meta: { pairs: [{ left: "T1", right: "bánh xe" }, { left: "T2", right: lech("bánh xe") }] } });
    expect(cham(ghep, hangApp({ dang: "ghep_cap", cap: [{ traiId: mu("t", 0), phaiId: mu("p", 1) }, { traiId: mu("t", 1), phaiId: mu("p", 0) }] }))).toBe("DUNG:2");
    const xep = cau("ORDERING", { meta: { items: ["rẽ trái", lech("rẽ trái"), "dừng"] } });
    expect(cham(xep, hangApp({ dang: "sap_xep", thuTu: [mu("m", 1), mu("m", 0), mu("m", 2)] }))).toBe("DUNG:2");
    expect(chuanSo).toBe(chuanChu);
  });

  it("[ENG-09] đề không chấm máy được (`CODE`, thiếu đáp án, meta sai) ⇒ chờ giáo viên dù có hay không có câu trả lời", () => {
    for (const q of [cau("CODE", { correctAnswer: "print(1)" }), cau("MULTIPLE_CHOICE", { choices: lc(3, []) }), cau("SHORT_ANSWER"), cau("FILL_BLANK", { text: "___", meta: { answers: ["a", "b"] } })]) {
      expect([cham(q, null), cham(q, hangWeb({ textAnswer: "print(1)", selectedChoiceIds: [] }))], q.type).toEqual(["CHO:DE_KHONG_CHAM_MAY_DUOC", "CHO:DE_KHONG_CHAM_MAY_DUOC"]);
    }
  });
});

describe("[ENG] cả lượt + bản đề của lượt + câu còn chờ", () => {
  const chamLuot = (dapAnBanGhim: string, traLoi: string | null) => chamLuotThi({ de: [cau("SHORT_ANSWER", { correctAnswer: dapAnBanGhim })], traLoi: new Map(traLoi === null ? [] : [["q", hangWeb({ textAnswer: traLoi })]]), hat: HAT }).cau.map((x) => tom(x.kq));

  it("[ENG-10] chấm theo BẢN ĐỀ được đưa vào, và chỉ theo nó: trả lời theo đáp án khác ⇒ sai thật, bỏ trống ⇒ 0", () => {
    expect([chamLuot("cu", "moi"), chamLuot("cu", "cu"), chamLuot("cu", null)]).toEqual([["SAI:0"], ["DUNG:2"], ["SAI:0"]]);
  });

  it("[ENG-17] câu cấu trúc mà ỨNG DỤNG ĐÃ GỬI câu trả lời rỗng (chỗ trống \"\") là câu trả lời của CHÍNH câu đó ⇒ vẫn sai 0; dòng không nội dung ⇒ chờ", () => {
    expect(cham(BANG.dien_khuyet.goc, hangApp({ dang: "dien_khuyet", cho: [""] }))).toBe("SAI:0");
    expect(cham(BANG.dien_khuyet.goc, hangWeb({}))).toBe("CHO:BO_TRONG_CHUA_XAC_NHAN");
  });

  it("[ENG-18] chấm tay THEO TỪNG CÂU: câu cấu trúc bỏ trống LUÔN chờ (mọi kênh); câu khác vẫn có điểm; một câu chờ ⇒ cả lượt chờ", () => {
    const de = [{ ...BANG.chon_mot.goc, id: "a" }, { ...BANG.dien_khuyet.goc, id: "k" }, { ...BANG.chon_tren_hinh.goc, id: "h" }, { ...BANG.tu_luan.goc, id: "t" }];
    const lanChay = (traLoi: [string, HangTraLoi][], ds = de) => {
      const r = chamLuotThi({ de: ds, traLoi: new Map(traLoi), hat: HAT });
      return [r.cau.map((x) => `${x.cauHoiId}=${tom(x.kq)}`).join(" "), r.tong.canGiaoVien];
    };
    const mong = ["a=DUNG:2 k=CHO:BO_TRONG_CHUA_XAC_NHAN h=CHO:BO_TRONG_CHUA_XAC_NHAN t=CHO:CHAM_TAY", true];
    expect(lanChay([["a", hangApp(BANG.chon_mot.dung)]])).toEqual(mong); // ứng dụng lưu câu a
    expect(lanChay([["a", hangWeb({ selectedChoiceIds: ["c1"] })]])).toEqual(mong); // web lưu câu a
    expect(lanChay([["a", hangApp(BANG.chon_mot.dung)], ["k", hangWeb({})]])).toEqual(mong); // web gõ rồi xoá ở câu k
    // Đề có câu cấu trúc bỏ trống: cả lượt chờ (trước MOBILE-32 lượt làm trên ứng dụng ra điểm 0 ngay).
    expect(lanChay([["a", hangApp(BANG.chon_mot.dung)]], de.slice(0, 2))).toEqual(["a=DUNG:2 k=CHO:BO_TRONG_CHUA_XAC_NHAN", true]);
    // Đề toàn dạng ai cũng trả lời được: bỏ trống = 0, chấm xong ngay.
    expect(lanChay([["a", hangApp(BANG.chon_mot.dung)]], [de[0]!, { ...BANG.ngan.goc, id: "n" }])).toEqual(["a=DUNG:2 n=SAI:0", false]);
  });

  it("[ENG-12] một câu chờ ⇒ cả lượt chờ; tổng làm tròn (0.7 + 0.1 đạt ngưỡng 0.8)", () => {
    const tf = (id: string, points: number) => ({ ...BANG.dung_sai.goc, id, points });
    const traLoi = new Map(["a", "b"].map((k) => [k, hangWeb({ selectedChoiceIds: ["c1"] })]));
    const r = chamLuotThi({ de: [tf("a", 0.7), tf("b", 0.1)], traLoi, hat: HAT });
    expect([r.tong.tongDiem, r.tong.canGiaoVien]).toEqual([0.8, false]);
    expect(chamLuotThi({ de: [tf("a", 0.7), { ...BANG.tu_luan.goc, id: "t" }], traLoi, hat: HAT }).tong.canGiaoVien).toBe(true);
    expect(lamTronDiem(0.7 + 0.1)).toBe(0.8);
  });

  it("[ENG-13] câu CÒN CHỜ của lượt đã nộp: dòng chưa có điểm (hoặc 0 điểm không kết luận của bản web cũ); dòng đã chấm — kể cả 0 điểm — thì không", () => {
    const q = BANG.tu_luan.goc;
    expect(laCauConCho(q, { isCorrect: null, score: null, graderNote: null })).toBe(true);
    expect(laCauConCho(q, { isCorrect: null, score: 0, graderNote: null })).toBe(true);
    expect(laCauConCho(q, { isCorrect: false, score: 0, graderNote: null })).toBe(false);
    expect(laCauConCho(q, { isCorrect: null, score: 1.5, graderNote: null })).toBe(false);
    expect(laCauConCho(q, { isCorrect: null, score: 0, graderNote: "chưa đạt" })).toBe(false);
    // Không có dòng: dạng ai cũng làm được = bỏ trống (0 như luật cũ); dạng khác = còn chờ.
    expect([BANG.chon_mot.goc, BANG.ngan.goc, q, BANG.dien_khuyet.goc, cau("CODE")].map((g) => laCauConCho(g, null))).toEqual([false, false, true, true, true]);
  });
});

describe("[ENG] chữ cho người chấm đọc (đủ 13 dạng)", () => {
  const ten = new Map([["ve1", "san-pham.mp4"]]);
  const doc = (goc: CauHoiGoc, tl: TraLoi) => moTaTraLoiChoNguoiCham(goc, hangApp(tl), HAT, ten);
  const MONG: Record<MaDang, [string, string | null]> = {
    chon_mot: ["Đã chọn: LC 1", "LC 1"],
    chon_nhieu: ["Đã chọn: LC 2; LC 1", "LC 1; LC 2"],
    dung_sai: ["Đã chọn: LC 1", "LC 1"],
    ngan: ["Robot", "robot"],
    tu_luan: ["bài", null],
    dien_khuyet: ["Chỗ trống 1: Bốn", "Chỗ trống 1: bốn"],
    ghep_cap: ["T1 → P1\nT2 → P2", "T1 → P1\nT2 → P2"],
    sap_xep: ["1. B1\n2. B2\n3. B3", "1. B1\n2. B2\n3. B3"],
    nop_san_pham: ["Tệp đã nộp trên ứng dụng: san-pham.mp4", null],
    phan_loai: ["A → nhóm N1\nB → nhóm N2", "A → nhóm N1\nB → nhóm N2"],
    chon_tren_hinh: ["Điểm chạm 1: cách mép trái 20%, cách mép trên 20%", "Vùng 1: chữ nhật, góc trên trái (10%; 10%), rộng 20%, cao 20%"],
    nhap_so: ["Số đã nhập: 60.5 cm", "60 cm (sai số ±0.5)"],
    sap_khoi_lenh: ["1. Lặp 2\n   1.1. Đi\n2. Phải\n3. Lặp 2\n   3.1. Đi", "Chạy chương trình trên bản đồ 4×4: robot dừng đúng ô đích (hàng 1, cột 3), tối đa 6 khối."],
  };

  it.each(MA_DANG.map((d) => [d] as const))("[ENG-19] %s: câu trả lời + đáp án của bản đề đọc được bằng chữ, không lộ id mờ / JSON", (d) => {
    expect([doc(BANG[d].goc, BANG[d].dung), moTaDapAnChoNguoiCham(BANG[d].goc)]).toEqual(MONG[d]);
  });

  it("[ENG-20] đầu vào lệch: id không còn trong đề của lượt ⇒ nói rõ từng mục; chữ gõ ở web ⇒ nguyên văn; bỏ trống ⇒ nói bỏ trống; đề không chuẩn hoá được ⇒ in thô; số + điểm chạm đọc được không cần đề", () => {
    expect(doc(BANG.ghep_cap.goc, { dang: "ghep_cap", cap: [{ traiId: "xla", phaiId: mu("p", 0) }] })).toBe("(mục không còn trong đề của lượt) → P1");
    expect(moTaTraLoiChoNguoiCham(BANG.dien_khuyet.goc, hangWeb({ textAnswer: "em gõ" }), HAT, ten)).toBe("em gõ");
    expect(moTaTraLoiChoNguoiCham(BANG.dien_khuyet.goc, null, HAT, ten)).toBe("(không có câu trả lời)");
    expect(doc(BANG.tu_luan.goc, { dang: "tu_luan", vanBan: "   " })).toBe("(chỉ có khoảng trắng)");
    const hong = cau("MATCHING", { meta: { pairs: [] } });
    expect(doc(hong, BANG.ghep_cap.dung)).toContain("Câu trả lời máy không dịch được");
    expect(doc(cau("CODE"), BANG.nhap_so.dung)).toBe("Số đã nhập: 60.5 cm");
    expect(moTaTraLoiChoNguoiCham(cau("CODE"), hangWeb({ textAnswer: "print(1)" }), HAT, ten)).toBe("print(1)");
    expect(moTaDapAnChoNguoiCham(cau("CODE", { correctAnswer: "print(1)" }))).toBe("print(1)");
    expect(moTaTraLoiChoNguoiCham(cau("MULTIPLE_CHOICE", { choices: [{ id: "c1", order: 1, text: "", isCorrect: true, imageUrl: "u" }, { id: "c2", order: 2, text: "B", isCorrect: false }] }), hangWeb({ selectedChoiceIds: ["c1", "c2"] }), HAT, ten)).toBe("Đã chọn: (lựa chọn 1, chỉ có ảnh); B");
  });
});
