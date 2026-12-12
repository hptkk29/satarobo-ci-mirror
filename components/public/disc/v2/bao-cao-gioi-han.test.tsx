// @vitest-environment jsdom
/** [PP-W1-GH] Báo cáo GIỚI HẠN trung thực: không Robot, không điểm, nhãn độ tin cậy thấp, gợi ý do máy chủ dựng, không bắt làm lại. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ketQuaMau } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import type { KetQuaCongKhai } from "@/lib/disc/ket-qua-cong-khai/kieu";
import type { NoiDungGioiHan } from "@/lib/disc/tien-trinh/hop-dong";
import { KetQuaV2 } from "./ket-qua";

afterEach(cleanup);

const GH: NoiDungGioiHan = {
  tieuDe: "Báo cáo giới hạn của con",
  lyDo: "Hầu hết câu con chọn mức giữa nên chưa đủ để chọn ra một nhóm nổi.",
  luuY: "Điều này không có nghĩa là bài sai hay con có vấn đề; ba mẹ không cần làm lại.",
  goiY: [
    { id: "TRO_CHUYEN_1", noiDung: "Hôm nay con vui nhất lúc nào?" },
    { id: "TRO_CHUYEN_2", noiDung: "Con muốn ba mẹ giúp gì tối nay?" },
  ],
};

function voiGioiHan(): KetQuaCongKhai {
  const kq = ketQuaMau("chua-du");
  return { ...kq, hocSinh: { ...kq.hocSinh, gioiHan: GH } as never };
}

describe("[PP-W1-GH] màn kết quả khi một phía giới hạn", () => {
  it("vẽ ĐÚNG nội dung máy chủ dựng: tiêu đề, lý do, lưu ý, gợi ý; nhãn độ tin cậy thấp; không điểm, không ảnh Robot, không bắt làm lại", () => {
    render(<KetQuaV2 ketQua={voiGioiHan()} onLamBaiConLai={() => {}} />);
    const gh = screen.getByTestId("disc-v2-gioi-han-con");
    expect(gh.textContent).toContain("độ tin cậy thấp");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(GH.tieuDe);
    expect(gh.textContent).toContain(GH.lyDo);
    expect(gh.textContent).toContain(GH.luuY);
    expect(screen.getByTestId("disc-v2-gioi-han-goi-y-con").querySelectorAll("li")).toHaveLength(2);
    expect(gh.querySelector("img")).toBeNull();
    expect(gh.textContent).not.toMatch(/\d+\s*\/\s*100|điểm/i);
    expect(screen.queryByRole("button", { name: /làm lại|Xem lại câu trả lời/i })).toBeNull();
  });

  it("sửa câu trả lời chỉ là lối PHỤ (không bắt buộc)", () => {
    const sua = vi.fn();
    render(<KetQuaV2 ketQua={voiGioiHan()} onLamBaiConLai={sua} />);
    fireEvent.click(screen.getByRole("button", { name: "Sửa câu trả lời (không bắt buộc)" }));
    expect(sua).toHaveBeenCalledTimes(1);
  });

  it("máy chủ chưa gửi nội dung giới hạn ⇒ dùng đúng câu máy chủ đã trả, vẫn có nhãn, KHÔNG tự bịa gợi ý", () => {
    const kq = ketQuaMau("chua-du");
    if (kq.hocSinh.ok) throw new Error("mẫu phải là chưa đủ");
    const { gioiHan: _bo, ...khongGioiHan } = kq.hocSinh;
    render(<KetQuaV2 ketQua={{ ...kq, hocSinh: khongGioiHan as never }} onLamBaiConLai={() => {}} />);
    const gh = screen.getByTestId("disc-v2-gioi-han-con");
    expect(gh.textContent).toContain(kq.hocSinh.thongBao);
    expect(gh.textContent).toContain("độ tin cậy thấp");
    expect(screen.queryByTestId("disc-v2-gioi-han-goi-y-con")).toBeNull();
  });
});
