"use client";
/** Liên kết sang một «màn»: `<a href="#…">` thật (mở thẳng, mở thẻ mới được); bấm thường thì đi trong trang, giữ lịch sử cho nút Back. */
import { createContext, useContext, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { hashCuaMan, type Man } from "./khu";

export const DiToiMan = createContext<(m: Man) => void>(() => undefined);

export function LienMan({ man, onClick, children, ...con }: { man: Man } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const di = useContext(DiToiMan);
  const bam = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    di(man);
  };
  return (
    <a {...con} href={hashCuaMan(man) || "/tu-sach"} onClick={bam}>
      {children}
    </a>
  );
}
