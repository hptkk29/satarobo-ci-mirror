"use client";
/** Đo trang tổng «Góc gia đình»: một lượt xem, bấm vào thẻ công cụ, bấm tạo tài khoản. Nghe theo thuộc tính (`data-diem` trên thẻ, hoặc `data-ggd-the` / `data-ggd-auth` quanh liên kết) để trang tổng vẫn là server component. */
import { useEffect } from "react";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";

export function DoHub() {
  useEffect(() => {
    ghiSuKien("gift_hub_view", { tinhNang: "chung" });
    const nghe = (e: MouseEvent) => {
      const lk = e.target instanceof Element ? e.target.closest("a") : null;
      if (lk?.closest("[data-ggd-auth]")) return ghiSuKien("auth_start", { tinhNang: "chung" });
      const ma = lk?.dataset.ggdThe ?? lk?.closest<HTMLElement>("[data-diem]")?.dataset.diem;
      const nguon = NGUON_QUA.find((n) => n === ma);
      if (nguon) ghiSuKien("gift_card_click", { tinhNang: nguon });
    };
    document.addEventListener("click", nghe);
    return () => document.removeEventListener("click", nghe);
  }, []);
  return null;
}
