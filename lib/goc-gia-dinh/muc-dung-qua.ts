/** Ba mức dùng một món quà — THUẦN, trình duyệt và máy chủ cùng import. Thứ tự số = mức cao dần (DB giữ mức cao nhất). */
export const MUC_DUNG_QUA = { mo: 1, dung: 2, xong: 3 } as const;
export type MucDungQua = keyof typeof MUC_DUNG_QUA;
/** «Có dùng» = trang món quà hiện trên màn hình đủ ngần này giây (không tính lúc chuyển sang tab khác). */
export const GIAY_CO_DUNG = 30;
