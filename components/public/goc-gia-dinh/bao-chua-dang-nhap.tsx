"use client";
/** Một dòng ở đầu trang quà khi vừa quay về từ lượt đăng nhập Google bị huỷ hoặc lỗi. Phụ huynh đã đăng nhập ⇒ chỉ xoá dấu cũ. */
import { useEffect, useState } from "react";
import { CHU_CHUA_DANG_NHAP_XONG, layDauChuaXong, xoaDauDuongVe } from "@/lib/goc-gia-dinh/vao-cong";
import "@/app/(public)/pub-design/ggd-vao-cong.css";

export function BaoChuaDangNhap({ daVao }: { daVao: boolean }) {
  const [hien, setHien] = useState(false);
  useEffect(() => {
    if (daVao) return xoaDauDuongVe();
    // Dấu chỉ có ở trình duyệt: HTML máy chủ luôn không có dòng này.
    if (layDauChuaXong()) setHien(true);
  }, [daVao]);
  return hien ? (
    <p className="ggd-vc-bao" role="status" data-testid="chua-dang-nhap-xong">
      {CHU_CHUA_DANG_NHAP_XONG}
    </p>
  ) : null;
}
