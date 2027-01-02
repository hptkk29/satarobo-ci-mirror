"use client";
/**
 * Trình đọc ebook bản V2 — phóng to, toàn màn hình, cổng đọc tiếp vẫn do `useTuSachVm` của bản đang chạy.
 * Chỉ hiện sau khi phụ huynh bấm «Đọc sách», để trang không dài sẵn.
 *
 * Owner 19/12/2026 («size đọc quá bé, chưa có kiểu giống đọc sách — đọc 2 trang rồi lật sang như SGK»):
 *  · «Vừa khung» = trang lấp đầy khung đọc (khung cao theo màn hình), không còn trang rộng cố định 420px;
 *  · màn rộng (≥1024px) mở HAI trang như sách: bìa đứng riêng, rồi (2,3), (4,5)… — `capTrang`; lật 2 trang một lần,
 *    hiệu ứng gập quanh gáy sách (CSS, tắt khi `prefers-reduced-motion`); màn hẹp lật từng trang;
 *  · vuốt ngang (cảm ứng) và phím ← → để lật; nạp sẵn ảnh cặp trang kế tiếp.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { TuSachVm } from "../vm";
import { capTrang } from "./cap-trang";

type Huong = "sau" | "truoc";
const MOT_NUA_LAT_MS = 190;

function useHaiTrang(): boolean {
  const [hai, setHai] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const doc = () => setHai(mq.matches);
    doc();
    mq.addEventListener("change", doc);
    return () => mq.removeEventListener("change", doc);
  }, []);
  return hai;
}

/** Đúng phần view-model mà trình đọc dùng, để Tủ sách trong cổng phụ huynh (`components/portal/tu-sach/doc-ebook.tsx`) dựng được mà không cần cả VM của trang công khai. */
export type TrinhDocVm = Pick<
  TuSachVm,
  | "trang" | "soTrangDocThu" | "denTrang" | "anhCua" | "rsecCls" | "readerAria" | "readerCls" | "full" | "toanManHinh" | "nhanToanManHinh"
  | "zoom" | "zoomScale" | "thuNho" | "phongTo" | "vuaKhung" | "vuaKhungCls" | "nhapDup"
> & { sachMo: Pick<TuSachVm["sachMo"], "ten" | "soTrang" | "loai" | "lop"> };

export function TrinhDocV2({ vm, onDong }: { vm: TrinhDocVm; onDong: () => void }) {
  const { sachMo, trang } = vm;
  const haiTrang = useHaiTrang();
  const cap = capTrang(trang, sachMo.soTrang, haiTrang, vm.soTrangDocThu);
  const [lat, setLat] = useState<{ huong: Huong; buoc: 1 | 2 } | null>(null);
  const hen = useRef<number[]>([]);
  const vuot = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => () => hen.current.forEach((id) => window.clearTimeout(id)), []);

  const chuyen = useCallback(
    (huong: Huong) => {
      const dich = huong === "sau" ? cap.sau : cap.truoc;
      if (dich === null || lat) return;
      if (typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        vm.denTrang(dich);
        return;
      }
      setLat({ huong, buoc: 1 });
      hen.current.push(
        window.setTimeout(() => {
          vm.denTrang(dich);
          setLat({ huong, buoc: 2 });
          hen.current.push(window.setTimeout(() => setLat(null), MOT_NUA_LAT_MS));
        }, MOT_NUA_LAT_MS),
      );
    },
    [cap.sau, cap.truoc, lat, vm],
  );

  // Phím ← → (trừ khi đang gõ trong ô nhập).
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "ArrowRight") chuyen("sau");
      else if (e.key === "ArrowLeft") chuyen("truoc");
    };
    window.addEventListener("keydown", phim);
    return () => window.removeEventListener("keydown", phim);
  }, [chuyen]);

  // Nạp sẵn ảnh cặp trang kế tiếp (và cặp trước) để lật không chớp trắng.
  useEffect(() => {
    const ke = [cap.sau, cap.sau !== null && haiTrang ? cap.sau + 1 : null, cap.truoc];
    for (const so of ke) {
      if (so !== null && so >= 1 && so <= Math.min(sachMo.soTrang, vm.soTrangDocThu)) new Image().src = vm.anhCua(so);
    }
  }, [cap.sau, cap.truoc, haiTrang, sachMo.soTrang, vm]);

  const lopSach = ["tsv-sach", haiTrang ? "hai" : "mot", lat ? `lat-${lat.huong}-${lat.buoc}` : ""].filter(Boolean).join(" ");

  return (
    <section id="trinh-doc" className={vm.rsecCls.replace("sec gridbg ", "tsv-doc ")} aria-label={vm.readerAria}>
      <div className={vm.readerCls}>
        <div className="rd-bar">
          <button
            type="button"
            className="rd-btn rd-txt"
            onClick={() => {
              if (vm.full) vm.toanManHinh();
              onDong();
            }}
          >
            Đóng sách
          </button>
          <div className="rd-title">
            <b>{sachMo.ten}</b>
            <span>
              {sachMo.loai} · {sachMo.lop}
            </span>
          </div>
          <div className="rd-tools">
            <div className="rd-pager">
              <button type="button" className="rd-btn" onClick={() => chuyen("truoc")} disabled={cap.truoc === null} aria-label={haiTrang ? "Lật về trước" : "Trang trước"}>
                ‹
              </button>
              <span className="rd-num" aria-live="polite">
                Trang <b>{cap.nhan}</b>/{sachMo.soTrang}
              </span>
              <button type="button" className="rd-btn" onClick={() => chuyen("sau")} disabled={cap.sau === null} aria-label={haiTrang ? "Lật sang trang sau" : "Trang sau"}>
                ›
              </button>
            </div>
            <div className="rd-zoom">
              <button type="button" className="rd-btn" onClick={vm.thuNho} aria-label="Thu nhỏ">
                −
              </button>
              <span className="rd-pct" aria-live="polite">
                {vm.zoom}%
              </span>
              <button type="button" className="rd-btn" onClick={vm.phongTo} aria-label="Phóng to">
                +
              </button>
            </div>
            <button type="button" className={vm.vuaKhungCls} onClick={vm.vuaKhung}>
              Vừa khung
            </button>
            <button type="button" className="rd-btn rd-txt" onClick={vm.toanManHinh} aria-pressed={vm.full}>
              {vm.nhanToanManHinh}
            </button>
          </div>
        </div>
        <div className="rd-body">
          <div
            className="rd-stage"
            // Đang phóng to thì phải kéo ngang được để xem phần bị khuất; «vừa khung» thì vuốt ngang là lật trang.
            style={vm.zoom > 100 ? { touchAction: "auto" } : undefined}
            onDoubleClick={vm.nhapDup}
            title="Nhấp đúp để phóng to hoặc trở về vừa khung"
            onPointerDown={(e) => {
              vuot.current = e.pointerType === "touch" && vm.zoom === 100 ? { x: e.clientX, y: e.clientY } : null;
            }}
            onPointerUp={(e) => {
              const dau = vuot.current;
              vuot.current = null;
              if (!dau) return;
              const dx = e.clientX - dau.x;
              if (Math.abs(dx) > 50 && Math.abs(e.clientY - dau.y) < 60) chuyen(dx < 0 ? "sau" : "truoc");
            }}
          >
            <div className={lopSach} style={{ "--z": vm.zoomScale } as React.CSSProperties}>
              {cap.trang.map((so) => (
                <div key={so} className="tsv-to">
                  <p className="tsv-doc-cho">Trang {so}: đang tải ảnh trang. Nếu không hiện, ba mẹ kiểm tra mạng rồi lật lại.</p>
                  <img
                    key={vm.anhCua(so)}
                    src={vm.anhCua(so)}
                    alt={so === 1 ? "Trang bìa" : `Trang ${so} — ${sachMo.ten}`}
                    onError={(e) => (e.currentTarget.style.display = "none")}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
