"use client";
/** Trạng thái tài khoản của trang (máy chủ đọc sẵn ⇒ không nháy phiếu SĐT). Ngoài nhà cung cấp ⇒ `null` ⇒ khối nhận quà chạy y như trước. */
import { createContext, useContext, useEffect, useRef } from "react";
import { ganTheVaoTaiKhoan } from "@/lib/goc-gia-dinh/dung-qua-tai-khoan";
import type { TaiKhoanTrang } from "@/lib/goc-gia-dinh/tai-khoan-trang";
import { BaoChuaDangNhap } from "./bao-chua-dang-nhap";

const NguCanh = createContext<TaiKhoanTrang | null>(null);
export const useTaiKhoanTrang = (): TaiKhoanTrang | null => useContext(NguCanh);

/** Vừa đăng nhập mà máy còn thẻ quà từ phiếu SĐT ⇒ gắn vào tài khoản một lần, chạy ngầm. */
export function GanTheQua() {
  const daGoi = useRef(false);
  useEffect(() => {
    if (daGoi.current) return;
    daGoi.current = true;
    void ganTheVaoTaiKhoan();
  }, []);
  return null;
}

export function CungCapTaiKhoan({ giaTri, children }: { giaTri: TaiKhoanTrang | null; children: React.ReactNode }) {
  return (
    <NguCanh.Provider value={giaTri}>
      {giaTri?.kieu === "phu-huynh" && giaTri.conThe ? <GanTheQua /> : null}
      {giaTri ? <BaoChuaDangNhap daVao={giaTri.kieu === "phu-huynh"} /> : null}
      {children}
    </NguCanh.Provider>
  );
}
