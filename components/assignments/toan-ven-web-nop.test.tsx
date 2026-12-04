// @vitest-environment jsdom
/**
 * [TWC] MOBILE-17 (P0) — phía TRÌNH DUYỆT của cổng: dựng component THẬT (làm bài thi, hai ô nộp bài tập, hai ô tải tệp), chỉ giả Server Action và mạng.
 * Luật đang đo: không báo «đã lưu» / «đã nộp» khi nội dung chưa tới máy chủ; không làm rơi tệp; gặp xung đột thì hiện tiếng Việt, GIỮ chữ đang gõ, và chỉ đè khi người dùng chọn.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const M = vi.hoisted(() => ({
  nhatKy: [] as string[],
  saveAnswer: vi.fn(),
  submitAttempt: vi.fn(),
  submitAssignment: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
// CÙNG một đối tượng ở mọi lần render, như Next thật: trả object mới thì đồng hồ làm bài dựng lại và tự nộp thêm, che mất cơ chế «hỏi lại máy chủ».
const ROUTER = vi.hoisted(() => ({ giu: null as null | Record<string, unknown> }));
vi.mock("next/navigation", () => ({ useRouter: () => (ROUTER.giu ??= { push: M.push, refresh: M.refresh, replace: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: M.toast }));
vi.mock("@/app/(portal)/portal/bai-thi/actions", () => ({ saveAnswer: M.saveAnswer, submitAttempt: M.submitAttempt }));
vi.mock("@/app/(portal)/portal/bai-tap/actions", () => ({ submitAssignment: M.submitAssignment }));

import { ExamTaking } from "@/app/(portal)/portal/bai-thi/[examId]/_components/exam-taking";
import { SubmitForm } from "@/app/(portal)/portal/bai-tap/[assignmentId]/_components/submit-form";
import { HvNopBai } from "@/components/portal/hv-nop-bai";
import { AttachmentUpload, type UploadedFile } from "@/components/assignments/attachment-upload";
import { useState } from "react";

const CAU = { eqId: "eq1", type: "ESSAY", text: "Em kể về robot", points: 4, choices: [], chonMot: false, initialSelected: [], initialText: "", revision: null as string | null, chiSuaTrenUngDung: false };
const lamBai = (them: Record<string, unknown> = {}) => render(<ExamTaking attemptId="l1" title="Đề" deadlineMs={Date.now() + 3_600_000} totalPoints={4} questions={[{ ...CAU, ...them }]} />);
const oChu = () => screen.getByPlaceholderText(/Nhập bài làm/) as HTMLTextAreaElement;
const go = (v: string) => fireEvent.change(oChu(), { target: { value: v } });
const bam = (ten: RegExp) => fireEvent.click(screen.getByRole("button", { name: ten }));
const troi = async (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const manHinh = () => document.body.textContent ?? "";
const treo = <T,>() => {
  let tha!: (v: T) => void;
  const hua = new Promise<T>((r) => (tha = r));
  return { hua, tha };
};

beforeEach(() => {
  vi.useFakeTimers();
  M.nhatKy.length = 0;
  for (const f of [M.saveAnswer, M.submitAttempt, M.submitAssignment, M.push, M.refresh, M.toast.success, M.toast.error, M.toast.warning]) f.mockReset();
  M.saveAnswer.mockImplementation(async () => {
    M.nhatKy.push("luu");
    return { ok: true, revision: "a1-moi" };
  });
  M.submitAttempt.mockImplementation(async () => {
    M.nhatKy.push("nop");
    return { ok: true, graded: false };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("[TWC] làm bài thi trên web", () => {
  it("[TWC-01] gõ rồi bấm Nộp NGAY (chưa hết 800ms) ⇒ chữ được lưu TRƯỚC rồi mới nộp, nộp kèm revision mới", async () => {
    lamBai();
    go("chữ vừa gõ");
    bam(/^Nộp bài$/);
    await troi(50);
    expect(M.nhatKy).toEqual(["luu", "nop"]);
    expect(M.saveAnswer.mock.calls[0]![0]).toMatchObject({ examQuestionId: "eq1", textAnswer: "chữ vừa gõ", baseRevision: null });
    expect(M.submitAttempt.mock.calls[0]).toEqual(["l1", { eq1: "a1-moi" }]);
  });

  it("[TWC-02] lượt lưu còn ĐANG BAY ⇒ Nộp phải đợi nó xong", async () => {
    const t = treo<{ ok: boolean; revision: string }>();
    M.saveAnswer.mockImplementation(() => t.hua);
    lamBai();
    go("đang bay");
    await troi(900);
    bam(/^Nộp bài$/);
    await troi(50);
    expect(M.submitAttempt).not.toHaveBeenCalled();
    await act(async () => t.tha({ ok: true, revision: "a1-x" }));
    await troi(50);
    expect(M.submitAttempt.mock.calls[0]).toEqual(["l1", { eq1: "a1-x" }]);
  });

  it("[TWC-03] lưu LỖI (máy chủ từ chối hoặc rớt mạng) ⇒ không hiện «Đã lưu tự động»; Nộp bị chặn; chữ đang gõ còn nguyên", async () => {
    M.saveAnswer.mockImplementation(async () => {
      throw new Error("mất mạng");
    });
    lamBai();
    go("chữ chưa lưu được");
    await troi(900);
    expect(manHinh()).not.toContain("Đã lưu tự động");
    expect(manHinh()).toContain("CHƯA lưu được");
    bam(/^Nộp bài$/);
    await troi(50);
    expect(M.submitAttempt).not.toHaveBeenCalled();
    expect(M.push).not.toHaveBeenCalled();
    expect(oChu().value).toBe("chữ chưa lưu được");
  });

  it("[TWC-04] XUNG ĐỘT ⇒ hiện bản đang lưu + hai lựa chọn; chữ đang gõ giữ nguyên; chỉ đè khi người dùng chọn, bằng revision của bản đã THẤY", async () => {
    M.saveAnswer.mockImplementationOnce(async () => ({ ok: false, ma: "REVISION_CONFLICT", error: "Câu này đã được sửa ở nơi khác.", banDangLuu: { revision: "a1-app", selectedChoiceIds: [], textAnswer: "bản trên ứng dụng" } }));
    lamBai();
    go("bản trên web");
    await troi(900);
    expect(manHinh()).toContain("bản trên ứng dụng");
    expect(oChu().value).toBe("bản trên web");
    go("bản trên web, gõ tiếp");
    await troi(900);
    expect(M.saveAnswer).toHaveBeenCalledTimes(1); // đang xung đột: KHÔNG tự gửi tiếp bằng base mới
    bam(/Giữ bản em đang viết/);
    await troi(50);
    expect(M.saveAnswer.mock.calls[1]![0]).toMatchObject({ textAnswer: "bản trên web, gõ tiếp", baseRevision: "a1-app" });
    expect(manHinh()).not.toContain("bản trên ứng dụng");
  });

  it("[TWC-05] xung đột, chọn «Dùng bản đang lưu» ⇒ ô nhận bản máy chủ, không gửi gì thêm", async () => {
    M.saveAnswer.mockImplementationOnce(async () => ({ ok: false, ma: "REVISION_CONFLICT", error: "x", banDangLuu: { revision: "a1-app", selectedChoiceIds: [], textAnswer: "bản trên ứng dụng" } }));
    lamBai();
    go("bản trên web");
    await troi(900);
    bam(/Dùng bản đang lưu/);
    await troi(50);
    expect(oChu().value).toBe("bản trên ứng dụng");
    expect(M.saveAnswer).toHaveBeenCalledTimes(1);
    bam(/^Nộp bài$/);
    await troi(50);
    expect(M.submitAttempt.mock.calls[0]).toEqual(["l1", { eq1: "a1-app" }]);
  });

  it("[TWC-06] nộp bị từ chối vì bài đổi ở nơi khác ⇒ KHÔNG rời trang, KHÔNG báo đã nộp, hiện câu khác", async () => {
    M.submitAttempt.mockImplementation(async () => ({ ok: false, ma: "REVISION_CONFLICT", error: "Bài đã thay đổi ở nơi khác.", cauKhac: [{ examQuestionId: "eq1", banDangLuu: { revision: "a1-app", selectedChoiceIds: [], textAnswer: "bản trên ứng dụng" } }] }));
    lamBai({ initialText: "bản web", revision: "a1-cu" });
    bam(/^Nộp bài$/);
    await troi(50);
    expect(M.push).not.toHaveBeenCalled();
    expect(M.toast.success).not.toHaveBeenCalled();
    expect(manHinh()).toContain("bản trên ứng dụng");
    expect(oChu().value).toBe("bản web");
  });

  it("[TWC-07] hai lượt lưu cùng một câu đi NỐI ĐUÔI: lượt sau mang revision lượt trước trả về", async () => {
    const t = treo<{ ok: boolean; revision: string }>();
    M.saveAnswer.mockImplementationOnce(() => t.hua);
    lamBai();
    go("một");
    await troi(900);
    go("hai");
    await troi(900);
    expect(M.saveAnswer).toHaveBeenCalledTimes(1);
    await act(async () => t.tha({ ok: true, revision: "a1-mot" }));
    await troi(50);
    expect(M.saveAnswer.mock.calls[1]![0]).toMatchObject({ textAnswer: "hai", baseRevision: "a1-mot" });
  });

  it("[TWC-08] câu ứng dụng trả lời bằng dạng web không sửa được ⇒ ô khoá + nói rõ, không gửi gì", async () => {
    lamBai({ chiSuaTrenUngDung: true, revision: "a1-app" });
    expect(screen.queryByPlaceholderText(/Nhập bài làm/)).toBeNull();
    expect(manHinh()).toContain("trên ứng dụng");
    bam(/^Nộp bài$/);
    await troi(50);
    expect(M.saveAnswer).not.toHaveBeenCalled();
    expect(M.submitAttempt.mock.calls[0]).toEqual(["l1", { eq1: "a1-app" }]);
  });

  const sapHetGio = () => render(<ExamTaking attemptId="l1" title="Đề" deadlineMs={Date.now() + 2_000} totalPoints={4} questions={[{ ...CAU }]} />);

  it("[TWC-09] HẾT GIỜ mà câu cuối không lưu được nữa ⇒ VẪN chốt phần đã lưu (luật thi cũ), ở LẠI trang, nêu rõ câu không nằm trong bài, chữ còn trên màn", async () => {
    M.saveAnswer.mockImplementation(async () => ({ ok: false, ma: "HET_GIO", error: "Đã hết giờ làm bài" }));
    sapHetGio();
    go("câu gõ phút cuối");
    await troi(3_000);
    expect(M.submitAttempt.mock.calls).toEqual([["l1", {}, { giuTrang: true }]]);
    expect(M.push).not.toHaveBeenCalled();
    expect(M.toast.success).not.toHaveBeenCalled();
    expect(manHinh()).toMatch(/Phần chưa lưu của Câu 1 KHÔNG nằm trong bài/);
    expect([oChu().value, oChu().disabled]).toEqual(["câu gõ phút cuối", true]);
    await troi(5_000);
    expect(M.submitAttempt).toHaveBeenCalledTimes(1);
    bam(/Xem kết quả/);
    expect(M.push).toHaveBeenCalledWith("/portal/ket-qua");
  });

  it("[TWC-09b] hết giờ, mọi câu đã lưu ⇒ tự nộp như cũ rồi sang trang kết quả", async () => {
    sapHetGio();
    go("kịp lưu");
    await troi(3_000);
    expect(M.submitAttempt.mock.calls).toEqual([["l1", { eq1: "a1-moi" }]]);
    expect(M.push).toHaveBeenCalledWith("/portal/ket-qua");
  });

  it("[TWC-09c] BẤM TAY khi máy chủ báo hết giờ ⇒ chưa nộp; chỉ nộp phần đã lưu khi người dùng chọn", async () => {
    M.saveAnswer.mockImplementation(async () => ({ ok: false, ma: "HET_GIO", error: "Đã hết giờ làm bài" }));
    lamBai();
    go("gõ muộn");
    bam(/^Nộp bài$/);
    await troi(50);
    expect(M.submitAttempt).not.toHaveBeenCalled();
    expect(manHinh()).toContain("CHƯA được lưu");
    bam(/Nộp các câu đã lưu/);
    await troi(50);
    expect(M.submitAttempt.mock.calls).toEqual([["l1", {}, { giuTrang: true }]]);
    expect(M.push).not.toHaveBeenCalled();
    expect(M.toast.success).not.toHaveBeenCalled();
    expect(String(M.toast.warning.mock.calls[0]?.[0])).toMatch(/Câu 1.*KHÔNG nằm trong bài/);
  });

  it("[TWC-09d] đồng hồ hết giờ mà còn lỗi CÒN CỨU ĐƯỢC (mạng) ⇒ chỉ xin chốt NẾU MÁY CHỦ cũng hết giờ; máy chủ chưa hết ⇒ không nộp thiếu, nói rõ câu chưa lưu, tự hỏi lại", async () => {
    M.saveAnswer.mockImplementation(async () => {
      throw new Error("mất mạng");
    });
    M.submitAttempt.mockImplementation(async () => ({ ok: false, ma: "CHUA_HET_GIO", error: "Máy chủ chưa hết giờ làm bài — bài CHƯA được nộp." }));
    sapHetGio();
    go("chưa gửi được");
    await troi(3_000);
    expect(M.submitAttempt.mock.calls).toEqual([["l1", {}, { giuTrang: true, chiKhiHetGio: true }]]);
    expect(manHinh()).toContain("CHƯA được lưu");
    expect(screen.queryByRole("button", { name: /Nộp các câu đã lưu/ })).toBeNull();
    expect(oChu().value).toBe("chưa gửi được");
    expect(M.push).not.toHaveBeenCalled();
    // máy chủ tới giờ ⇒ lần hỏi lại chốt được
    M.submitAttempt.mockImplementation(async () => ({ ok: true, graded: false, late: true }));
    await troi(11_000);
    expect(M.submitAttempt.mock.calls.length).toBe(2);
    expect(manHinh()).toMatch(/Phần chưa lưu của Câu 1 KHÔNG nằm trong bài/);
  });
  // ── MOBILE-25: ô một / nhiều đáp án + hết giờ khi còn xung đột ──
  const TN = { ...CAU, type: "MULTIPLE_CHOICE", text: "Chọn", choices: [{ id: "c1", text: "Một" }, { id: "c2", text: "Hai" }] };
  const kieuO = () => ["Một", "Hai"].map((t) => (screen.getByRole(screen.queryByRole("radio", { name: t }) ? "radio" : "checkbox", { name: t }) as HTMLInputElement).type);
  const oTN = (t: string) => screen.getByLabelText(t) as HTMLInputElement;
  const guiCuoi = () => M.saveAnswer.mock.calls.at(-1)![0] as { selectedChoiceIds: string[] };

  it("[TWC-17] câu MỘT đáp án (dù là `MULTIPLE_CHOICE`) vẽ nút tròn: chọn ô khác là THAY, không cộng dồn", async () => {
    lamBai({ ...TN, chonMot: true });
    expect(kieuO()).toEqual(["radio", "radio"]);
    fireEvent.click(oTN("Một"));
    fireEvent.click(oTN("Hai"));
    await troi(900);
    expect(guiCuoi().selectedChoiceIds).toEqual(["c2"]);
  });

  it("[TWC-18] câu NHIỀU đáp án giữ ô vuông (đối chứng): hai lựa chọn cùng được gửi", async () => {
    lamBai({ ...TN, chonMot: false });
    expect(kieuO()).toEqual(["checkbox", "checkbox"]);
    fireEvent.click(oTN("Một"));
    fireEvent.click(oTN("Hai"));
    await troi(900);
    expect(guiCuoi().selectedChoiceIds).toEqual(["c1", "c2"]);
  });

  it("[TWC-19] câu một đáp án đang LƯU hai lựa chọn (bản web cũ) ⇒ hiện đúng cả hai + nói rõ; bấm một ô là còn đúng một", async () => {
    lamBai({ ...TN, chonMot: true, initialSelected: ["c1", "c2"], revision: "a1-cu" });
    expect([kieuO(), oTN("Một").checked, oTN("Hai").checked]).toEqual([["checkbox", "checkbox"], true, true]);
    expect(manHinh()).toContain("chỉ chọn MỘT đáp án");
    fireEvent.click(oTN("Hai"));
    await troi(900);
    expect([guiCuoi().selectedChoiceIds, kieuO()]).toEqual([["c2"], ["radio", "radio"]]);
  });

  it("[TWC-20] 🔴 hết giờ ĐÚNG LÚC còn xung đột ⇒ vẫn xin máy chủ chốt (không để lượt đứng «đang làm»); ở lại trang, nêu câu không nằm trong bài", async () => {
    M.saveAnswer.mockImplementation(async () => ({ ok: false, ma: "REVISION_CONFLICT", error: "Câu này đã được sửa ở nơi khác.", banDangLuu: { revision: "a1-app", selectedChoiceIds: [], textAnswer: "bản trên ứng dụng" } }));
    M.submitAttempt.mockImplementation(async () => ({ ok: true, graded: false, late: true, cauKhacBanDaChot: ["eq1"] }));
    sapHetGio();
    go("bản trên web");
    await troi(3_000);
    expect(M.submitAttempt.mock.calls).toEqual([["l1", {}, { giuTrang: true, chiKhiHetGio: true }]]);
    expect(manHinh()).toMatch(/Hết giờ — đã nộp các câu đã lưu\. Phần chưa lưu của Câu 1 KHÔNG nằm trong bài/);
    expect([oChu().value, M.push.mock.calls]).toEqual(["bản trên web", []]);
    // đã chốt ⇒ không còn nút nào hứa «giữ bản này» / «lưu lại»
    expect(screen.queryByRole("button", { name: /Giữ bản em đang viết|Dùng bản đang lưu|Thử lưu lại/ })).toBeNull();
  });

  it("[TWC-21] hết giờ, màn không biết máy khác vừa sửa: máy chủ chốt bản của nó và nói câu nào khác ⇒ KHÔNG báo «đã nộp» trơn rồi rời trang", async () => {
    M.submitAttempt.mockImplementation(async () => ({ ok: true, graded: true, late: true, cauKhacBanDaChot: ["eq1"] }));
    sapHetGio();
    await troi(3_000);
    expect(manHinh()).toMatch(/Câu 1 trên màn này KHÁC bản được chấm/);
    expect([M.push.mock.calls, M.toast.success.mock.calls]).toEqual([[], []]);
  });

});

const BAN_APP = { revision: "r1-app", chu: "bài nộp trên ứng dụng", tep: [{ id: "tep-app", name: "app.jpg", url: "/api/lms/submission-file/tep-app", size: 10, mime: "image/jpeg" }], dapAn: [], daCham: false };
const propBt = { assignmentId: "a1", allowText: true, allowFile: true, yeuCauVideo: false, cauHoi: [], initialAnswers: [], initialText: "bài cũ" as string | null, initialRevision: "r1-cu" as string | null, initialFiles: [{ url: "u1", name: "cu.jpg", size: 1, mime: "image/jpeg", fileId: "tep-cu" }] as UploadedFile[] };
const HAI_FORM = [
  ["SubmitForm (phụ huynh)", (p: typeof propBt) => <SubmitForm {...p} graded={false} />],
  ["HvNopBai (học sinh)", (p: typeof propBt) => <HvNopBai {...p} daCham={false} xung="Thầy cô" />],
] as const;

describe.each(HAI_FORM)("[TWC-BT] nộp bài tập trên web — %s", (_ten, dung) => {
  const nutNop = () => screen.getByRole("button", { name: /^(Nộp bài|Nộp lại)$/ });
  const o = () => screen.getByRole("textbox") as HTMLTextAreaElement;

  it("[TWC-10] gửi revision đã thấy + giữ tệp cũ bằng id; lần sau mang revision máy chủ trả về", async () => {
    M.submitAssignment.mockImplementation(async () => ({ ok: true, status: "SUBMITTED", revision: "r1-moi", tep: [{ id: "tep-cu", name: "cu.jpg", url: "u1", size: 1, mime: "image/jpeg" }] }));
    render(dung(propBt));
    fireEvent.click(nutNop());
    await troi(50);
    expect(M.submitAssignment.mock.calls[0]![0]).toMatchObject({ baseRevision: "r1-cu", giuTepIds: ["tep-cu"], files: [] });
    fireEvent.click(nutNop());
    await troi(50);
    expect(M.submitAssignment.mock.calls[1]![0]).toMatchObject({ baseRevision: "r1-moi" });
  });

  it("[TWC-11] XUNG ĐỘT ⇒ không báo đã nộp, hiện bản đang lưu, chữ đang gõ còn; nộp lại khi CHƯA chọn thì vẫn mang revision cũ (dù trang đã làm mới)", async () => {
    M.submitAssignment.mockImplementation(async () => ({ ok: false, ma: "REVISION_CONFLICT", error: "Bài đã thay đổi ở nơi khác — CHƯA nộp.", banDangLuu: BAN_APP }));
    const r = render(dung(propBt));
    fireEvent.change(o(), { target: { value: "chữ em đang gõ" } });
    fireEvent.click(nutNop());
    await troi(50);
    expect(M.toast.success).not.toHaveBeenCalled();
    expect(manHinh()).toContain("bài nộp trên ứng dụng");
    expect(manHinh()).toContain("app.jpg");
    expect(o().value).toBe("chữ em đang gõ");
    r.rerender(dung({ ...propBt, initialRevision: "r1-app", initialText: "bài nộp trên ứng dụng" }));
    fireEvent.click(nutNop());
    await troi(50);
    expect(M.submitAssignment.mock.calls[1]![0]).toMatchObject({ baseRevision: "r1-cu", textAnswer: "chữ em đang gõ" });
  });

  it("[TWC-12] chọn «Giữ bài em đang viết» ⇒ nêu tệp không còn trên máy chủ, giữ chữ, lần nộp kế mang revision của bản đã thấy", async () => {
    M.submitAssignment.mockImplementationOnce(async () => ({ ok: false, ma: "REVISION_CONFLICT", error: "x", banDangLuu: BAN_APP }));
    M.submitAssignment.mockImplementation(async () => ({ ok: true, status: "SUBMITTED", revision: "r1-sau", tep: [] }));
    render(dung(propBt));
    fireEvent.change(o(), { target: { value: "chữ em đang gõ" } });
    fireEvent.click(nutNop());
    await troi(50);
    bam(/Giữ bài em đang viết/);
    await troi(50);
    expect(M.submitAssignment).toHaveBeenCalledTimes(1); // chọn chưa phải nộp
    expect(manHinh()).toMatch(/cu\.jpg.*không còn/);
    expect(o().value).toBe("chữ em đang gõ");
    fireEvent.click(nutNop());
    await troi(50);
    expect(M.submitAssignment.mock.calls[1]![0]).toMatchObject({ baseRevision: "r1-app", textAnswer: "chữ em đang gõ", giuTepIds: [], files: [] });
  });

  it("[TWC-13] chọn «Dùng bản đang lưu» ⇒ ô nhận chữ + tệp của máy chủ", async () => {
    M.submitAssignment.mockImplementationOnce(async () => ({ ok: false, ma: "REVISION_CONFLICT", error: "x", banDangLuu: BAN_APP }));
    M.submitAssignment.mockImplementation(async () => ({ ok: true, status: "SUBMITTED", revision: "r1-sau", tep: [] }));
    render(dung(propBt));
    fireEvent.click(nutNop());
    await troi(50);
    bam(/Dùng bản đang lưu/);
    expect(o().value).toBe("bài nộp trên ứng dụng");
    fireEvent.click(nutNop());
    await troi(50);
    expect(M.submitAssignment.mock.calls[1]![0]).toMatchObject({ baseRevision: "r1-app", giuTepIds: ["tep-app"], files: [] });
  });

  it("[TWC-14] rớt mạng khi nộp ⇒ không báo đã nộp, chữ còn, nói rõ chưa chắc đã nộp", async () => {
    M.submitAssignment.mockImplementation(async () => {
      throw new Error("mất mạng");
    });
    render(dung(propBt));
    fireEvent.change(o(), { target: { value: "chữ em đang gõ" } });
    fireEvent.click(nutNop());
    await troi(50);
    expect(M.toast.success).not.toHaveBeenCalled();
    expect(String(M.toast.error.mock.calls[0]?.[0])).toContain("Chưa xác nhận được");
    expect(o().value).toBe("chữ em đang gõ");
  });

  it("[TWC-15] đang TẢI TỆP thì chưa nộp được (nộp lúc này là «đã nộp» thiếu tệp)", async () => {
    const t = treo<Response>();
    vi.stubGlobal("fetch", vi.fn(() => t.hua));
    render(dung({ ...propBt, initialFiles: [] }));
    const input = document.querySelector('input[type="file"][multiple]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "moi.png", { type: "image/png" })] } });
    await troi(50);
    const nut = screen.getByRole("button", { name: /Đang tải tệp|^(Nộp bài|Nộp lại)$/ });
    fireEvent.click(nut);
    await troi(50);
    expect(M.submitAssignment).not.toHaveBeenCalled();
    await act(async () => t.tha(new Response("{}", { status: 500 })));
  });
});

describe("[TWC-UP] ô tải tệp", () => {
  it("[TWC-16] danh sách đổi TRONG LÚC đang tải (xoá/thêm ở nơi khác) ⇒ tải xong không làm rơi / không hồi sinh tệp", async () => {
    const t = treo<Response>();
    const fetchGia = vi.fn().mockImplementationOnce(() => t.hua).mockImplementation(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchGia);
    let danhSach: UploadedFile[] = [];
    function Khung() {
      const [ds, setDs] = useState<UploadedFile[]>([{ url: "a", name: "a.png", size: 1, mime: "image/png" }]);
      danhSach = ds;
      return (
        <>
          <button type="button" onClick={() => setDs([{ url: "v", name: "video.mp4", size: 1, mime: "video/mp4" }])}>đổi</button>
          <AttachmentUpload value={ds.filter((f) => !f.mime.startsWith("video/"))} onChange={(v) => setDs([...ds.filter((f) => f.mime.startsWith("video/")), ...v])} endpoint="/x" />
        </>
      );
    }
    render(<Khung />);
    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File(["x"], "b.png", { type: "image/png" })] } });
    await troi(20);
    bam(/^đổi$/);
    await act(async () => t.tha(new Response(JSON.stringify({ uploadUrl: "https://put", publicUrl: "https://cdn/b.png" }), { status: 200 })));
    await troi(50);
    expect(danhSach.map((f) => f.name).sort()).toEqual(["b.png", "video.mp4"]);
  });
});
