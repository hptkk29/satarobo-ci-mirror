/**
 * Cặp trang của trình đọc ebook V2 «mở hai trang như sách» (Owner 19/12/2026: «đọc 2 trang rồi lật sang như SGK»).
 * Bìa (trang 1) đứng riêng; sau đó (2,3), (4,5)…; sách có số trang chẵn ⇒ trang cuối đứng riêng.
 * Một trang (màn hẹp) ⇒ lật từng trang như cũ. Trang bên phải chỉ hiện khi còn trong giới hạn đọc (`gioiHan`).
 * Hàm thuần — trình đọc chỉ vẽ theo kết quả và gọi `denTrang(truoc|sau)` khi lật.
 */
export type CapTrang = {
  /** Các trang đang mở, theo thứ tự trái → phải (1 hoặc 2 trang). */
  trang: readonly number[];
  /** Đích khi lật về trước / sang sau; `null` = đã ở đầu / cuối sách. */
  truoc: number | null;
  sau: number | null;
  /** Nhãn đếm trang, ví dụ «2–3» hoặc «1». */
  nhan: string;
};

export function capTrang(trangHienTai: number, soTrang: number, haiTrang: boolean, gioiHan: number = soTrang): CapTrang {
  const tong = Math.max(1, soTrang);
  const t = Math.max(1, Math.min(tong, Math.trunc(trangHienTai) || 1));
  if (!haiTrang || t === 1) {
    const sau = haiTrang ? (tong >= 2 ? 2 : null) : t < tong ? t + 1 : null;
    return { trang: [t], truoc: t > 1 ? t - 1 : null, sau, nhan: String(t) };
  }
  const trai = t % 2 === 0 ? t : t - 1;
  const phai = trai + 1 <= Math.min(tong, Math.max(trai, gioiHan)) ? trai + 1 : null;
  return {
    trang: phai ? [trai, phai] : [trai],
    truoc: trai === 2 ? 1 : trai - 2,
    sau: trai + 2 <= tong ? trai + 2 : null,
    nhan: phai ? `${trai}–${phai}` : String(trai),
  };
}
