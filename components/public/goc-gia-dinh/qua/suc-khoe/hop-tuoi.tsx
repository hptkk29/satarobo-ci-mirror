"use client";
/**
 * W2-13: đánh dấu thẻ hoạt động HỢP TUỔI bé vừa khai trong công cụ sức khỏe. Chỉ đọc bài đang làm trên CHÍNH trình duyệt này
 * (`components/public/suc-khoe/kho-bai-do`: trong tab, hoặc bản 30 ngày phụ huynh tự chọn) — không gửi đi, không ghi thêm gì, không lên URL.
 * Không biết chắc (chưa khai, chỉ có người lớn, hoặc nhiều bé khác tuổi) ⇒ không đánh dấu gì, thẻ y như cũ. Chỉ trên màn hình, không in.
 */
import { useEffect, useState } from "react";
import { docTuMay, type SoCongCu } from "@/components/public/suc-khoe/v2/luu-cong-cu";
import { docTuoi } from "@/components/public/suc-khoe/v2/tuoi";
import { MA_CONG_CU, THANG_NGUOI_LON } from "@/lib/suc-khoe/cong-cu/adapter";
import { HIEN_THI_CHUAN_WHO } from "@/lib/suc-khoe/cong-cu/cau-hinh";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";

/** Tuổi (năm tròn) của bé trong các bài đang làm; `null` khi không có bé nào hoặc có hơn một tuổi khác nhau. */
export function tuoiBeVuaKhai(so: SoCongCu, homNay: string): number | null {
  const tuoi = new Set<number>();
  for (const ma of MA_CONG_CU) {
    const bai = so[ma];
    if (!bai) continue;
    const d = docTuoi(ma, bai, HIEN_THI_CHUAN_WHO, homNay);
    if (d.ok && d.thang < THANG_NGUOI_LON) tuoi.add(Math.floor(d.thang / 12));
  }
  return tuoi.size === 1 ? [...tuoi][0]! : null;
}

/** «3–6 tuổi» ⇒ [3, 6]. */
export function khoangTuoiThe(chu: string): readonly [number, number] | null {
  const m = /^(\d+)–(\d+) tuổi$/.exec(chu);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** Đọc SAU khi trang đã vẽ: HTML máy chủ không biết gì về máy này. */
function useTuoiBe(): number | null {
  const [tuoi, setTuoi] = useState<number | null>(null);
  useEffect(() => setTuoi(tuoiBeVuaKhai(docTuMay(), layHomNay() as string)), []);
  return tuoi;
}

export function DauHopTuoi({ tuoiThe }: { tuoiThe: string }) {
  const tuoi = useTuoiBe();
  const k = khoangTuoiThe(tuoiThe);
  if (tuoi === null || !k || tuoi < k[0] || tuoi > k[1]) return null;
  return (
    <p className="skq-hop-tuoi" data-hop-tuoi="">
      Hợp tuổi bé ({tuoi} tuổi)
    </p>
  );
}

export function GhiChuHopTuoi() {
  const tuoi = useTuoiBe();
  if (tuoi === null) return null;
  return (
    <p className="skq-ghi-hop-tuoi" role="status">
      Thẻ có dấu «Hợp tuổi bé» khớp tuổi {tuoi} vừa khai trong công cụ sức khỏe. Máy này tự đối chiếu, không gửi tuổi đi đâu.
    </p>
  );
}
