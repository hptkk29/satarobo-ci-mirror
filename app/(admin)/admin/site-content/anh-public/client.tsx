"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { canhBaoDoNet, kichThuocXuat, tinhKhungCat } from "@/lib/pub-anh/ghi-de-thuan";
import { ANH_NGHI_CHUA_DUYET, KHUNG_TOAN_SITE } from "@/lib/pub-anh/vi-tri-thuan";
import { boNhapAnhPublicAction, khoiPhucAnhPublicAction, luuNhapAnhPublicAction, nhapVeMacDinhAction, taoLinkXemTruocAction, xuatBanAnhPublicAction } from "./actions";

export interface OAnhView {
  id: string;
  w: number;
  h: number;
  macDinh: string;
  nhomTrang: string[];
  /** Địa chỉ ảnh admin đã thay ĐANG CHẠY; không có = đang dùng ảnh mặc định. */
  daThay: string | null;
  /** Bản nháp chưa xuất bản: ảnh mới, hoặc «về ảnh gốc». */
  nhap: { url: string } | { macDinh: true } | null;
  /** Các bản đã từng chạy (mới nhất trước); `url: null` = ảnh gốc. */
  lichSu: { url: string | null; luc: string }[];
}

const urlNhap = (o: OAnhView): string | null => (o.nhap ? ("url" in o.nhap ? o.nhap.url : o.macDinh) : null);

const TOI_DA_BYTE = 10 * 1024 * 1024;
const CHAP_NHAN = ["image/jpeg", "image/png", "image/webp", "image/gif"];

async function docAnh(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

function veKhung(canvas: HTMLCanvasElement, nguon: ImageBitmap, o: { w: number; h: number }, viTri: number, rongTo: number) {
  const cat = tinhKhungCat(nguon.width, nguon.height, o.w, o.h, viTri);
  canvas.width = rongTo;
  canvas.height = Math.round((rongTo * o.h) / o.w);
  const ctx = canvas.getContext("2d");
  if (!ctx) return cat;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(nguon, cat.sx, cat.sy, cat.sw, cat.sh, 0, 0, canvas.width, canvas.height);
  return cat;
}

function canvasThanhBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (b) => {
        // Trình duyệt không mã hoá được WebP sẽ trả PNG — vẫn hợp lệ, chỉ nặng hơn.
        resolve(b);
      },
      "image/webp",
      0.86,
    );
  });
}

/** Câu hỏi xác nhận xuất bản ảnh theo mã. Câu đầu GIỮ NGUYÊN (kịch bản E2E bám vào), sau đó là PHẠM VI ẢNH HƯỞNG (D2) nếu có. */
export const HOI_XUAT_BAN = "Xuất bản bản nháp này lên trang công khai?";

export function AnhPublicClient({
  oAnh,
  nhom,
  coQuyenSua,
  phamVi = {},
}: {
  oAnh: OAnhView[];
  nhom: string[];
  coQuyenSua: boolean;
  /** D2: mã ảnh → đoạn liệt kê vị trí sẽ đổi khi xuất bản ảnh dùng chung (`cauXacNhanPhamVi`). */
  phamVi?: Readonly<Record<string, string>>;
}) {
  const router = useRouter();
  const [loc, setLoc] = useState<string>("Tất cả");
  const [chiDaThay, setChiDaThay] = useState(false);
  const [dangSua, setDangSua] = useState<OAnhView | null>(null);
  const [xemLichSu, setXemLichSu] = useState<OAnhView | null>(null);
  const [dangChay, startChay] = useTransition();

  const hienThi = useMemo(
    () => oAnh.filter((o) => (loc === "Tất cả" || o.nhomTrang.includes(loc)) && (!chiDaThay || o.daThay || o.nhap)),
    [oAnh, loc, chiDaThay],
  );
  const soDaThay = oAnh.filter((o) => o.daThay || o.nhap).length;

  const chay = (viec: () => Promise<{ ok: true } | { ok: false; error: string }>, thongBao: string) =>
    startChay(async () => {
      const r = await viec();
      if (r.ok) {
        toast.success(thongBao);
        router.refresh();
      } else toast.error(r.error);
    });

  // Mở tab NGAY trong cú bấm (Safari/iOS chặn window.open sau await), rồi gán địa chỉ khi có vé.
  const xemTruoc = (o: OAnhView) => {
    const tab = window.open("about:blank", "_blank");
    startChay(async () => {
      const r = await taoLinkXemTruocAction({ id: o.id });
      if (r.ok && tab) {
        tab.opener = null;
        tab.location.href = new URL(r.url, window.location.href).href;
      } else if (r.ok) window.location.href = r.url;
      else {
        tab?.close();
        toast.error(r.error);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo trang">
        {["Tất cả", ...nhom].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setLoc(n)}
            aria-pressed={loc === n}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${loc === n ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border text-foreground hover:bg-muted"}`}
          >
            {n}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={chiDaThay} onChange={(e) => setChiDaThay(e.target.checked)} />
          Chỉ ảnh đã thay ({soDaThay})
        </label>
      </div>

      {hienThi.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Không có ảnh nào khớp bộ lọc.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {hienThi.map((o) => (
            <li key={o.id} className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="relative flex aspect-square items-center justify-center bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] p-2">
                <img src={urlNhap(o) ?? o.daThay ?? o.macDinh} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                {o.nhap && <span className="absolute left-2 top-2 rounded bg-state-warning-soft px-1.5 py-0.5 text-xs font-semibold text-state-warning-ink">{"macDinh" in o.nhap ? "Nháp: về ảnh gốc" : "Bản nháp"}</span>}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    {o.w}×{o.h}
                  </span>
                  {o.daThay && <span className="rounded bg-primary-soft px-1.5 py-0.5 font-semibold text-primary">Đang chạy: ảnh đã thay</span>}
                </div>
                {KHUNG_TOAN_SITE[o.id] && <span className="self-start rounded bg-state-warning-soft px-1.5 py-0.5 font-semibold text-state-warning-ink">Khung chung toàn site — {KHUNG_TOAN_SITE[o.id].ten}</span>}
                {ANH_NGHI_CHUA_DUYET.has(o.id) && !o.daThay && <span className="self-start rounded bg-state-danger-soft px-1.5 py-0.5 font-semibold text-state-danger-ink">Ảnh gốc chưa duyệt nguồn — trang đang hiện ô «Ảnh đang được cập nhật», cần ảnh đã duyệt</span>}
                <p className="line-clamp-2 min-h-8 text-muted-foreground">{o.nhomTrang.length ? `Dùng ở: ${o.nhomTrang.join(", ")}` : "Chưa thấy chỗ dùng"}</p>
                {coQuyenSua && (
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant={o.nhap ? "outline" : "default"} onClick={() => setDangSua(o)}>
                      Đổi ảnh
                    </Button>
                    {o.nhap && (
                      <>
                        <Button type="button" size="sm" variant="outline" disabled={dangChay} onClick={() => xemTruoc(o)}>
                          Xem trước
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={dangChay}
                          onClick={() => confirm(phamVi[o.id] ? `${HOI_XUAT_BAN}\n\n${phamVi[o.id]}` : HOI_XUAT_BAN) && chay(() => xuatBanAnhPublicAction({ id: o.id }), "Đã xuất bản — trang công khai cập nhật trong ít phút")}
                        >
                          Xuất bản
                        </Button>
                        <Button type="button" size="sm" variant="ghost" disabled={dangChay} onClick={() => chay(() => boNhapAnhPublicAction({ id: o.id }), "Đã bỏ bản nháp")}>
                          Bỏ nháp
                        </Button>
                      </>
                    )}
                    {o.daThay && !o.nhap && (
                      <Button type="button" size="sm" variant="outline" disabled={dangChay} onClick={() => chay(() => nhapVeMacDinhAction({ id: o.id }), "Đã tạo nháp «về ảnh gốc» — bấm Xem trước hoặc Xuất bản")}>
                        Về ảnh gốc
                      </Button>
                    )}
                    {o.lichSu.length > 0 && (
                      <Button type="button" size="sm" variant="ghost" onClick={() => setXemLichSu(o)}>
                        Khôi phục ({o.lichSu.length})
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {xemLichSu && (
        <HopLichSu
          key={xemLichSu.id}
          o={xemLichSu}
          dangChay={dangChay}
          onDong={() => setXemLichSu(null)}
          onKhoiPhuc={(chiSo) => {
            const hoi = "Đưa bản này lên trang công khai ngay? Bản đang chạy sẽ được giữ trong lịch sử.";
            if (!confirm(phamVi[xemLichSu.id] ? `${hoi}

${phamVi[xemLichSu.id]}` : hoi)) return;
            setXemLichSu(null);
            chay(() => khoiPhucAnhPublicAction({ id: xemLichSu.id, chiSo }), "Đã khôi phục — trang công khai cập nhật trong ít phút");
          }}
        />
      )}

      {dangSua && (
        <HopDoiAnh
          key={dangSua.id}
          o={dangSua}
          onDong={() => setDangSua(null)}
          onXong={() => {
            setDangSua(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

export function HopDoiAnh({
  o,
  onDong,
  onXong,
  tieuDe = "Đổi ảnh",
  luuNhap = (url, w, h) => luuNhapAnhPublicAction({ id: o.id, url, w, h }),
}: {
  o: Pick<OAnhView, "id" | "w" | "h" | "daThay" | "macDinh">;
  onDong: () => void;
  onXong: () => void;
  tieuDe?: string;
  /** Mặc định = nháp ảnh theo mã; khu «Theo vị trí» truyền action của vị trí. */
  luuNhap?: (url: string, w: number, h: number) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [nguon, setNguon] = useState<ImageBitmap | null>(null);
  const [tenTep, setTenTep] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [viTri, setViTri] = useState(0.5);
  const [dangLuu, setDangLuu] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const oTepRef = useRef<HTMLInputElement | null>(null);

  const chonTep = useCallback(async (file: File | undefined) => {
    setLoi(null);
    if (!file) return;
    if (!CHAP_NHAN.includes(file.type)) return setLoi("Chỉ nhận ảnh JPG, PNG, WebP hoặc GIF.");
    if (file.size > TOI_DA_BYTE) return setLoi(`Tệp quá lớn (${(file.size / 1048576).toFixed(1)}MB). Tối đa 10MB.`);
    try {
      const bm = await docAnh(file);
      setNguon(bm);
      setTenTep(file.name);
      setViTri(0.5);
    } catch {
      setLoi("Không đọc được ảnh này. Hãy thử tệp khác.");
    }
  }, []);

  // Vẽ lại khung xem trước mỗi khi đổi ảnh / vị trí cắt.
  useEffect(() => {
    if (nguon && canvasRef.current) veKhung(canvasRef.current, nguon, o, viTri, 320);
  }, [nguon, o, viTri]);

  const cat = nguon ? tinhKhungCat(nguon.width, nguon.height, o.w, o.h, viTri) : null;
  const canhBao = cat ? canhBaoDoNet(o.w, o.h, cat) : null;
  const truotNgang = !!nguon && nguon.width / nguon.height > o.w / o.h;
  const coTheTruot = !!nguon && Math.abs(nguon.width / nguon.height - o.w / o.h) / (o.w / o.h) > 0.005;

  const luu = async () => {
    if (!nguon || !cat) return;
    setDangLuu(true);
    setLoi(null);
    try {
      const { w, h } = kichThuocXuat(o.w, o.h, cat);
      const cv = document.createElement("canvas");
      veKhung(cv, nguon, { w, h }, viTri, w);
      const blob = await canvasThanhBlob(cv);
      if (!blob) throw new Error("Không nén được ảnh");
      const duoi = blob.type === "image/webp" ? "webp" : "png";
      const form = new FormData();
      form.append("file", new File([blob], `anh-public-${o.id.slice(0, 8)}.${duoi}`, { type: blob.type }));
      // Nháp vào kho RIÊNG TƯ (không lên CDN công khai cho tới khi Xuất bản — mục 5 Owner 05/12).
      const res = await fetch("/api/pub-anh/tep-nhap", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? `Tải ảnh lên thất bại (HTTP ${res.status})`);
      const kq = await luuNhap(body.url, cv.width, cv.height);
      if (!kq.ok) throw new Error(kq.error);
      toast.success("Đã lưu bản nháp — bấm «Xem trước» để kiểm trên trang, rồi «Xuất bản»");
      onXong();
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setDangLuu(false);
    }
  };

  return (
    <Dialog open onOpenChange={(m) => !m && !dangLuu && onDong()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{tieuDe}</DialogTitle>
          <DialogDescription>
            Khung ảnh trên trang là {o.w}×{o.h}. Ảnh bạn chọn sẽ được cắt đúng khung này và nén gọn trước khi tải lên.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-semibold text-muted-foreground">Ảnh hiện tại</p>
            <div className="flex aspect-square items-center justify-center rounded-lg border border-border bg-muted/40 p-2">
              <img src={o.daThay ?? o.macDinh} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-muted-foreground">Ảnh mới (đúng khung trên trang)</p>
            <div className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-border bg-muted/40 p-2">
              {nguon ? <canvas ref={canvasRef} className="max-h-full max-w-full" aria-label="Xem trước ảnh mới" /> : <span className="px-4 text-center text-xs text-muted-foreground">Chưa chọn ảnh</span>}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <input ref={oTepRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label="Chọn ảnh từ máy" onChange={(e) => void chonTep(e.target.files?.[0])} />
          <Button type="button" variant="outline" size="sm" onClick={() => oTepRef.current?.click()}>
            {nguon ? "Chọn ảnh khác" : "Chọn ảnh từ máy"}
          </Button>
          {nguon && (
            <p className="text-xs text-muted-foreground">
              {tenTep} — {nguon.width}×{nguon.height}px
            </p>
          )}
          {nguon && coTheTruot && (
            <label className="flex items-center gap-3 text-sm">
              <span className="shrink-0">{truotNgang ? "Dịch trái ↔ phải" : "Dịch lên ↕ xuống"}</span>
              <input type="range" min={0} max={100} value={Math.round(viTri * 100)} onChange={(e) => setViTri(Number(e.target.value) / 100)} className="w-full" />
            </label>
          )}
          {canhBao === "nho-hon-anh-cu" && (
            <p className="rounded-md bg-state-warning-soft p-2 text-xs text-state-warning-ink">Ảnh này nhỏ hơn ảnh hiện tại nên sẽ mờ hơn. Nên chọn ảnh gốc từ máy ảnh/điện thoại (cạnh dài từ 1600px).</p>
          )}
          {canhBao === "hoi-nho" && <p className="rounded-md bg-state-warning-soft p-2 text-xs text-state-warning-ink">Ảnh hơi nhỏ, có thể bị mờ trên màn hình sắc nét. Nên chọn ảnh có cạnh dài từ 1600px.</p>}
          {loi && (
            <p role="alert" className="rounded-md bg-state-danger-soft p-2 text-xs text-state-danger-ink">
              {loi}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDong} disabled={dangLuu}>
            Huỷ
          </Button>
          <Button type="button" onClick={() => void luu()} disabled={!nguon || dangLuu}>
            {dangLuu ? "Đang lưu…" : "Lưu bản nháp"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HopLichSu({
  o,
  dangChay,
  onDong,
  onKhoiPhuc,
  nhanGoc = "Ảnh gốc",
}: {
  o: Pick<OAnhView, "daThay" | "macDinh" | "lichSu">;
  dangChay: boolean;
  onDong: () => void;
  onKhoiPhuc: (chiSo: number) => void;
  /** Nhãn bản `url: null` — ảnh theo mã: «Ảnh gốc»; vị trí: «Theo ảnh chung». */
  nhanGoc?: string;
}) {
  return (
    <Dialog open onOpenChange={(m) => !m && onDong()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Khôi phục ảnh</DialogTitle>
          <DialogDescription>Các bản đã từng chạy trên trang công khai (mới nhất trước). Khôi phục có hiệu lực ngay; bản đang chạy được giữ lại trong lịch sử.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-semibold text-muted-foreground">Đang chạy</p>
            <div className="flex aspect-square items-center justify-center rounded-lg border border-border bg-muted/40 p-2">
              <img src={o.daThay ?? o.macDinh} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          </div>
        </div>
        <ul className="grid max-h-[50vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3">
          {o.lichSu.map((b, i) => (
            <li key={`${b.luc}-${i}`} className="flex flex-col gap-1 rounded-lg border border-border p-2 text-xs">
              <div className="flex aspect-square items-center justify-center bg-muted/40">
                <img src={b.url ?? o.macDinh} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
              </div>
              <span className="text-muted-foreground">
                {b.url ? "Ảnh đã thay" : nhanGoc} · chạy đến {new Date(b.luc).toLocaleString("vi-VN")}
              </span>
              <Button type="button" size="sm" variant="outline" className="h-auto min-h-8 w-full whitespace-normal" disabled={dangChay} onClick={() => onKhoiPhuc(i)}>
                Khôi phục bản này
              </Button>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDong}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
