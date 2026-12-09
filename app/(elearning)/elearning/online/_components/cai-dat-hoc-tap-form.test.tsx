/**
 * [ONL-CDF-*] Form "Cài đặt học tập" sau phương án A của #1300 (Owner 27/11/2026: LUÔN cho xem điểm bài đã khoá xem lại).
 * Ô tick "Cho xem điểm của bài đã khoá xem lại" bị bỏ vì không còn tác dụng; khi lưu, form vẫn GỬI NGUYÊN giá trị cờ đã lưu
 * (schema strict + trường bắt buộc: không đổi schema, không đổi dữ liệu).
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { caiDatHocTapSchema, caiDatKhoiDauChoBanNhap, type CaiDatHocTap } from "@/lib/elearning-online/cai-dat-hoc-tap";
import { CaiDatHocTapForm } from "./cai-dat-hoc-tap-form";

const luu = vi.hoisted(() => vi.fn<(goi: { versionId: string; caiDat: unknown }) => Promise<{ ok: true }>>(async () => ({ ok: true })));
vi.mock("../_actions", () => ({ luuCaiDatAction: luu }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => {
  cleanup();
  luu.mockClear();
});

describe("[ONL-CDF-01] ô tick đã bỏ", () => {
  it("không còn ô 'Cho xem điểm của bài đã khoá xem lại'; ô 'Không cho xem lại bài đã qua' và ô chọn 'Hiển thị kết quả' vẫn còn", () => {
    render(<CaiDatHocTapForm versionId="v1" caiDat={caiDatKhoiDauChoBanNhap()} duocSua />);
    expect(screen.queryByText(/Cho xem điểm của bài đã khoá xem lại/)).toBeNull();
    expect(screen.getByRole("checkbox", { name: /Không cho xem lại bài đã qua/ })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Hiển thị kết quả" })).toBeTruthy();
  });
});

describe("[ONL-CDF-02] tương thích đọc/lưu", () => {
  for (const coCu of [true, false]) {
    it(`cờ đã lưu = ${coCu} ⇒ bấm Lưu gửi lại đúng ${coCu}, và gói gửi đi qua được schema strict`, async () => {
      render(<CaiDatHocTapForm versionId="v1" caiDat={{ ...caiDatKhoiDauChoBanNhap(), choXemDiemBaiKhoaXemLai: coCu }} duocSua />);
      fireEvent.click(screen.getByRole("button", { name: "Lưu cài đặt" }));
      await waitFor(() => expect(luu).toHaveBeenCalledTimes(1));
      const goi = luu.mock.calls[0]![0];
      expect(goi.versionId).toBe("v1");
      expect(goi.caiDat).toHaveProperty("choXemDiemBaiKhoaXemLai", coCu);
      expect(caiDatHocTapSchema.safeParse(goi.caiDat).success).toBe(true);
    });
  }
});

/** Cài đặt đặt ĐỦ MỌI khoá của schema (giá trị khác các số dự phòng của form) — gồm cả những khoá KHÔNG có ô trên form. */
const DAY_DU: CaiDatHocTap = {
  tinhDaXemPhanTramVideo: 85,
  baiTapDatPhanTram: 65,
  moBaiTiepTheo: "THEO_CHUONG",
  khoaHoanThanhPhanTramBaiBatBuoc: 80,
  khongChoXemLaiBaiDaQua: true,
  thiCuoiKhoa: { bat: true, diemDat: 60, soLanThi: 3, phut: 45 },
  xemKetQua: "CHI_DIEM",
  hienDapAn: "SAU_KHI_DE_DONG",
  dongDapAnLuc: "2026-12-01T10:00:00+07:00",
  choXemDiemBaiKhoaXemLai: false,
  tuCapChungNhan: false,
  hocThu: { dangKyMienPhi: true, gioiHanSoBai: 2, hanNgay: 7, toiDaKhoaMienPhi: 3 },
  dongKetQuaChungNhan: "Hoàn thành {số bài} bài, điểm {điểm}",
};

/** Vẽ form với `caiDat`, làm `thaoTac`, bấm Lưu, trả `caiDat` trong gói gửi lên server. */
async function goiGui(caiDat: CaiDatHocTap, thaoTac: () => void = () => {}) {
  render(<CaiDatHocTapForm versionId="v1" caiDat={caiDat} duocSua />);
  thaoTac();
  fireEvent.click(screen.getByRole("button", { name: "Lưu cài đặt" }));
  await waitFor(() => expect(luu).toHaveBeenCalledTimes(1));
  return luu.mock.calls[0]![0].caiDat;
}

describe("[ONL-CDF-03] lưu form KHÔNG làm mất giá trị không có trên form", () => {
  it("fixture hợp lệ và phủ ĐỦ khoá của schema (thêm khoá mới vào schema thì phải thêm vào đây)", () => {
    expect(caiDatHocTapSchema.safeParse(DAY_DU).success).toBe(true);
    expect(Object.keys(DAY_DU).sort()).toEqual(Object.keys(caiDatHocTapSchema.shape).sort());
  });

  it("không đổi gì rồi Lưu ⇒ gói gửi ĐÚNG BẰNG cài đặt đã lưu (hienDapAn · dongDapAnLuc · tuCapChungNhan · hocThu kể cả khoá lồng · dongKetQuaChungNhan)", async () => {
    expect(await goiGui(DAY_DU)).toStrictEqual(DAY_DU);
  });

  it("giá trị `null` / `false` đã lưu được giữ NGUYÊN, không bị coi là vắng", async () => {
    const coNull: CaiDatHocTap = { ...DAY_DU, hienDapAn: "KHONG_BAO_GIO", dongDapAnLuc: null, dongKetQuaChungNhan: null, tuCapChungNhan: false, hocThu: { dangKyMienPhi: false, gioiHanSoBai: null, hanNgay: null, toiDaKhoaMienPhi: null } };
    expect(await goiGui(coNull)).toStrictEqual(coNull);
  });

  const suaMotO: { ten: string; thaoTac: () => void; doi: Partial<CaiDatHocTap> }[] = [
    { ten: "ô % video", thaoTac: () => fireEvent.change(screen.getByLabelText("Bài video tính là đã xem khi xem ≥ (%)"), { target: { value: "70" } }), doi: { tinhDaXemPhanTramVideo: 70 } },
    { ten: "bỏ tick 'Không cho xem lại bài đã qua'", thaoTac: () => fireEvent.click(screen.getByRole("checkbox", { name: /Không cho xem lại bài đã qua/ })), doi: { khongChoXemLaiBaiDaQua: false } },
    { ten: "ô chọn 'Hiển thị kết quả'", thaoTac: () => fireEvent.change(screen.getByRole("combobox", { name: "Hiển thị kết quả" }), { target: { value: "DIEM_VA_DUNG_SAI" } }), doi: { xemKetQua: "DIEM_VA_DUNG_SAI" } },
    { ten: "xoá trống 'Số lần thi tối đa'", thaoTac: () => fireEvent.change(screen.getByLabelText("Số lần thi tối đa"), { target: { value: "" } }), doi: { thiCuoiKhoa: { ...DAY_DU.thiCuoiKhoa, soLanThi: null } } },
  ];
  for (const s of suaMotO) {
    it(`sửa ${s.ten} ⇒ CHỈ trường đó đổi: giá trị mới trên form thắng giá trị đã lưu, phần còn lại giữ nguyên`, async () => {
      expect(await goiGui(DAY_DU, s.thaoTac)).toStrictEqual({ ...DAY_DU, ...s.doi });
    });
  }
});

describe("[ONL-CDF-04] không đặt thêm mặc định", () => {
  it("cài đặt KHÔNG có trường tuỳ chọn nào ⇒ gói gửi không mọc thêm khoá", async () => {
    const goc = caiDatKhoiDauChoBanNhap();
    expect(await goiGui(goc)).toStrictEqual(goc);
  });
});
