"use client";

/**
 * Form hero trang chủ (Owner 10/12 mục 2): danh sách slide (bật / tắt, lên / xuống), chữ / nút / alt / chú thích, điểm lấy nét máy tính +
 * điện thoại, khung xem nhanh 2 thiết bị (dựng tại chỗ — trang công khai chặn nhúng iframe), nháp / xem trước / xuất bản / khôi phục.
 * Luật dữ liệu ở `lib/pub-anh/hero-thuan.ts` (server action kiểm lại; ở đây chỉ báo sớm).
 */
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loiCauHinh, type CauHinhHero, type HeroVt } from "@/lib/pub-anh/hero-thuan";
import { boNhapHeroAction, khoiPhucHeroAction, luuNhapHeroAction, nhapVeGocHeroAction, taoLinkXemTruocHeroAction, xuatBanHeroAction } from "./actions";

export type OHeroView = { vt: HeroVt; url: string };
type Slide = CauHinhHero["slides"][number];
type DongSlide = Slide & { bat: boolean };

const TEN_O: Record<HeroVt, string> = {
  "trang-chu/hero/anh-chinh": "Ảnh chính",
  "trang-chu/hero/anh-2": "Ảnh 2",
  "trang-chu/hero/anh-3": "Ảnh 3",
};

const tachDiem = (s: string): [number, number] => {
  const m = /^(\d+)% (\d+)%$/.exec(s);
  return m ? [Number(m[1]), Number(m[2])] : [50, 50];
};
const ghepDiem = (x: number, y: number) => `${x}% ${y}%`;

/** Dòng slide của form: slide đang bật theo thứ tự cấu hình, rồi các ô còn lại (tắt) — luôn đủ mọi ô có ảnh. */
function dongTu(cfg: CauHinhHero, macDinh: CauHinhHero, oAnh: readonly OHeroView[]): DongSlide[] {
  const bat: DongSlide[] = cfg.slides.map((s) => ({ ...s, bat: true }));
  const tat: DongSlide[] = oAnh
    .filter((o) => !cfg.slides.some((s) => s.vt === o.vt))
    .map((o) => {
      const g = macDinh.slides.find((s) => s.vt === o.vt);
      return { vt: o.vt, alt: g?.alt ?? "", chuThich: g?.chuThich ?? "", tieuDiem: g?.tieuDiem ?? { pc: "50% 35%", mb: "50% 35%" }, bat: false };
    });
  return [...bat, ...tat];
}

/** Thứ tự trên điện thoại: slide `dau` đổi chỗ với slide 1 (đúng CSS trang công khai). */
export function thuTuDienThoai<T>(ds: readonly T[], dau: number): T[] {
  const r = [...ds];
  if (dau > 1 && dau <= r.length) [r[0], r[dau - 1]] = [r[dau - 1]!, r[0]!];
  return r;
}

export function HeroAdminClient({
  coQuyenSua,
  oAnh,
  macDinh,
  chay,
  chayLuc,
  nhap,
  nhapGoc,
  lichSu,
}: {
  coQuyenSua: boolean;
  oAnh: OHeroView[];
  macDinh: CauHinhHero;
  chay: CauHinhHero | null;
  chayLuc: string | null;
  nhap: { macDinh: true } | { cauHinh: CauHinhHero } | null;
  /** Nội dung dòng nháp đúng như đang lưu — gửi kèm khi xuất bản (người khác vừa đổi nháp ⇒ server từ chối). */
  nhapGoc: string | null;
  lichSu: { luc: string; tomTat: string }[];
}) {
  const router = useRouter();
  const [dangChay, startChay] = useTransition();
  const goc = nhap && "cauHinh" in nhap ? nhap.cauHinh : (chay ?? macDinh);
  const [chung, setChung] = useState(() => ({
    nhan: goc.nhan,
    tieuDe: goc.tieuDe.join("\n"),
    moTa: goc.moTa,
    chinhNhan: goc.hanhDongChinh.nhan,
    chinhHref: goc.hanhDongChinh.href,
    phuNhan: goc.hanhDongPhu.nhan,
    phuHref: goc.hanhDongPhu.href,
    dauDienThoai: goc.dauDienThoai,
  }));
  const [dong, setDong] = useState<DongSlide[]>(() => dongTu(goc, macDinh, oAnh));
  const [chon, setChon] = useState(0);
  const [hoiXuatBan, setHoiXuatBan] = useState(false);
  const [suaChuaLuu, setSuaChuaLuu] = useState(false);

  const urlCua = useMemo(() => new Map(oAnh.map((o) => [o.vt, o.url])), [oAnh]);
  const batList = dong.filter((d) => d.bat);
  const cauHinh: CauHinhHero = {
    nhan: chung.nhan,
    tieuDe: chung.tieuDe.split("\n").map((s) => s.trim()).filter(Boolean),
    moTa: chung.moTa,
    hanhDongChinh: { nhan: chung.chinhNhan, href: chung.chinhHref.trim() },
    hanhDongPhu: { nhan: chung.phuNhan, href: chung.phuHref.trim() },
    slides: batList.map(({ bat: _b, ...s }) => s),
    dauDienThoai: Math.min(chung.dauDienThoai, Math.max(1, batList.length)),
  };
  const loi = loiCauHinh(cauHinh);
  const khoa = !coQuyenSua || dangChay;

  const doiChung = (patch: Partial<typeof chung>) => {
    setChung((c) => ({ ...c, ...patch }));
    setSuaChuaLuu(true);
  };
  const doiDong = (i: number, patch: Partial<DongSlide>) => {
    setDong((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
    setSuaChuaLuu(true);
  };
  const doiCho = (i: number, j: number) => {
    if (j < 0 || j >= dong.length) return;
    setDong((ds) => {
      const r = [...ds];
      [r[i], r[j]] = [r[j]!, r[i]!];
      return r;
    });
    setChon(j);
    setSuaChuaLuu(true);
  };

  const chay1 = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, thongBao: string, sau?: () => void) =>
    startChay(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(thongBao);
        setSuaChuaLuu(false);
        sau?.();
        router.refresh();
      } else toast.error(r.error);
    });

  const moXemTruoc = () =>
    startChay(async () => {
      const r = await taoLinkXemTruocHeroAction();
      if (r.ok) window.open(r.url, "_blank", "noopener");
      else toast.error(r.error);
    });

  const slideXem = dong[chon] ?? dong[0];
  const urlXem = slideXem ? (urlCua.get(slideXem.vt) ?? "") : "";

  return (
    <div className="space-y-6">
      <section aria-labelledby="hero-trang-thai" className="rounded-xl border border-border bg-card p-4 text-sm">
        <h2 id="hero-trang-thai" className="mb-2 font-semibold text-foreground">
          Trạng thái
        </h2>
        <ul className="space-y-1 text-muted-foreground">
          <li>
            Đang chạy trên trang: <b className="text-foreground">{chay ? `cấu hình đã xuất bản${chayLuc ? ` (${new Date(chayLuc).toLocaleString("vi-VN")})` : ""}` : "cấu hình gốc"}</b>
          </li>
          <li>
            Bản nháp: <b className="text-foreground">{!nhap ? "chưa có" : "macDinh" in nhap ? "về cấu hình gốc" : "có — chưa xuất bản"}</b>
            {suaChuaLuu && <span className="ml-2 text-state-warning-ink">· có thay đổi chưa lưu nháp</span>}
          </li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" disabled={khoa || !!loi} onClick={() => chay1(() => luuNhapHeroAction(cauHinh), "Đã lưu nháp")}>
            Lưu nháp
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={khoa || !nhap || suaChuaLuu}
            onClick={moXemTruoc}
            title={!nhap || suaChuaLuu ? "Lưu nháp trước — xem trước mở bản nháp ĐÃ LƯU" : undefined}
          >
            Xem trước trên trang thật
          </Button>
          <Button size="sm" variant="secondary" disabled={khoa || !nhap || suaChuaLuu} onClick={() => setHoiXuatBan(true)} title={suaChuaLuu ? "Lưu nháp trước khi xuất bản" : undefined}>
            Xuất bản
          </Button>
          <Button size="sm" variant="ghost" disabled={khoa || !nhap} onClick={() => chay1(boNhapHeroAction, "Đã bỏ nháp")}>
            Bỏ nháp
          </Button>
          <Button size="sm" variant="ghost" disabled={khoa} onClick={() => chay1(nhapVeGocHeroAction, "Đã tạo nháp «về cấu hình gốc»")}>
            Về cấu hình gốc
          </Button>
        </div>
        {loi && (
          <p role="alert" className="mt-2 text-destructive">
            Chưa lưu được: {loi}
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <fieldset disabled={khoa} className="space-y-4">
          <legend className="mb-2 text-lg font-semibold text-foreground">Nội dung</legend>
          <O nhan="Dòng nhỏ phía trên tiêu đề" gioiHan={120} value={chung.nhan} onChange={(v) => doiChung({ nhan: v })} />
          <label className="block text-sm">
            <span className="font-medium text-foreground">Tiêu đề (mỗi dòng ≤ 40 ký tự, tối đa 4 dòng)</span>
            <textarea className="mt-1 w-full rounded-md border border-input bg-background p-2" rows={3} value={chung.tieuDe} onChange={(e) => doiChung({ tieuDe: e.target.value })} />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-foreground">Mô tả (≤ 300 ký tự)</span>
            <textarea className="mt-1 w-full rounded-md border border-input bg-background p-2" rows={3} maxLength={300} value={chung.moTa} onChange={(e) => doiChung({ moTa: e.target.value })} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <O nhan="Nút chính — chữ" gioiHan={40} value={chung.chinhNhan} onChange={(v) => doiChung({ chinhNhan: v })} />
            <O nhan="Nút chính — đường dẫn" gioiHan={500} value={chung.chinhHref} onChange={(v) => doiChung({ chinhHref: v })} />
            <O nhan="Nút phụ — chữ" gioiHan={40} value={chung.phuNhan} onChange={(v) => doiChung({ phuNhan: v })} />
            <O nhan="Nút phụ — đường dẫn" gioiHan={500} value={chung.phuHref} onChange={(v) => doiChung({ phuHref: v })} />
          </div>
          <p className="text-xs text-muted-foreground">Đường dẫn: trang nội bộ bắt đầu bằng «/» (ví dụ /lien-he?free-trial=true), hoặc tel:, mailto:. Không trỏ ra website ngoài.</p>

          <h3 className="pt-2 text-base font-semibold text-foreground">Slide (thứ tự = thứ tự trên máy tính; slide đầu tải trước)</h3>
          <ol className="space-y-3">
            {dong.map((d, i) => {
              const [px, py] = tachDiem(d.tieuDiem.pc);
              const [mx, my] = tachDiem(d.tieuDiem.mb);
              return (
                <li key={d.vt} className={`rounded-lg border p-3 ${i === chon ? "border-primary" : "border-border"} ${d.bat ? "" : "opacity-60"}`}>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <button type="button" className="flex items-center gap-2 text-left" onClick={() => setChon(i)} aria-pressed={i === chon}>
                      <img src={urlCua.get(d.vt) ?? ""} alt="" className="h-12 w-20 rounded object-cover" style={{ objectPosition: d.tieuDiem.pc }} />
                      <span className="text-sm font-medium text-foreground">{TEN_O[d.vt]}</span>
                    </button>
                    <label className="ml-auto flex items-center gap-1 text-sm">
                      <input type="checkbox" checked={d.bat} onChange={(e) => doiDong(i, { bat: e.target.checked })} /> Hiện
                    </label>
                    <Button type="button" size="icon-sm" variant="outline" aria-label={`Đưa ${TEN_O[d.vt]} lên`} disabled={i === 0} onClick={() => doiCho(i, i - 1)}>
                      ↑
                    </Button>
                    <Button type="button" size="icon-sm" variant="outline" aria-label={`Đưa ${TEN_O[d.vt]} xuống`} disabled={i === dong.length - 1} onClick={() => doiCho(i, i + 1)}>
                      ↓
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <O nhan="Mô tả ảnh (alt) cho trình đọc màn hình" gioiHan={160} value={d.alt} onChange={(v) => doiDong(i, { alt: v })} />
                    <O nhan="Chú thích góc ảnh" gioiHan={80} value={d.chuThich} onChange={(v) => doiDong(i, { chuThich: v })} />
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <DiemLayNet nhan="Lấy nét máy tính" x={px} y={py} onChange={(x, y) => doiDong(i, { tieuDiem: { ...d.tieuDiem, pc: ghepDiem(x, y) } })} />
                    <DiemLayNet nhan="Lấy nét điện thoại" x={mx} y={my} onChange={(x, y) => doiDong(i, { tieuDiem: { ...d.tieuDiem, mb: ghepDiem(x, y) } })} />
                  </div>
                </li>
              );
            })}
          </ol>
          <label className="block text-sm">
            <span className="font-medium text-foreground">Slide đứng đầu trên điện thoại</span>
            <select className="mt-1 block rounded-md border border-input bg-background p-2" value={cauHinh.dauDienThoai} onChange={(e) => doiChung({ dauDienThoai: Number(e.target.value) })}>
              {batList.map((d, i) => (
                <option key={d.vt} value={i + 1}>
                  {i + 1}. {TEN_O[d.vt]}
                  {i === 0 ? " (giống máy tính)" : ""}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-muted-foreground">
            Đổi TỆP ảnh của một slide: trang <a className="text-primary underline" href="/site-content/anh-public">Ảnh giao diện public</a> → mục «Theo vị trí», ô «trang-chu/hero/…».
          </p>
        </fieldset>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Xem nhanh — {slideXem ? TEN_O[slideXem.vt] : "chưa chọn slide"}</h2>
          <p className="text-xs text-muted-foreground">Mô phỏng khung trên trang thật để chỉnh điểm lấy nét. Kiểm tra cuối cùng bằng «Xem trước trên trang thật».</p>
          <figure>
            <figcaption className="mb-1 text-xs font-medium text-muted-foreground">Máy tính (1440 × 780)</figcaption>
            <div className="relative aspect-[1440/780] w-full overflow-hidden rounded-lg bg-muted">
              {urlXem && <img src={urlXem} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: slideXem?.tieuDiem.pc }} />}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 text-white">
                <p className="text-[10px] opacity-80">{cauHinh.nhan}</p>
                <p className="text-sm font-bold leading-tight">{cauHinh.tieuDe.join(" ")}</p>
                <p className="mt-1 inline-block rounded bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">{cauHinh.hanhDongChinh.nhan}</p>
              </div>
            </div>
          </figure>
          <figure>
            <figcaption className="mb-1 text-xs font-medium text-muted-foreground">Điện thoại (390 px, ảnh chiếm nửa trên)</figcaption>
            <div className="relative mx-auto aspect-[390/836] w-48 overflow-hidden rounded-xl border border-border bg-black">
              {urlXem && <img src={urlXem} alt="" className="absolute inset-x-0 top-0 h-[54%] w-full object-cover" style={{ objectPosition: slideXem?.tieuDiem.mb }} />}
              <div className="absolute inset-x-0 bottom-0 p-2 text-white">
                <p className="text-[9px] font-bold leading-tight">{cauHinh.tieuDe.join(" ")}</p>
              </div>
            </div>
          </figure>
          <div className="text-xs text-muted-foreground">
            <p>Thứ tự máy tính: {batList.map((d) => TEN_O[d.vt]).join(" → ") || "—"}</p>
            <p>Thứ tự điện thoại: {thuTuDienThoai(batList, cauHinh.dauDienThoai).map((d) => TEN_O[d.vt]).join(" → ") || "—"}</p>
          </div>

          <section aria-labelledby="hero-lich-su" className="rounded-xl border border-border p-3">
            <h2 id="hero-lich-su" className="mb-2 font-semibold text-foreground">
              Lịch sử xuất bản
            </h2>
            {lichSu.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có bản nào trước bản đang chạy.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {lichSu.map((b, i) => (
                  <li key={`${b.luc}-${i}`} className="flex items-center justify-between gap-2">
                    <span>
                      <span className="text-muted-foreground">{new Date(b.luc).toLocaleString("vi-VN")}</span> — {b.tomTat}
                    </span>
                    <Button size="sm" variant="outline" disabled={khoa} onClick={() => chay1(() => khoiPhucHeroAction({ chiSo: i }), "Đã khôi phục — trang chủ cập nhật trong vòng ít phút")}>
                      Khôi phục
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <Dialog open={hoiXuatBan} onOpenChange={setHoiXuatBan}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xuất bản hero trang chủ?</DialogTitle>
            <DialogDescription>
              Bản nháp sẽ thay hero đang chạy trên satarobo.vn (cập nhật trong vòng ít phút). Bản đang chạy được giữ trong Lịch sử để khôi phục.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHoiXuatBan(false)}>
              Huỷ
            </Button>
            <Button
              disabled={khoa || !nhapGoc}
              onClick={() => chay1(() => xuatBanHeroAction({ nhapDaXem: nhapGoc ?? "" }), "Đã xuất bản — trang chủ cập nhật trong vòng ít phút", () => setHoiXuatBan(false))}
            >
              Xuất bản
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function O({ nhan, gioiHan, value, onChange }: { nhan: string; gioiHan: number; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-foreground">{nhan}</span>
      <input className="mt-1 w-full rounded-md border border-input bg-background p-2" maxLength={gioiHan} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function DiemLayNet({ nhan, x, y, onChange }: { nhan: string; x: number; y: number; onChange: (x: number, y: number) => void }) {
  return (
    <fieldset className="rounded-md border border-border p-2 text-xs">
      <legend className="px-1 font-medium text-foreground">{nhan}</legend>
      <label className="flex items-center gap-2">
        Ngang {x}%
        <input type="range" min={0} max={100} value={x} onChange={(e) => onChange(Number(e.target.value), y)} className="flex-1" />
      </label>
      <label className="flex items-center gap-2">
        Dọc {y}%
        <input type="range" min={0} max={100} value={y} onChange={(e) => onChange(x, Number(e.target.value))} className="flex-1" />
      </label>
    </fieldset>
  );
}
