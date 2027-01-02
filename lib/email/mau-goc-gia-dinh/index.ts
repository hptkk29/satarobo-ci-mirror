// lib/email/mau-goc-gia-dinh/index.ts — cổng vào duy nhất của các mẫu email Góc gia đình (E01–E05).
export { mauE01HoSoRobot, mauE02CamNangSucKhoe, mauE03BoTaiLieuTuSach, mauE04XacNhanTaiKhoan, mauE05XacNhanTraiNghiem, CAU_QUA_TANG, NUT_QUA_TANG, TIEU_QUA_TANG } from "./cac-mau";
export type { ThamSoE01, ThamSoE02, ThamSoE03, ThamSoE04, ThamSoE05 } from "./cac-mau";
export { dinhDangHanVn, urlHttpsTuyetDoi, URL_ROBOT } from "./thanh-phan";
export type { MauEmail } from "./thanh-phan";
export { urlCongPhuHuynh, urlCongPhuHuynhTuGoc, urlXemBoQuaTuGoc } from "./duong-dan-cong";
export type { DuongVaoCong } from "./duong-dan-cong";
export { khoiCongHocVien, cheMatKhauKhoiTao, QUYEN_LOI_CONG, WEBSITE_CONG_HOC_VIEN } from "./khoi-cong-hoc-vien";
export type { TaiKhoanEmail, ThamSoKhoiCong } from "./khoi-cong-hoc-vien";
export { mauE01KetQuaDisc } from "./mau-disc";
export type { ThamSoE01KetQua } from "./mau-disc";
