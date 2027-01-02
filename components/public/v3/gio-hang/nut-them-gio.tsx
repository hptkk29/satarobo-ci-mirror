"use client";

/**
 * «Thêm vào giỏ» của khoá online (Figma «Thêm giỏ thành công / thất bại»). Chỉ ghi `{loai, id, soLuong}` vào kho giỏ ở trình duyệt (`kho-gio`); không giá, không mạng.
 * Chỉ được vẽ khi server bật giỏ (`coGioHang` do `page.tsx` truyền xuống) — thành phần này KHÔNG đọc cờ.
 */
import { useState } from "react";
import { DuongDan } from "../ui/duong-dan";
import { themVaoGio } from "./kho-gio";
import type { KetQuaThem } from "./gio";

const THONG_BAO: Record<KetQuaThem, string> = {
  ok: "Đã thêm khoá vào giỏ hàng.",
  "da-co": "Khoá này đã có trong giỏ hàng.",
  day: "Giỏ hàng đã đầy. Ba mẹ thanh toán hoặc xoá bớt khoá trước khi thêm.",
  loi: "Chưa lưu được giỏ hàng: trình duyệt đang chặn lưu trữ. Ba mẹ bật lưu trữ cho trang này hoặc nhờ tư vấn đặt khoá.",
};

export function NutThemGio({ id, nhan }: { id: string; nhan: string }) {
  const [kq, setKq] = useState<KetQuaThem | null>(null);
  return (
    <div className="pub-ctk-them-gio">
      <button type="button" className="pub-nut pub-nut--toi" onClick={() => setKq(themVaoGio(id))}>
        <span>{nhan}</span>
      </button>
      <p className="pub-ctk-them-gio-tb pub-t-small" role={kq === "loi" || kq === "day" ? "alert" : "status"} aria-live="polite">
        {kq ? THONG_BAO[kq] : null}
        {kq === "ok" || kq === "da-co" ? (
          <>
            {" "}
            <DuongDan href="/gio-hang" className="pub-ctk-lk">
              Xem giỏ hàng
            </DuongDan>
          </>
        ) : null}
      </p>
    </div>
  );
}
