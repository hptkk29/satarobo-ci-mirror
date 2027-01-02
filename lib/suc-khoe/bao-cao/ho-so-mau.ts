/**
 * HAI HỒ SƠ GIẢ LẬP cho báo cáo minh họa ở trang công khai (Owner 29/12/2026, HEALTH-01/03). Chỉ có ĐẦU VÀO: báo cáo do `taoBaoCao` dựng, đúng hàm
 * Cổng phụ huynh dùng (ca `[SK-BC-10]`). Ngày tính cố định để tuổi trong hồ sơ không trôi theo lịch.
 */
import type { HoSoBaoCao } from "./tao-bao-cao";

export const NGAY_MAU = "2026-12-29";

export const HO_SO_MAU_1: HoSoBaoCao = {
  ten: "Hồ sơ mẫu 1",
  ns: "2017-12-29",
  gt: "nu",
  do: { ngay: NGAY_MAU, cao: 132, nang: 28 },
  tl: {
    ngu: ["9"], nguDeu: ["lech"], vd: ["45"], mh: ["1-2"], rau: ["0-2"],
    thich: ["nhac", "xe", "vot"], khongThich: ["va-cham"], kieu: ["nha"], cho: ["trong", "ngoai"], dungCu: ["xe-dap", "vot"], hanChe: ["khong"],
    diUng: ["khong"], khongAn: ["khong"], mon: ["com", "trai-cay"],
    cung: ["me", "bo"], ranh: ["toi", "cuoi-tuan"],
  },
};

export const HO_SO_MAU_2: HoSoBaoCao = {
  ten: "Hồ sơ mẫu 2",
  ns: "2017-12-29",
  gt: "nam",
  do: { ngay: NGAY_MAU, cao: 134, nang: 29.5 },
  tl: {
    ngu: ["10"], nguDeu: ["deu"], vd: ["90"], mh: ["2-3"], rau: ["3-5"],
    thich: ["bong", "chay"], khongThich: ["khong"], kieu: ["ban"], cho: ["ngoai"], dungCu: ["bong"], hanChe: ["khong"],
    diUng: ["tom-cua"], khongAn: ["ca"], mon: ["nuoc"],
    cung: ["bo", "ong-ba"], ranh: ["cuoi-tuan"],
  },
};
