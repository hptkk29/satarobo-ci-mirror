"use client";
/**
 * Đọc ebook NGAY TRONG CỔNG: dùng nguyên trình đọc của trang công khai (`TrinhDocV2`) và ảnh trang của nó (`/api/tu-sach/trang`, đọc tự do theo
 * `soTrangDocTuDo`). Tệp này chỉ giữ trạng thái đọc và báo trang đang mở để lưu vào tài khoản. Nạp khi bấm «Đọc» (kéo theo CSS trang công khai).
 */
import "@/app/(public)/pub-design/chung.css";
import "@/app/(public)/pub-design/tu-sach.css";
import "@/app/(public)/pub-design/tu-sach-v2.css";
import "./doc-ebook.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { TrinhDocV2, type TrinhDocVm } from "@/components/public/tu-sach/v2/trinh-doc";
import { soTrangDocTuDo, type Ebook } from "@/lib/tu-sach/ebook";

export type DocEbookProps = {
  ebook: Ebook;
  trangDau: number;
  onDong: () => void;
  /** Lưu trang vào tài khoản; trả `false` khi chưa lưu được. `null` = lượt này không có kệ. */
  luuTrang: ((so: number, trang: number) => Promise<boolean>) | null;
};

/** Gom các lần lật liên tiếp thành một lượt lưu. */
export const CHO_LUU_MS = 1500;

export function DocEbook({ ebook, trangDau, onDong, luuTrang }: DocEbookProps) {
  const gioiHan = soTrangDocTuDo(ebook.soTrang);
  const [trang, setTrang] = useState(trangDau);
  const [zoom, setZoom] = useState(100);
  const [full, setFull] = useState(false);
  const [luu, setLuu] = useState<{ kieu: "dang" | "loi" } | { kieu: "da"; trang: number } | null>(null);
  const khung = useRef<HTMLDivElement>(null);
  /** Trang đã mở mà chưa gửi. */
  const cho = useRef<number | null>(null);
  const daGuiLanDau = useRef(false);

  const day = useCallback(() => {
    const t = cho.current;
    if (t === null || !luuTrang) return;
    cho.current = null;
    setLuu({ kieu: "dang" });
    void luuTrang(ebook.so, t).then((ok) => setLuu(ok ? { kieu: "da", trang: t } : { kieu: "loi" }));
  }, [ebook.so, luuTrang]);

  useEffect(() => {
    cho.current = trang;
    const hen = window.setTimeout(day, daGuiLanDau.current ? CHO_LUU_MS : 0);
    daGuiLanDau.current = true;
    return () => window.clearTimeout(hen);
  }, [trang, day]);

  // Đóng sách hoặc rời trang trong lúc đang gom ⇒ gửi nốt trang cuối.
  useEffect(() => {
    window.addEventListener("pagehide", day);
    return () => {
      window.removeEventListener("pagehide", day);
      day();
    };
  }, [day]);

  useEffect(() => {
    khung.current?.focus({ preventScroll: true });
    khung.current?.scrollIntoView?.({ block: "start" });
  }, []);

  useEffect(() => {
    if (!full) return;
    const phim = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", phim);
    return () => window.removeEventListener("keydown", phim);
  }, [full]);

  const doiZoom = (z: number) => setZoom(Math.max(50, Math.min(400, z)));
  const vm: TrinhDocVm = {
    sachMo: { ten: ebook.tieuDe, soTrang: ebook.soTrang, loai: "Ebook Sata Robo", lop: ebook.doiTuong },
    trang,
    soTrangDocThu: gioiHan,
    denTrang: (so) => setTrang(Math.max(1, Math.min(gioiHan, so))),
    anhCua: (so) => (so === 1 ? `/tu-sach/bia/${ebook.so}.jpg` : `/api/tu-sach/trang/${ebook.so}/${so}`),
    rsecCls: "sec gridbg ts-rsec" + (full ? " raised" : ""),
    readerAria: `Trình đọc: ${ebook.tieuDe}`,
    readerCls: "reader" + (full ? " full" : ""),
    full,
    toanManHinh: () => setFull((f) => !f),
    nhanToanManHinh: full ? "Thoát toàn màn hình" : "Toàn màn hình",
    zoom,
    zoomScale: (zoom / 100).toFixed(2),
    phongTo: () => doiZoom(zoom + 25),
    thuNho: () => doiZoom(zoom - 25),
    vuaKhung: () => setZoom(100),
    vuaKhungCls: "rd-btn rd-txt" + (zoom === 100 ? " on" : ""),
    nhapDup: () => setZoom(zoom === 100 ? 200 : 100),
  };

  return (
    <div className="flex flex-col gap-2">
      <div ref={khung} tabIndex={-1} className="page theme-light tsc-doc">
        <TrinhDocV2 vm={vm} onDong={onDong} />
      </div>
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 text-sm text-[var(--sr-ink-muted)]" data-testid="trang-thai-luu-trang">
        {luuTrang === null ? <span>Lượt này chưa nhớ được trang đang đọc.</span> : null}
        {luu?.kieu === "dang" ? <span>Đang lưu trang…</span> : null}
        {luu?.kieu === "da" ? <span>Đã lưu trang {luu.trang}. Lần sau ba mẹ đọc tiếp từ đây, trên máy nào cũng được.</span> : null}
        {luu?.kieu === "loi" ? (
          <>
            <span aria-live="polite">Chưa lưu được trang đang đọc.</span>
            <button
              type="button"
              onClick={() => {
                cho.current = trang;
                day();
              }}
              className="min-h-11 px-2 font-bold text-[var(--sr-purple-text)] underline"
            >
              Lưu lại
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
