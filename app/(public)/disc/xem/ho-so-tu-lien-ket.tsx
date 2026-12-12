"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  giuTokenXemSom,
  layTokenXem,
  quenTokenXem,
} from "@/lib/disc/xem-token-som";
import type { KetQuaCongKhai } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { HoSoCaNhan } from "./ho-so-ca-nhan";
import { TrangThongBao } from "./trang-thong-bao";

/**
 * Vỏ client của liên kết hồ sơ: token lấy từ `location.hash` (KHÔNG BAO GIỜ từ đường dẫn/query), đổi lấy hồ sơ qua `POST /api/disc/xem` (token ở THÂN).
 *
 * Token KHÔNG nằm trên URL từ lúc tải: `instrumentation-client.ts` gọi `giuTokenXemSom()` trước `Sentry.init` (cất token vào BIẾN TRONG BỘ NHỚ, xoá fragment). Ở đây gọi lại
 * (idempotent) cho trường hợp điều hướng SPA. Lỗi mạng / 429 / 5xx ⇒ GIỮ token trong biến để «Thử lại» — KHÔNG giữ trong URL. Kết quả dứt khoát (hồ sơ · liên kết không dùng được)
 * ⇒ quên token. Mở lại liên kết trong email để xem lại.
 *
 *  - token thiếu/hỏng hình dạng ⇒ KHÔNG gọi mạng, hiện cùng trang «liên kết không dùng được»;
 *  - `cache: "no-store"` + `referrerPolicy: "no-referrer"`; không log, không sự kiện phân tích, không storage/cookie.
 */
type Trang =
  | { k: "DANG_MO" }
  | {
      k: "LOI";
      kieu: "KHONG_DUNG_DUOC" | "NHIEU_LAN" | "CHUA_DUNG_DUOC" | "MANG";
    }
  | { k: "HO_SO"; ketQua: KetQuaCongKhai };

export function HoSoTuLienKet() {
  const [trang, setTrang] = useState<Trang>({ k: "DANG_MO" });
  const dangChay = useRef(false);

  const mo = useCallback(async () => {
    if (dangChay.current) return;
    dangChay.current = true;
    try {
      setTrang({ k: "DANG_MO" });
      giuTokenXemSom(); // nếu fragment còn (chưa ai gỡ): cất vào biến + xoá khỏi URL NGAY, trước mọi việc khác
      const token = layTokenXem();
      if (!token) {
        setTrang({ k: "LOI", kieu: "KHONG_DUNG_DUOC" });
        return;
      }
      let res: Response;
      try {
        res = await fetch("/api/disc/xem", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token }),
          cache: "no-store",
          credentials: "same-origin",
          referrerPolicy: "no-referrer",
        });
      } catch {
        setTrang({ k: "LOI", kieu: "MANG" }); // giữ token trong biến để thử lại
        return;
      }
      if (res.status === 429) {
        setTrang({ k: "LOI", kieu: "NHIEU_LAN" }); // giữ token: đợi rồi thử lại
        return;
      }
      const b = (await res.json().catch(() => null)) as {
        ok?: boolean;
        ketQua?: KetQuaCongKhai;
      } | null;
      if (res.ok && b?.ok === true && b.ketQua) {
        quenTokenXem();
        setTrang({ k: "HO_SO", ketQua: b.ketQua });
        return;
      }
      if (res.status >= 500) {
        setTrang({ k: "LOI", kieu: "CHUA_DUNG_DUOC" }); // lỗi máy chủ: giữ token, thử lại được
        return;
      }
      quenTokenXem(); // 404/400/403…: token không dùng được — không giữ lại
      setTrang({ k: "LOI", kieu: "KHONG_DUNG_DUOC" });
    } finally {
      dangChay.current = false;
    }
  }, []);

  useEffect(() => {
    void mo();
  }, [mo]);

  if (trang.k === "HO_SO") return <HoSoCaNhan ketQua={trang.ketQua} />;
  if (trang.k === "LOI")
    return (
      <TrangThongBao
        kieu={trang.kieu}
        thuLai={trang.kieu === "KHONG_DUNG_DUOC" ? undefined : () => void mo()}
      />
    );
  return (
    <main className="wrap sec" style={{ paddingTop: 48, paddingBottom: 64 }}>
      <p className="dj-lead" role="status" data-testid="disc-ho-so-dang-mo">
        Đang mở hồ sơ của gia đình…
      </p>
    </main>
  );
}
