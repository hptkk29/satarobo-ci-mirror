"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { nhanQuaVaoTaiKhoan } from "@/lib/goc-gia-dinh/dung-qua-tai-khoan";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { VAN_BAN_NHAN_BANG_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";

/** Nhận bộ quà ngay trong kho: một lần bấm, không nhập gì. Lỗi ⇒ nói rõ + lối phiếu SĐT (`duongPhieu`). */
export function NutNhanVaoKho({ nguon, duongPhieu }: { nguon: NguonQua; duongPhieu: string }) {
  const router = useRouter();
  const id = useId();
  const khoa = useRef(false);
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState("");

  async function nhan() {
    if (khoa.current) return;
    khoa.current = true;
    setDangGui(true);
    setLoi("");
    const kq = await nhanQuaVaoTaiKhoan(nguon);
    // Thành công: giữ nút khoá, máy chủ vẽ lại kho với bộ quà đã mở.
    if (kq.ok) return router.refresh();
    khoa.current = false;
    setDangGui(false);
    setLoi(kq.thongBao);
  }

  return (
    <>
      <span id={`${id}-md`} className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">
        {VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy}
      </span>
      <button
        type="button"
        onClick={nhan}
        disabled={dangGui}
        aria-describedby={`${id}-md`}
        className="flex h-11 w-fit items-center rounded-xl bg-[var(--sr-purple,#620c8b)] px-4 font-bold text-white disabled:opacity-70"
        data-testid="kho-qua-nhan"
      >
        {dangGui ? "Đang mở quà…" : "Nhận bộ quà này"}
      </button>
      {loi ? (
        <span role="alert" data-testid="kho-qua-loi">
          {loi}{" "}
          <a href={duongPhieu} className="font-bold text-[var(--sr-purple-text)] underline">
            Nhận bằng số điện thoại
          </a>
        </span>
      ) : null}
    </>
  );
}
