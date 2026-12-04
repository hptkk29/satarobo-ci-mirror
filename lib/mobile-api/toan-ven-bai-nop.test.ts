import { describe, expect, it } from "vitest";

import { cungNoiDung, jsonChuan, kiemBaseRevision } from "@/lib/toan-ven/noi-dung";

import { cungYeuCauNopBai, quyetDinhLuuCau, revisionBaiNop, revisionCau, revisionLuot, veKhaiKhac, type BaiDangLuu } from "./toan-ven-bai-nop";

/**
 * [TVN] MOBILE-11 — luật THUẦN của toàn vẹn bài nộp lớp offline (chạy trong `test:unit`, có ở CI gương). Bản chạy trên Postgres thật: `tests/mobile-api/toan-ven-bai-nop.spec.ts`.
 */
describe("[TVN-ND] so nội dung ổn định", () => {
  it("[TVN-ND-01] thứ tự khoá đối tượng (kiểu jsonb sắp lại) và khoá undefined không làm đỏ oan; thứ tự mảng thì có nghĩa", () => {
    expect(cungNoiDung({ b: 1, a: { d: [1, 2], c: null } }, { a: { c: null, d: [1, 2], e: undefined }, b: 1 })).toBe(true);
    expect(cungNoiDung({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
    expect(jsonChuan({ x: "5" })).not.toBe(jsonChuan({ x: 5 }));
  });

  it("[TVN-ND-02] ghi đè: app cũ chỉ ghi được khi CHƯA có gì; app mới phải khớp đúng bản đang lưu", () => {
    expect(kiemBaseRevision(undefined, null)).toBe("DUOC_GHI");
    expect(kiemBaseRevision(undefined, "r1")).toBe("THIEU_BASE");
    expect(kiemBaseRevision(null, null)).toBe("DUOC_GHI");
    expect(kiemBaseRevision(null, "r1")).toBe("BASE_CU");
    expect(kiemBaseRevision("r1", "r1")).toBe("DUOC_GHI");
    expect(kiemBaseRevision("r0", "r1")).toBe("BASE_CU");
    expect(kiemBaseRevision("r0", null)).toBe("BASE_CU");
  });
});

const tep = (uploadId: string, ten = "a.jpg") => ({ uploadId, storageKey: `k/${uploadId}`, fileUrl: `/f/${uploadId}`, fileName: ten, mimeType: "image/jpeg", fileSize: 100 });
const bai = (o: Partial<BaiDangLuu> = {}): BaiDangLuu => ({ status: "SUBMITTED", textAnswer: "chữ", files: [tep("u1"), tep("u2", "b.jpg")], answers: [], ...o });

describe("[TVN-BT] bài tập", () => {
  it("[TVN-BT-U01] revision suy từ NỘI DUNG: đổi chữ / tệp / câu trả lời web ⇒ đổi; đảo thứ tự tệp ⇒ giữ; chưa nộp ⇒ null", () => {
    const goc = revisionBaiNop(bai());
    expect(goc).toMatch(/^r1-[0-9a-f]{32}$/);
    expect(revisionBaiNop(bai({ files: [tep("u2", "b.jpg"), tep("u1")] }))).toBe(goc);
    expect(revisionBaiNop(bai({ status: "LATE" }))).toBe(goc);
    expect(revisionBaiNop(bai({ textAnswer: "chữ khác" }))).not.toBe(goc);
    expect(revisionBaiNop(bai({ files: [tep("u1")] }))).not.toBe(goc);
    expect(revisionBaiNop(bai({ answers: [{ questionId: "q", answer: { luaChon: 1 } }] }))).not.toBe(goc);
    expect(revisionBaiNop(null)).toBeNull();
    expect(revisionBaiNop(bai({ status: "NOT_SUBMITTED" }))).toBeNull();
  });

  const pb = (textAnswer: string | null, filesJson: unknown) => ({ textAnswer, filesJson });
  const moi = (guiKem: boolean) => [{ fileId: "f1", tenTep: "a", loaiMime: null, kichThuoc: 1, uploadId: "u1", guiKem }, { fileId: "f2", tenTep: "b", loaiMime: null, kichThuoc: 1, uploadId: "u2", guiKem }];
  const so = (o: Partial<Parameters<typeof cungYeuCauNopBai>[0]> = {}) => cungYeuCauNopBai({ vanBanGui: "chữ", tepIdsGui: [], allowText: true, phienBan: pb("chữ", []), uploadIdTheoFileId: new Map(), ...o });

  it("[TVN-BT-U02] 🔴 cùng khoá: chữ đã sửa ⇒ KHÁC; chữ y hệt ⇒ cùng", () => {
    expect(so()).toBe(true);
    expect(so({ vanBanGui: "chữ ĐÃ SỬA" })).toBe(false);
    expect(so({ vanBanGui: "" })).toBe(false);
    expect(so({ allowText: false, vanBanGui: "bị bỏ lúc ghi", phienBan: pb(null, []) })).toBe(true);
    expect(so({ allowText: false })).toBe(true); // bài vừa tắt nhận chữ SAU lần gốc: chữ gửi lại khớp bản đã lưu
  });

  it("[TVN-BT-U03] cùng khoá: tập vé tệp là một phần nội dung", () => {
    const kem = pb("chữ", moi(true));
    expect(so({ phienBan: kem, tepIdsGui: ["u2", "u1", "u1"] })).toBe(true);
    for (const tepIdsGui of [[], ["u1"], ["u1", "u3"], ["u1", "u2", "u3"]]) expect(so({ phienBan: kem, tepIdsGui }), tepIdsGui.join()).toBe(false);
    const giu = pb("chữ", moi(false)); // lần gốc KHÔNG gửi tepIds (giữ tệp cũ)
    expect(so({ phienBan: giu })).toBe(true);
    expect(so({ phienBan: giu, tepIdsGui: ["u1", "u2"] })).toBe(false);
    expect(so({ tepIdsGui: ["u1"] })).toBe(false); // phiên bản rỗng tệp
  });

  it("[TVN-BT-U04] phiên bản CŨ (không uploadId/guiKem): đối chiếu qua dòng tệp còn lại; không tra được ⇒ KHÁC", () => {
    const cu = pb("chữ", [{ fileId: "f1", tenTep: "a", loaiMime: null, kichThuoc: 1 }]);
    expect(so({ phienBan: cu })).toBe(true);
    expect(so({ phienBan: cu, tepIdsGui: ["u1"], uploadIdTheoFileId: new Map([["f1", "u1"]]) })).toBe(true);
    expect(so({ phienBan: cu, tepIdsGui: ["u9"], uploadIdTheoFileId: new Map([["f1", "u1"]]) })).toBe(false);
    expect(so({ phienBan: cu, tepIdsGui: ["u1"] })).toBe(false);
    expect(so({ phienBan: cu, vanBanGui: "khác" })).toBe(false);
  });
});

const luan = (vanBan: string) => ({ dang: "tu_luan", vanBan });
const hang = (vanBan: string, answerSeq: number) => ({ answerData: luan(vanBan), selectedChoiceIds: [] as string[], textAnswer: vanBan.trim() || null, answerSeq });
const qd = (cu: ReturnType<typeof hang> | null, vanBan: string, thuTuGhi: number, baseRevision?: string | null) => quyetDinhLuuCau({ cu, traLoi: luan(vanBan), thuTuGhi, baseRevision });

describe("[TVN-EX] lượt thi — lưu từng câu", () => {
  it("[TVN-EX-U01] 🔴 cùng thuTuGhi + câu trả lời khác ⇒ IDEMPOTENCY_CONFLICT", () => {
    expect(qd(hang("a", 3), "b", 3)).toEqual({ loai: "TU_CHOI", ma: "IDEMPOTENCY_CONFLICT" });
    expect(qd(hang("a", 3), "b", 3, revisionCau(hang("a", 3)))).toEqual({ loai: "TU_CHOI", ma: "IDEMPOTENCY_CONFLICT" }); // base đúng cũng không cho tái dùng số
  });

  it("[TVN-EX-U02] cùng nội dung ⇒ bỏ qua (số mới hơn chỉ ghi số); thứ tự lựa chọn / khoá JSON không tính", () => {
    expect(qd(hang("a", 3), "a", 3)).toEqual({ loai: "BO_QUA" });
    expect(qd(hang("a", 3), "a", 2)).toEqual({ loai: "BO_QUA" });
    expect(qd(hang("a", 3), "a", 4)).toEqual({ loai: "CHI_GHI_SO" });
    const nhieu = { answerData: { dang: "chon_nhieu", luaChonIds: ["x", "y"] }, selectedChoiceIds: ["x", "y"], textAnswer: null, answerSeq: 1 };
    expect(quyetDinhLuuCau({ cu: nhieu, traLoi: { luaChonIds: ["y", "x"], dang: "chon_nhieu" }, thuTuGhi: 1, baseRevision: undefined })).toEqual({ loai: "BO_QUA" });
  });

  it("[TVN-EX-U03] 🔴 số CŨ HƠN + nội dung khác ⇒ REVISION_CONFLICT (không «200 đã bỏ qua» giả)", () => {
    expect(qd(hang("mới", 5), "cũ", 3)).toEqual({ loai: "TU_CHOI", ma: "REVISION_CONFLICT" });
    expect(qd(hang("mới", 5), "cũ", 3, revisionCau(hang("mới", 5)))).toEqual({ loai: "TU_CHOI", ma: "REVISION_CONFLICT" });
  });

  it("[TVN-EX-U04] 🔴 đổi câu đã lưu: thiếu base / base cũ ⇒ từ chối; base đúng hoặc câu chưa có ⇒ ghi", () => {
    expect(qd(hang("a", 1), "b", 2)).toEqual({ loai: "TU_CHOI", ma: "BASE_REVISION_REQUIRED" });
    expect(qd(hang("a", 1), "b", 2, null)).toEqual({ loai: "TU_CHOI", ma: "REVISION_CONFLICT" });
    expect(qd(hang("a", 1), "b", 2, revisionCau(hang("z", 1)))).toEqual({ loai: "TU_CHOI", ma: "REVISION_CONFLICT" });
    expect(qd(hang("a", 1), "b", 2, revisionCau(hang("a", 1)))).toEqual({ loai: "GHI" });
    expect(qd(null, "b", 1)).toEqual({ loai: "GHI" });
    expect(qd(null, "b", 1, revisionCau(hang("a", 1)))).toEqual({ loai: "TU_CHOI", ma: "REVISION_CONFLICT" });
  });

  it("[TVN-EX-U05] web sửa hai cột dạng cũ (để nguyên answerData): revision đổi, gửi lại cùng số nhận REVISION_CONFLICT chứ không «đã lưu»", () => {
    const sauWeb = { ...hang("app", 1), textAnswer: "sửa trên web" };
    expect(revisionCau(sauWeb)).not.toBe(revisionCau(hang("app", 1)));
    expect(qd(sauWeb, "app", 1)).toEqual({ loai: "TU_CHOI", ma: "REVISION_CONFLICT" });
    const chiWeb = { answerData: null, selectedChoiceIds: [], textAnswer: "chỉ web", answerSeq: 0 };
    expect(qd(chiWeb as never, "app", 1)).toEqual({ loai: "TU_CHOI", ma: "BASE_REVISION_REQUIRED" });
  });

  it("[TVN-EX-U06] revision cả bài: bỏ dòng chỉ-có-điểm do lúc chấm tạo, không phụ thuộc thứ tự dòng", () => {
    const a = { examQuestionId: "q1", ...hang("a", 1) };
    const b = { examQuestionId: "q2", ...hang("b", 1) };
    const chiDiem = { examQuestionId: "q3", answerData: null, selectedChoiceIds: [], textAnswer: null };
    expect(revisionLuot([a, b])).toBe(revisionLuot([b, chiDiem, a]));
    expect(revisionLuot([a])).not.toBe(revisionLuot([a, b]));
    expect(revisionLuot([])).toBe(revisionLuot([chiDiem]));
  });
});

describe("[TVN-UP] vé tải lên", () => {
  it("[TVN-UP-U01] cùng khoá: khác tên, loại hoặc cỡ đều là khai khác", () => {
    const ve = { fileName: "a.jpg", declaredMime: "image/jpeg", declaredSize: 100 };
    const khai = { tenTep: "a.jpg", loaiMime: "image/jpeg", kichThuoc: 100 };
    expect(veKhaiKhac(ve, khai)).toBe(false);
    for (const o of [{ tenTep: "b.jpg" }, { loaiMime: "image/png" }, { kichThuoc: 101 }]) expect(veKhaiKhac(ve, { ...khai, ...o })).toBe(true);
  });
});
