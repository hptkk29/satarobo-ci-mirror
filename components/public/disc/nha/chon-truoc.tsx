"use client";
/** Hai lối vào bài. Lựa chọn đi theo neo của liên kết (không cần JavaScript, không gửi lên máy chủ); màn làm bài đọc rồi xoá ngay. */
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { khoMacDinh } from "@/components/disc/ban-nhap";
import { NEO, docMay } from "./may";

export function ChonTruoc() {
  const [doDang, setDoDang] = useState(false);
  useEffect(() => {
    const m = docMay(khoMacDinh(), Date.now());
    setDoDang(!!(m?.lon || m?.con));
  }, []);
  return (
    <>
      <div className="dn-bat">
        <a href={`/disc/bat-dau${NEO.con}`}>
          <b>Con</b>
          <span>16 câu, chọn theo lớp của con</span>
          <ArrowRight size={28} aria-hidden="true" />
        </a>
        <a href={`/disc/bat-dau${NEO.lon}`}>
          <b>Ba mẹ</b>
          <span>16 câu về chính mình</span>
          <ArrowRight size={28} aria-hidden="true" />
        </a>
      </div>
      {doDang ? (
        <p>
          <a className="dn-lk" href="/disc/bat-dau">
            Mở lại bài đang có trong tab này
          </a>
        </p>
      ) : null}
    </>
  );
}
