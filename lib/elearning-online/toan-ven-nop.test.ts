import { describe, expect, it } from "vitest";

import type { SnapshotDe } from "./cham-diem";
import { cauNopDeNhap, chuanBaiLam, chuoiBaiLam, cungBaiLam, cungYeuCauNhapCu, dauYeuCauNhap, laDapAnRong } from "./toan-ven-nop";

/** [ONL-TVU] MOBILE-11 — luật THUẦN so nội dung nháp + bài nộp Online. Bản chạy Postgres thật: `tests/elearning/onl-toan-ven-nop-db.test.ts`. */
const opt = (...ids: string[]) => ids.map((id) => ({ id, text: id }));
const de = {
  assessmentId: "d", title: "d", kind: "QUIZ", passPercent: 50, timeLimitMin: null,
  cau: [
    { id: "mot", type: "SINGLE_CHOICE", stem: "s", options: opt("a", "b"), key: null, points: 1 },
    { id: "nhieu", type: "MULTIPLE_CHOICE", stem: "s", options: opt("a", "b", "c"), key: null, points: 1 },
    { id: "ds", type: "TRUE_FALSE", stem: "s", options: [], key: null, points: 1 },
    { id: "so", type: "NUMERIC", stem: "s", options: [], key: null, points: 1 },
    { id: "chu", type: "SHORT_TEXT", stem: "s", options: [], key: null, points: 1 },
  ],
} as unknown as SnapshotDe;

describe("[ONL-TVU] so nội dung Online", () => {
  it("[ONL-TVU-01] ô trống bị bỏ; false và 0 là câu trả lời thật", () => {
    for (const v of [undefined, null, "", [], {}, ["", ""]]) expect(laDapAnRong(v), JSON.stringify(v)).toBe(true);
    for (const v of [false, 0, "0", ["", "x"]]) expect(laDapAnRong(v), JSON.stringify(v)).toBe(false);
    expect(chuanBaiLam(de, { ds: false, chu: "", mot: null })).toEqual({ ds: false });
  });

  it("[ONL-TVU-02] gửi lại hợp lệ không đỏ oan: đảo thứ tự khoá, đảo lựa chọn câu chọn nhiều, 5 ↔ \"5\"", () => {
    expect(cungBaiLam(de, { mot: "a", nhieu: ["a", "c"], so: 5 }, { so: "5", nhieu: ["c", "a"], mot: "a", chu: "" })).toBe(true);
    expect(cungBaiLam(de, { chu: "Hà Nội" }, { chu: "Huế" })).toBe(false);
    expect(cungBaiLam(de, { ds: false }, {})).toBe(false);
    expect(cungBaiLam(de, { mot: "a" }, { mot: "a", chu: "thêm" })).toBe(false);
    expect(cungBaiLam(de, { la: "x" }, {})).toBe(false); // khoá ngoài đề vẫn là thứ đã lưu
  });

  it("[ONL-TVU-03] 🔴 nộp đè nháp: đổi hoặc BỎ câu đã lưu bị chỉ tên; thêm câu chưa có nháp không tính", () => {
    const nhap = [{ questionId: "chu", answerJson: "A" }, { questionId: "nhieu", answerJson: ["a", "b"] }, { questionId: "ds", answerJson: false }, { questionId: "so", answerJson: 5 }];
    const khop = { chu: "A", nhieu: ["b", "a"], ds: false, so: "5", mot: "a" };
    expect(cauNopDeNhap(de, khop, nhap)).toEqual([]);
    expect(cauNopDeNhap(de, { ...khop, chu: "B" }, nhap)).toEqual(["chu"]);
    expect(cauNopDeNhap(de, { ...khop, ds: undefined }, nhap)).toEqual(["ds"]);
    expect(cauNopDeNhap(de, {}, [{ questionId: "chu", answerJson: "" }])).toEqual([]);
  });

  it("[ONL-TVU-04] 🔴 dấu yêu cầu nháp: đổi đáp án / câu / baseRevision / số câu ⇒ khác; đảo thứ tự ⇒ giữ", () => {
    const i = [{ questionId: "chu", answer: "A", baseRevision: 0 }, { questionId: "so", answer: 5, baseRevision: 1 }];
    const dau = dauYeuCauNhap(de, i);
    expect(dauYeuCauNhap(de, [{ questionId: "so", answer: "5", baseRevision: 1 }, i[0]!])).toBe(dau);
    for (const khac of [[{ ...i[0]!, answer: "B" }, i[1]!], [{ ...i[0]!, baseRevision: 1 }, i[1]!], [i[0]!], [{ ...i[0]!, questionId: "mot" }, i[1]!]]) expect(dauYeuCauNhap(de, khac)).not.toBe(dau);
  });

  it("[ONL-TVU-06] chuỗi chuẩn của bài làm: bài tương đương ⇒ cùng chuỗi, bài khác ⇒ khác chuỗi (nền của «dấu bài làm»)", () => {
    const goc = chuoiBaiLam(de, { mot: "a", nhieu: ["a", "c"], so: 5 });
    expect(chuoiBaiLam(de, { so: "5", chu: "", nhieu: ["c", "a"], mot: "a" })).toBe(goc);
    for (const khac of [{ mot: "b", nhieu: ["a", "c"], so: 5 }, { mot: "a", nhieu: ["a"], so: 5 }, { mot: "a", nhieu: ["a", "c"] }]) expect(chuoiBaiLam(de, khac)).not.toBe(goc);
  });

  it("[ONL-TVU-05] sổ thao tác cũ chưa có dấu: chỉ nhận khi còn đối chiếu được đúng revision + đúng đáp án", () => {
    const gui = [{ questionId: "chu", answer: "A", baseRevision: 0 }];
    const daGhi = [{ questionId: "chu", ketQua: "SAVED", revision: 1 }];
    expect(cungYeuCauNhapCu(de, gui, daGhi, [{ questionId: "chu", revision: 1, answerJson: "A" }])).toBe(true);
    expect(cungYeuCauNhapCu(de, gui, daGhi, [{ questionId: "chu", revision: 1, answerJson: "B" }])).toBe(false);
    expect(cungYeuCauNhapCu(de, gui, daGhi, [{ questionId: "chu", revision: 2, answerJson: "A" }])).toBe(false);
    expect(cungYeuCauNhapCu(de, [{ ...gui[0]!, questionId: "mot" }], daGhi, [{ questionId: "chu", revision: 1, answerJson: "A" }])).toBe(false);
  });
});
