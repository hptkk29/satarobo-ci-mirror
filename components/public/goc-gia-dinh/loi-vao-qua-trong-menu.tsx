"use client";
/**
 * «Mở quà đã nhận» ở những nơi KHÔNG hỏi được máy chủ lúc dựng trang: menu «Góc gia đình» (thanh trên + menu điện thoại), bảng nút nổi,
 * và trang chủ (trang tĩnh — W2-02). KHÔNG nhận cờ từ layout (layout trang tĩnh nướng cờ lúc build): chỉ hỏi máy chủ khi máy này từng
 * nhận quà (dấu ở localStorage) hoặc đang đứng ở trang Góc gia đình V2; MÁY CHỦ quyết ở lúc chạy (`/api/goc-gia-dinh/qua-da-nhan`:
 * cờ tắt ⇒ 404, thẻ không hợp lệ ⇒ rỗng). Máy chưa từng dùng bản V2 ⇒ không lượt gọi nào, giao diện y như cũ.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { DUONG_DAN_QUA, NGUON_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { docDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { useTrangGocGiaDinhV2 } from "./tin-hieu-v2";

export const DUONG_DAN_API_QUA_DA_NHAN = "/api/goc-gia-dinh/qua-da-nhan";

export const NHAN_BO_QUA: Readonly<Record<NguonQua, string>> = { disc: "DISC", "suc-khoe": "Sức khỏe", "tu-sach": "Tủ sách" };

/** Các bộ quà máy này còn mở được. `luonHoi`: hỏi cả khi máy chưa có dấu (đang ở trang Góc gia đình V2). */
export function useBoQuaDaNhan(luonHoi: boolean): readonly NguonQua[] {
  const [ds, setDs] = useState<NguonQua[]>([]);

  useEffect(() => {
    if (!luonHoi && docDaNhan().length === 0) return;
    let huy = false;
    fetch(DUONG_DAN_API_QUA_DA_NHAN, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { boQua?: unknown } | null) => {
        if (huy || !Array.isArray(b?.boQua)) return;
        const nhan = b.boQua as unknown[];
        setDs(NGUON_QUA.filter((n) => nhan.includes(n)));
      })
      .catch(() => undefined);
    return () => {
      huy = true;
    };
  }, [luonHoi]);

  return ds;
}

/** Đặt TRONG phần menu chỉ dựng khi đang mở. */
export function LoiVaoQuaTrongMenu() {
  const ds = useBoQuaDaNhan(useTrangGocGiaDinhV2());

  return ds.map((n) => (
    <Link key={n} href={DUONG_DAN_QUA(n)} prefetch={false} data-loi-vao-qua="" data-testid={`goc-qua-${n}`}>
      <span style={{ flexGrow: 1 }}>Mở quà đã nhận · {NHAN_BO_QUA[n]}</span>
    </Link>
  ));
}
