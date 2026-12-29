/**
 * [KQB-*] Xem lại bài làm (Figma 308:7894): tóm tắt + từng câu. Chỉ VẼ cái dữ liệu trả về; đáp án bị bỏ ở tầng dữ liệu thì KHÔNG được bịa lại.
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { KetQuaThi } from "@/lib/elearning/exam-result-view";
import { KetQuaBaiThi, nopLucChu } from "./ket-qua-bai-thi";

afterEach(cleanup);

const CAU = (o: Partial<KetQuaThi["cacCau"][number]>): KetQuaThi["cacCau"][number] => ({
  thuTu: 1,
  stem: "Việc nào làm trước?",
  type: "SINGLE",
  points: 1,
  daChon: ["B · Ngắt pin"],
  textAnswer: null,
  dung: true,
  diem: 1,
  dapAnDung: ["B · Ngắt pin"],
  giaiThich: null,
  ...o,
});

const KQ = (o: Partial<KetQuaThi> = {}): KetQuaThi => ({
  tenDe: "An toàn điện",
  passScore: 9,
  maxScore: 12,
  luot: {
    attemptNo: 1,
    status: "GRADED",
    submittedAt: new Date("2026-11-16T13:12:00.000Z"), // 20:12 giờ VN
    totalScore: 7,
    passed: false,
    choChamTay: false,
    feedback: null,
  },
  soLuotDaDung: 1,
  soLuotChoPhep: 2,
  choPhepXemDapAn: true,
  chinhSachXemDapAn: "AFTER_EACH_ATTEMPT",
  cacCau: [CAU({ thuTu: 1 }), CAU({ thuTu: 2, dung: false, diem: 0, daChon: ["A"], dapAnDung: ["A", "B", "D"] }), CAU({ thuTu: 3, dung: null, diem: null, dapAnDung: null })],
  ...o,
});

const o = (nhan: string) => screen.getByText(nhan, { selector: "dt" }).parentElement?.querySelector("dd")?.textContent;

describe("[KQB-01] tóm tắt", () => {
  it("lượt · nhãn Chưa đạt · giờ nộp theo giờ VN · điểm / cần đạt / đúng / sai / chờ chấm đếm từ các câu", () => {
    render(<KetQuaBaiThi kq={KQ()} />);
    expect(screen.getByRole("heading", { name: "Xem lại bài làm · lượt 1" })).toBeTruthy();
    expect(screen.getByText("Chưa đạt", { selector: "span" })).toBeTruthy();
    expect(screen.getByText(/Nộp 16\/11 lúc 20:12/)).toBeTruthy();
    expect(o("Điểm")).toBe("7/12");
    expect(o("Cần đạt")).toBe("9/12");
    expect(o("Đúng")).toBe("1");
    expect(o("Sai")).toBe("1");
    expect(o("Chờ chấm")).toBe("1");
  });
  it("đạt ⇒ nhãn Đạt (đối chứng với Chưa đạt ở ca trên)", () => {
    render(<KetQuaBaiThi kq={KQ({ luot: { ...KQ().luot, passed: true, totalScore: 10 } })} />);
    expect(screen.getByText("Đạt", { selector: "span" })).toBeTruthy();
    expect(screen.queryByText("Chưa đạt", { selector: "span" })).toBeNull();
  });
  it("còn câu chờ người chấm ⇒ nhãn Chờ chấm, điểm «—» (không bịa 0)", () => {
    render(<KetQuaBaiThi kq={KQ({ luot: { ...KQ().luot, choChamTay: true, totalScore: null, passed: null } })} />);
    expect(screen.getByText("Chờ chấm", { selector: "span" })).toBeTruthy();
    expect(o("Điểm")).toBe("—");
  });
});

describe("[KQB-02] KHÔNG được xem đáp án ⇒ không bịa số đúng/sai", () => {
  it("bỏ ba ô Đúng/Sai/Chờ chấm, không có nhãn Đúng/Sai trên câu, không có «Đáp án đúng», có lời giải thích vì sao", () => {
    render(
      <KetQuaBaiThi
        kq={KQ({ choPhepXemDapAn: false, cacCau: [CAU({ dung: null, diem: null, dapAnDung: null, giaiThich: null })] })}
      />,
    );
    expect(screen.queryByText("Đúng", { selector: "dt" })).toBeNull();
    expect(screen.queryByText("Sai", { selector: "dt" })).toBeNull();
    expect(screen.queryByText("Chờ chấm", { selector: "dt" })).toBeNull();
    expect(screen.queryByText(/Đáp án đúng/)).toBeNull();
    expect(screen.getByRole("note")).toBeTruthy();
    expect(screen.getByText("Điểm", { selector: "dt" })).toBeTruthy(); // đối chứng dương: tổng điểm vẫn có
  });
});

describe("[KQB-03] từng câu", () => {
  it("câu đúng/sai có nhãn; «Em chọn»; câu sai kèm «Đáp án đúng»; câu chưa chấm KHÔNG nhãn", () => {
    render(<KetQuaBaiThi kq={KQ()} />);
    const ds = within(screen.getByRole("list", { name: "Các câu của bài" })).getAllByRole("listitem");
    expect(ds).toHaveLength(3);
    expect(within(ds[0]!).getByText("Đúng")).toBeTruthy();
    expect(within(ds[1]!).getByText("Sai")).toBeTruthy();
    expect(within(ds[1]!).getByText("A, B, D")).toBeTruthy();
    expect(within(ds[2]!).queryByText("Đúng")).toBeNull();
    expect(within(ds[2]!).queryByText("Sai")).toBeNull();
    expect(ds[0]!.textContent).toContain("Em chọn:");
  });
  it("chưa trả lời ⇒ nói «chưa trả lời»", () => {
    render(<KetQuaBaiThi kq={KQ({ cacCau: [CAU({ daChon: [], textAnswer: null, dung: false })] })} />);
    expect(screen.getByText("chưa trả lời")).toBeTruthy();
  });
});

describe("[KQB-04] nopLucChu", () => {
  it("giờ VN, không lệch theo múi giờ máy; null ⇒ null", () => {
    expect(nopLucChu(new Date("2026-11-16T17:30:00.000Z"))).toBe("Nộp 17/11 lúc 00:30"); // qua nửa đêm VN
    expect(nopLucChu(null)).toBeNull();
  });
});
