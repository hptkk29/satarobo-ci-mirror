"use client";
/** «Sổ sức khỏe gia đình và công cụ mở rộng»: DÙNG LẠI trang cũ (view + view-model + động cơ), không khoá kết quả/bản in. */
import { useEffect, useState } from "react";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { SucKhoeTrang } from "../suc-khoe-trang";
import { thuGhi } from "../kho-bai-do";
import { ChonGiuLau } from "./chon-giu-lau";
import { mayChoLuu } from "./luu-cong-cu";

export function SoGiaDinh({ boQua }: { boQua: BoQua | null }) {
  // Hai nơi giữ khác nhau: SỔ (lượt đã xong) ở máy như trước (OD-03); BÀI DỞ mặc định chỉ ở tab (OD-07).
  const [choLuuSo, setChoLuuSo] = useState(true);
  const [choLuuTab, setChoLuuTab] = useState(true);
  useEffect(() => {
    setChoLuuSo(thuGhi("may"));
    setChoLuuTab(mayChoLuu());
    ghiSuKien("family_feature_view", { tinhNang: "suc-khoe", congCu: "so-gia-dinh" });
  }, []);
  return (
    <div className="sk2-so">
      <div className="wrap sk2-so-thanh">
        <a href="/suc-khoe">← Về 6 công cụ nhỏ</a>
        <p>
          Sổ sức khỏe gia đình. Kết quả và bản in xem ngay, không cần để lại thông tin.{" "}
          {choLuuSo ? "Các lượt đã làm xong được lưu trong sổ trên máy này cho tới khi anh chị xoá." : "Máy này không cho lưu: đóng trang là sổ sẽ mất."}
        </p>
        <ChonGiuLau giuDuocTrongTab={choLuuTab} moLai="mở lại sổ" />
      </div>
      <SucKhoeTrang daMoKhoa={false} v2 boQua={boQua} />
    </div>
  );
}
