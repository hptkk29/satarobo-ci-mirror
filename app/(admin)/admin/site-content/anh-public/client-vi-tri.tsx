"use client";

/**
 * D2 — khu «Theo vị trí» của màn Ảnh giao diện public (Owner 04/12/2026 mục IV): nhóm Trang → Khu → Ô; mỗi ô thay ảnh RIÊNG, xem trước,
 * xuất bản, khôi phục độc lập với các vị trí khác dùng cùng mã ảnh. Dữ liệu do `page.tsx` (server) đọc sẵn — không fetch trong effect.
 */
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tiLeKhop } from "@/lib/pub-anh/ghi-de-thuan";
import { ANH_NGHI_CHUA_DUYET, cauXacNhanPhamVi, phamViXuatBanTheoViTri, type ViTriAnh } from "@/lib/pub-anh/vi-tri-thuan";
import { HopDoiAnh, HopLichSu } from "./client";
import {
  boNhapAnhViTriAction,
  dungLaiAnhViTriAction,
  khoiPhucAnhViTriAction,
  luuNhapAnhViTriAction,
  nhapTheoAnhChungViTriAction,
  taoLinkXemTruocViTriAction,
  xuatBanAnhViTriAction,
} from "./actions-vi-tri";

export interface ViTriView extends ViTriAnh {
  /** Khung (= kích thước ảnh mặc định của mã). */
  w: number;
  h: number;
  /** Ảnh DÙNG CHUNG đang chạy của mã (ảnh thay theo mã, hoặc ảnh gốc) — vị trí hiện ảnh này khi không có ảnh riêng. */
  anhChung: string;
  /** Số vị trí trong sổ dùng cùng mã. */
  soCungMa: number;
  /** Ảnh RIÊNG đang chạy; `null` = đang theo ảnh chung. */
  rieng: string | null;
  nhap: { url: string } | { macDinh: true } | null;
  lichSu: { url: string | null; luc: string }[];
}

export type AnhTrongKho = { url: string; w: number; h: number };

type KetQua = { ok: true } | { ok: false; error: string };

/** Trang chỉ người CHƯA đăng nhập mở được (proxy chuyển người đã đăng nhập đi) — xem trước bằng cửa sổ ẩn danh. */
const TRANG_CAN_AN_DANH: ReadonlySet<string> = new Set(["/login"]);

export function AnhViTriClient({ viTri, khoAnh, coQuyenSua }: { viTri: ViTriView[]; khoAnh: AnhTrongKho[]; coQuyenSua: boolean }) {
  const router = useRouter();
  const [dangChay, startChay] = useTransition();
  const [dangSua, setDangSua] = useState<ViTriView | null>(null);
  const [dungLai, setDungLai] = useState<ViTriView | null>(null);
  const [xemLichSu, setXemLichSu] = useState<ViTriView | null>(null);
  const [chiRieng, setChiRieng] = useState(false);

  const nhom = useMemo(() => {
    const theoTrang = new Map<string, Map<string, ViTriView[]>>();
    for (const v of viTri) {
      if (chiRieng && !v.rieng && !v.nhap) continue;
      const t = theoTrang.get(v.nhanTrang) ?? new Map<string, ViTriView[]>();
      t.set(v.nhanKhu, [...(t.get(v.nhanKhu) ?? []), v]);
      theoTrang.set(v.nhanTrang, t);
    }
    return [...theoTrang.entries()];
  }, [viTri, chiRieng]);
  const soRieng = viTri.filter((v) => v.rieng || v.nhap).length;

  const chay = (viec: () => Promise<KetQua>, thongBao: string) =>
    startChay(async () => {
      const r = await viec();
      if (r.ok) {
        toast.success(thongBao);
        router.refresh();
      } else toast.error(r.error);
    });

  const xemTruoc = (v: ViTriView) => {
    // Trang đăng nhập đẩy người ĐÃ đăng nhập về trang của họ (luật route, không đổi) ⇒ mở tab ở đây sẽ ra /dashboard.
    // Chép link có vé: dán vào cửa sổ ẩn danh (chưa đăng nhập) để xem; vé hết hạn sau 30 phút.
    if (TRANG_CAN_AN_DANH.has(v.trang)) {
      startChay(async () => {
        const r = await taoLinkXemTruocViTriAction({ vt: v.vt });
        if (!r.ok) return void toast.error(r.error);
        const link = new URL(r.url, window.location.href).href;
        try {
          await navigator.clipboard.writeText(link);
          toast.info("Đã chép link xem trước. Trang đăng nhập không xem được khi bạn đang đăng nhập — dán link vào cửa sổ ẨN DANH (hết hạn sau 30 phút).", { duration: 12000 });
        } catch {
          toast.error("Không chép được link. Trang đăng nhập chỉ xem trước được ở cửa sổ ẩn danh — thử lại trên trình duyệt cho phép chép.");
        }
      });
      return;
    }
    const tab = window.open("about:blank", "_blank");
    startChay(async () => {
      const r = await taoLinkXemTruocViTriAction({ vt: v.vt });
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
    <section aria-labelledby="anh-theo-vi-tri" className="mt-10 space-y-4" data-khu="theo-vi-tri">
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <h2 id="anh-theo-vi-tri" className="text-xl font-bold text-foreground">
            Theo vị trí
          </h2>
          <p className="text-sm text-muted-foreground">
            Thay ảnh cho ĐÚNG một chỗ trên trang. Các chỗ khác đang dùng cùng ảnh không đổi. «Theo ảnh chung» = chỗ này dùng ảnh của mục «Ảnh dùng chung» ở trên.
          </p>
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={chiRieng} onChange={(e) => setChiRieng(e.target.checked)} />
          Chỉ vị trí có ảnh riêng ({soRieng})
        </label>
      </div>

      {nhom.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Chưa có vị trí nào có ảnh riêng.</p>
      ) : (
        nhom.map(([trang, khu]) => (
          <div key={trang} className="space-y-3">
            <h3 className="text-lg font-semibold text-foreground">{trang}</h3>
            {[...khu.entries()].map(([tenKhu, ds]) => (
              <div key={tenKhu} className="space-y-2">
                <h4 className="text-sm font-semibold text-muted-foreground">{tenKhu}</h4>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {ds.map((v) => (
                    <TheViTri
                      key={v.vt}
                      v={v}
                      coQuyenSua={coQuyenSua}
                      dangChay={dangChay}
                      onDoi={() => setDangSua(v)}
                      onDungLai={() => setDungLai(v)}
                      onLichSu={() => setXemLichSu(v)}
                      onXemTruoc={() => xemTruoc(v)}
                      onTheoChung={() => chay(() => nhapTheoAnhChungViTriAction({ vt: v.vt }), "Đã tạo nháp «theo ảnh chung» — bấm Xem trước hoặc Xuất bản")}
                      onBoNhap={() => chay(() => boNhapAnhViTriAction({ vt: v.vt }), "Đã bỏ bản nháp")}
                      onXuatBan={() =>
                        confirm(cauXacNhanPhamVi(phamViXuatBanTheoViTri(v.vt, viTri))) &&
                        chay(() => xuatBanAnhViTriAction({ vt: v.vt }), "Đã xuất bản — trang công khai cập nhật trong ít phút")
                      }
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ))
      )}

      {dangSua && (
        <HopDoiAnh
          key={dangSua.vt}
          o={{ id: dangSua.ma, w: dangSua.w, h: dangSua.h, daThay: dangSua.rieng, macDinh: dangSua.anhChung }}
          tieuDe={`Đổi ảnh riêng — ${dangSua.nhanO}`}
          luuNhap={(url, w, h) => luuNhapAnhViTriAction({ vt: dangSua.vt, url, w, h })}
          onDong={() => setDangSua(null)}
          onXong={() => {
            setDangSua(null);
            router.refresh();
          }}
        />
      )}

      {dungLai && (
        <HopDungLai
          key={dungLai.vt}
          v={dungLai}
          khoAnh={khoAnh}
          dangChay={dangChay}
          onDong={() => setDungLai(null)}
          onChon={(url) => {
            setDungLai(null);
            chay(() => dungLaiAnhViTriAction({ vt: dungLai.vt, url }), "Đã lưu bản nháp — bấm «Xem trước» để kiểm trên trang, rồi «Xuất bản»");
          }}
        />
      )}

      {xemLichSu && (
        <HopLichSu
          key={xemLichSu.vt}
          o={{ daThay: xemLichSu.rieng, macDinh: xemLichSu.anhChung, lichSu: xemLichSu.lichSu }}
          nhanGoc="Theo ảnh chung"
          dangChay={dangChay}
          onDong={() => setXemLichSu(null)}
          onKhoiPhuc={(chiSo) => {
            if (!confirm("Đưa bản này lên vị trí này ngay? Bản đang chạy sẽ được giữ trong lịch sử. Các vị trí khác không đổi.")) return;
            setXemLichSu(null);
            chay(() => khoiPhucAnhViTriAction({ vt: xemLichSu.vt, chiSo }), "Đã khôi phục — trang công khai cập nhật trong ít phút");
          }}
        />
      )}
    </section>
  );
}

function TheViTri(p: {
  v: ViTriView;
  coQuyenSua: boolean;
  dangChay: boolean;
  onDoi: () => void;
  onDungLai: () => void;
  onLichSu: () => void;
  onXemTruoc: () => void;
  onTheoChung: () => void;
  onBoNhap: () => void;
  onXuatBan: () => void;
}) {
  const { v } = p;
  const anhNhap = v.nhap ? ("url" in v.nhap ? v.nhap.url : v.anhChung) : null;
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-border bg-card" data-vt={v.vt}>
      <div className="relative flex aspect-square items-center justify-center bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] p-2">
        <img src={anhNhap ?? v.rieng ?? v.anhChung} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
        {v.nhap && (
          <span className="absolute left-2 top-2 rounded bg-state-warning-soft px-1.5 py-0.5 text-xs font-semibold text-state-warning-ink">
            {"macDinh" in v.nhap ? "Nháp: theo ảnh chung" : "Bản nháp"}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 text-xs">
        <p className="font-semibold text-foreground">{v.nhanO}</p>
        {v.rieng ? (
          <span className="self-start rounded bg-primary-soft px-1.5 py-0.5 font-semibold text-primary">Ảnh riêng</span>
        ) : (
          <span className="self-start rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
            Dùng chung mã {v.ma.slice(0, 8)} · {v.soCungMa} vị trí
          </span>
        )}
        {/* Ảnh chung đang là ẢNH GỐC chưa duyệt nguồn (URL gốc chứa đủ mã; ảnh đã thay là anh-public-…). */}
        {!v.rieng && ANH_NGHI_CHUA_DUYET.has(v.ma) && v.anhChung.includes(v.ma) && (
          <span className="self-start rounded bg-state-danger-soft px-1.5 py-0.5 font-semibold text-state-danger-ink">Ảnh gốc chưa duyệt nguồn — trang đang hiện ô «Ảnh đang được cập nhật», cần ảnh đã duyệt</span>
        )}
        <p className="text-muted-foreground">
          {v.w}×{v.h} · {v.trang}
        </p>
        {p.coQuyenSua && (
          <div className="mt-1 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={v.nhap ? "outline" : "default"} onClick={p.onDoi}>
              Đổi ảnh riêng
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={p.onDungLai}>
              Dùng lại ảnh có sẵn
            </Button>
            {v.nhap && (
              <>
                <Button type="button" size="sm" variant="outline" disabled={p.dangChay} onClick={p.onXemTruoc}>
                  Xem trước
                </Button>
                <Button type="button" size="sm" disabled={p.dangChay} onClick={p.onXuatBan}>
                  Xuất bản
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={p.dangChay} onClick={p.onBoNhap}>
                  Bỏ nháp
                </Button>
              </>
            )}
            {v.rieng && !v.nhap && (
              <Button type="button" size="sm" variant="outline" disabled={p.dangChay} onClick={p.onTheoChung}>
                Theo ảnh chung
              </Button>
            )}
            {v.lichSu.length > 0 && (
              <Button type="button" size="sm" variant="ghost" onClick={p.onLichSu}>
                Khôi phục ({v.lichSu.length})
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/** Chọn một ảnh ĐÃ có trong kho (đang chạy / lịch sử của mã hoặc vị trí khác) — chỉ ảnh đúng tỉ lệ khung. Không chép tệp. */
function HopDungLai({ v, khoAnh, dangChay, onDong, onChon }: { v: ViTriView; khoAnh: AnhTrongKho[]; dangChay: boolean; onDong: () => void; onChon: (url: string) => void }) {
  const hop = khoAnh.filter((a) => tiLeKhop(v.w, v.h, a.w, a.h) && a.url !== v.rieng);
  return (
    <Dialog open onOpenChange={(m) => !m && onDong()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Dùng lại ảnh có sẵn — {v.nhanO}</DialogTitle>
          <DialogDescription>
            Ảnh đã từng tải lên cho trang công khai, đúng tỉ lệ khung {v.w}×{v.h}. Chọn một ảnh để lưu thành bản nháp riêng của vị trí này (không tạo bản sao tệp).
          </DialogDescription>
        </DialogHeader>
        {hop.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Chưa có ảnh nào đúng tỉ lệ khung này. Hãy dùng «Đổi ảnh riêng».</p>
        ) : (
          <ul className="grid max-h-[50vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3">
            {hop.map((a) => (
              <li key={a.url} className="flex flex-col gap-1 rounded-lg border border-border p-2 text-xs">
                <div className="flex aspect-square items-center justify-center bg-muted/40">
                  <img src={a.url} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                </div>
                <Button type="button" size="sm" variant="outline" className="h-auto min-h-8 w-full whitespace-normal" disabled={dangChay} onClick={() => onChon(a.url)}>
                  Dùng ảnh này
                </Button>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDong}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
