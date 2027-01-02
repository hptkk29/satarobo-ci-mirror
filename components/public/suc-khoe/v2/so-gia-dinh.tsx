"use client";
/**
 * «Sổ sức khỏe gia đình và công cụ mở rộng»: DÙNG LẠI trang cũ (view + view-model + động cơ), không khoá kết quả; không còn nút In/PDF (HF4-D1).
 * Đầu trang theo Figma «Sức khoẻ V2 · Sổ nhiều người» (đường dẫn, nhãn, tiêu đề, một câu dẫn): phần đầu cũ (hero «Cả nhà khoẻ mỗi ngày», thanh chuyển
 * DISC / Sức khoẻ / Tủ sách) được ẩn bằng CSS trong `.sk2-so` (`suc-khoe-so.css`) — markup sinh từ artifact không sửa tay. Chữ theo mã hiện tại.
 */
import { useEffect, useState } from "react";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { SucKhoeTrang } from "../suc-khoe-trang";
import { thuGhi } from "../kho-bai-do";
import { ChonGiuLau } from "./chon-giu-lau";
import { ghiDangMo } from "./dang-mo";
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
    <div className={`sk2-so ${LOP_GGD2}`}>
      <nav className="skv-duong" aria-label="Breadcrumb">
        <div className="skv-khung">
          <a href="/">Trang chủ</a>
          <span aria-hidden="true">/</span>
          <a href="/suc-khoe" onClick={() => ghiDangMo(null)}>
            Sức khỏe cả nhà
          </a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Sổ sức khỏe gia đình</span>
        </div>
      </nav>
      <header className="sk2-so-dau">
        <div className="skv-khung">
          <p className="g2-eyebrow">Sức khỏe · Công cụ mở rộng</p>
          <h1 className="g2-hero">Sổ sức khỏe cả nhà</h1>
          <div className="sk2-so-thanh">
            <p>
              Sổ sức khỏe gia đình. Kết quả và cảnh báo xem ngay, không cần để lại thông tin.{" "}
              {choLuuSo ? "Các lần đã làm xong được lưu trong sổ trên máy này cho đến khi ba mẹ xoá." : "Máy này không cho lưu: đóng trang là sổ sẽ mất."}
            </p>
            <a href="/suc-khoe" onClick={() => ghiDangMo(null)}>
              ← Về 6 công cụ nhỏ
            </a>
            <ChonGiuLau giuDuocTrongTab={choLuuTab} moLai="mở lại sổ" />
          </div>
        </div>
      </header>
      <SucKhoeTrang daMoKhoa={false} v2 boQua={boQua} />
    </div>
  );
}
