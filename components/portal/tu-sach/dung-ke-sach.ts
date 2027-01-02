"use client";
/**
 * Kệ của tài khoản ở phía trình duyệt: dữ liệu đầu do máy chủ dựng, ghi qua `POST /api/portal/tu-sach/ke-sach`.
 * Yêu thích đổi ngay trên màn rồi trả lại như cũ nếu chưa lưu được. «Đã mở» và trang đang đọc chỉ hiện SAU khi máy chủ đã lưu.
 */
import { useCallback, useRef, useState } from "react";
import type { LoaiSach, MaLoiKeSach, MucKeSach, PhanHoiKeSach, YeuCauKeSach } from "@/lib/tu-sach/ke-sach";

const LOI: Readonly<Partial<Record<MaLoiKeSach, string>>> = {
  CHUA_DANG_NHAP: "Phiên đăng nhập đã hết hạn. Ba mẹ đăng nhập lại giúp Sata Robo nhé.",
  QUA_NHIEU_LAN: "Bấm hơi nhanh rồi. Ba mẹ chờ ít phút rồi thử lại nhé.",
  KE_DAY: "Kệ yêu thích đã đầy. Ba mẹ bỏ bớt vài cuốn rồi thêm lại nhé.",
};

/** `null` = đã lưu. `keepalive`: vẫn gửi xong khi trang đang đóng. */
async function gui(yc: YeuCauKeSach): Promise<MaLoiKeSach | null> {
  try {
    const res = await fetch("/api/portal/tu-sach/ke-sach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(yc), keepalive: true });
    if (res.ok) return null;
    const j = (await res.json().catch(() => null)) as PhanHoiKeSach | null;
    return j && !j.ok ? j.loi : "CHUA_LUU_DUOC";
  } catch {
    return "CHUA_LUU_DUOC";
  }
}

export function useKeSach(dau: readonly MucKeSach[] | null, baoTin: (t: string) => void) {
  const [muc, setMuc] = useState<readonly MucKeSach[]>(dau ?? []);
  const [dangLuu, setDangLuu] = useState<ReadonlySet<string>>(new Set());
  const dangGui = useRef(new Set<string>());
  /** Lượt ghi trang nối đuôi nhau để trang cũ không đè trang mới. */
  const hang = useRef<Promise<unknown>>(Promise.resolve());

  const sua = useCallback((loai: LoaiSach, khoa: string, doi: Partial<MucKeSach>) => {
    setMuc((ds) => {
      const cu = ds.find((m) => m.loai === loai && m.khoa === khoa) ?? { loai, khoa, yeuThichLuc: null, moLuc: null, trang: null };
      return [...ds.filter((m) => m !== cu), { ...cu, ...doi }];
    });
  }, []);

  const doiYeuThich = async (loai: LoaiSach, khoa: string) => {
    const k = `${loai}:${khoa}`;
    if (dangGui.current.has(k)) return;
    dangGui.current.add(k);
    setDangLuu(new Set(dangGui.current));
    const cu = muc.find((m) => m.loai === loai && m.khoa === khoa)?.yeuThichLuc ?? null;
    sua(loai, khoa, { yeuThichLuc: cu ? null : new Date().toISOString() });
    const loi = await gui({ viec: "yeu-thich", loai, khoa, bat: !cu });
    if (loi) {
      sua(loai, khoa, { yeuThichLuc: cu });
      baoTin(LOI[loi] ?? (cu ? "Chưa bỏ yêu thích được, cuốn này vẫn còn trên kệ. Ba mẹ thử lại nhé." : "Chưa lưu được vào yêu thích. Ba mẹ kiểm tra mạng rồi bấm lại nhé."));
    }
    dangGui.current.delete(k);
    setDangLuu(new Set(dangGui.current));
  };

  const ghiMoSgk = async (khoa: string) => {
    if (!dau) return;
    const loi = await gui({ viec: "mo", loai: "sgk", khoa });
    if (loi) baoTin((loi === "KE_DAY" ? undefined : LOI[loi]) ?? "Sách mở ở tab mới, nhưng chưa ghi được vào «Đã mở gần đây».");
    else sua("sgk", khoa, { moLuc: new Date().toISOString() });
  };

  const ghiTrang = useCallback(
    (so: number, trang: number): Promise<boolean> => {
      const viec = hang.current.then(async () => {
        const loi = await gui({ viec: "mo", loai: "ebook", khoa: String(so), trang });
        if (!loi) sua("ebook", String(so), { moLuc: new Date().toISOString(), trang });
        return loi === null;
      });
      hang.current = viec;
      return viec;
    },
    [sua],
  );

  return { dungDuoc: dau !== null, muc, dangLuu, doiYeuThich, ghiMoSgk, ghiTrang };
}
