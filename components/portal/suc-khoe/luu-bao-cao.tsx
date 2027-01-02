"use client";
/**
 * «Báo cáo đang lưu ở đâu?» — nói đúng nơi báo cáo ĐANG XEM đang nằm, và là lối DUY NHẤT gửi báo cáo lên tài khoản (ba mẹ bấm, từng người một).
 * Bốn cảnh: chưa có tài khoản lưu · đã đồng ý bản cũ · đang tạm dừng · dùng được.
 */
import { PHIEN_BAN_CAU_BAO_CAO } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { ngayHienThi, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import type { BaoCaoHook } from "./dung-bao-cao";
import type { SoTaiKhoanHook } from "./dung-so-tai-khoan";
import { NUT_CHINH, NUT_PHU } from "./kieu";

export function LuuBaoCao({ nguoi: n, h, tk, xemDongY, baoTin }: { nguoi: NguoiCong; h: BaoCaoHook; /** `null` = cờ lưu tắt, chỉ có sổ trên máy. */ tk: SoTaiKhoanHook | null; /** `null` = văn bản đã ở ngay cạnh. */ xemDongY: (() => void) | null; baoTin: (t: string) => void }) {
  const { lanNay, daLuu } = h;
  if (!lanNay) return null;
  const luu = async () => {
    if (!tk) return;
    const { v, tl, gt, can } = lanNay;
    const kq = await tk.themBaoCao(n.id, { ngay: h.ngayMoi, quyTac: v, phienBanCau: PHIEN_BAN_CAU_BAO_CAO, tl: Object.fromEntries(Object.entries(tl).map(([k, x]) => [k, [...x]])), gt, canHoiBacSi: can ?? null, doId: h.do0?.id ?? null });
    baoTin(kq.ok ? `Đã lưu báo cáo của ${n.ten} vào tài khoản.` : kq.loi);
  };
  const go = async (id: string) => {
    const kq = await tk?.xoa("xoa-bao-cao", id);
    if (kq) baoTin(kq.ok ? "Đã gỡ báo cáo này khỏi tài khoản." : kq.loi);
  };
  const trongTk = tk?.trongTk ?? false;
  const nutLuu = "Lưu báo cáo vào tài khoản";
  return (
    <section aria-label="Báo cáo đang lưu ở đâu?" className="flex flex-col items-start gap-2 rounded-2xl bg-[var(--sr-tint-purple,#f3eaf8)] p-4 text-sm leading-[22px] text-foreground" data-testid="noi-luu-bao-cao">
      <b className="text-base">Báo cáo đang lưu ở đâu?</b>
      {daLuu && trongTk ? (
        <>
          <p>Trong tài khoản, từ ngày {ngayHienThi(daLuu.ngay)}. Mở được trên máy khác sau khi đăng nhập.</p>
          <button type="button" className={NUT_PHU} disabled={tk?.dangLuu} onClick={() => void go(daLuu.id)}>
            Gỡ khỏi tài khoản
          </button>
        </>
      ) : (
        <>
          <p>{h.luuDuoc ? "Chỉ trên máy này. Xoá trình duyệt hoặc đổi máy là không thấy nữa." : "Chưa lưu được: trình duyệt này không cho lưu, đóng trang là mất."}{trongTk ? " Số đo vẫn lưu trong tài khoản." : ""}</p>
          {tk?.tamDung ? (
            <p>Việc lưu mới vào tài khoản đang tạm dừng.</p>
          ) : tk?.hieuLuc ? (
            <button type="button" className={NUT_CHINH} disabled={tk.dangLuu} onClick={() => void luu()}>
              {tk.dangLuu ? "Đang lưu…" : nutLuu}
            </button>
          ) : tk ? (
            <>
              {trongTk && <p>Văn bản đồng ý đã thêm phần báo cáo. Ba mẹ đọc và đồng ý lại thì lưu được.</p>}
              {xemDongY && (
                <button type="button" className={NUT_PHU} onClick={xemDongY}>
                  {trongTk ? "Đọc văn bản mới" : nutLuu}
                </button>
              )}
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
