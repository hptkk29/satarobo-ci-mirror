"use client";

/**
 * Form nội dung trang /nhuong-quyen (Owner 10/12/2026 mục C — thay ô JSON thô). Ô nhập dựng từ `TRUONG_MUC_NQ` (khớp schema công khai);
 * máy chủ kiểm lại từng mục. Nháp → (SUPER_ADMIN) Duyệt & xuất bản → lịch sử ≤ 10 (đưa bản cũ vào nháp, vẫn phải duyệt).
 */
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  MUC_CO_SO_LIEU,
  MUC_NQ,
  NHAN_MUC_NQ,
  TRUONG_MUC_NQ,
  dongBoTheo,
  lamSach,
  phanTichBanNq,
  taoRong,
  type BanTrangNq,
  type MucNq,
  type TruongNq,
} from "@/lib/doi-tac-nhuong-quyen/noi-dung-thuan";
import { boNhapNqAction, duyetXuatBanNqAction, luuNhapNqAction, nhapTuLichSuNqAction } from "./actions";

type Props = {
  chay: BanTrangNq;
  nhap: BanTrangNq | null;
  nhapGoc: string | null;
  nhapLuc: string | null;
  mucKhac: MucNq[];
  lichSu: { luc: string; boi: string; mucKhac: MucNq[] }[];
  coQuyenSua: boolean;
  coQuyenDuyet: boolean;
};

type Obj = Record<string, unknown>;
const laObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const mang = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const chuoi = (x: unknown): string => (typeof x === "string" ? x : "");
const gio = (iso: string) => new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

/** Bản trang → bản form (mục vắng ⇒ khung rỗng, cờ hiện = false). */
function banForm(b: BanTrangNq): { gt: Record<MucNq, Obj>; hien: Record<MucNq, boolean> } {
  const gt = {} as Record<MucNq, Obj>;
  const hien = {} as Record<MucNq, boolean>;
  for (const m of MUC_NQ) {
    hien[m] = b[m] !== null;
    gt[m] = b[m] ?? taoRong(TRUONG_MUC_NQ[m]);
  }
  return { gt, hien };
}

export function NoiDungNqClient(p: Props) {
  const router = useRouter();
  const dau = useMemo(() => banForm(p.nhap ?? p.chay), [p.nhap, p.chay]);
  const [gt, datGt] = useState(dau.gt);
  const [hien, datHien] = useState(dau.hien);
  const [muc, datMuc] = useState<MucNq>("hero");
  const [doi, datDoi] = useState(false);
  const [hoiDuyet, datHoiDuyet] = useState(false);
  const [dan, datDan] = useState("");
  const [dang, chay] = useTransition();
  const khoa = !p.coQuyenSua;

  const sua = (m: MucNq, v: Obj) => {
    datGt((g) => ({ ...g, [m]: dongBoTheo(TRUONG_MUC_NQ[m], v) }));
    datDoi(true);
  };

  const goi = (viec: () => Promise<{ ok: true } | { ok: false; error: string }>, xong: string) =>
    chay(async () => {
      const r = await viec();
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(xong);
      datDoi(false);
      router.refresh();
    });

  const luuNhap = () =>
    goi(() => {
      const ban = Object.fromEntries(MUC_NQ.map((m) => [m, hien[m] ? lamSach(TRUONG_MUC_NQ[m], gt[m]) : null])) as BanTrangNq;
      return luuNhapNqAction({ ban });
    }, "Đã lưu nháp — chưa lên website, chờ duyệt");

  const napBanSoan = () =>
    goi(async () => {
      const ban = phanTichBanNq(dan.trim());
      if (!ban || MUC_NQ.every((m) => ban[m] === null)) return { ok: false, error: "Nội dung dán vào không đúng định dạng bản soạn sẵn" };
      return luuNhapNqAction({ ban });
    }, "Đã nạp vào nháp — xem lại rồi duyệt để lên website");

  return (
    <div className="mt-4 space-y-4">
      <TrangThai {...p} doi={doi} />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Các mục của trang">
        {MUC_NQ.map((m) => (
          <Button key={m} type="button" role="tab" aria-selected={muc === m} variant={muc === m ? "default" : "outline"} size="sm" onClick={() => datMuc(m)}>
            {NHAN_MUC_NQ[m]}
            {!hien[m] ? " (ẩn)" : ""}
          </Button>
        ))}
      </div>

      <section className="rounded-xl border border-border bg-card p-4" aria-label={NHAN_MUC_NQ[muc]}>
        <label className="mb-3 flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={hien[muc]}
            disabled={khoa}
            onChange={(e) => {
              datHien((h) => ({ ...h, [muc]: e.target.checked }));
              datDoi(true);
            }}
          />
          Hiện mục «{NHAN_MUC_NQ[muc]}» trên trang
        </label>
        {MUC_CO_SO_LIEU.includes(muc) ? (
          <p className="mb-3 rounded-md border border-state-warning bg-state-warning-soft p-2 text-xs text-foreground">Mục có số liệu thương mại — ghi nguồn / ghi chú rõ ràng; người duyệt sẽ soi kỹ.</p>
        ) : null}
        {hien[muc] ? <NhomO truong={TRUONG_MUC_NQ[muc]} v={gt[muc]} goc={gt[muc]} khoa={khoa} doi={(v) => sua(muc, v)} tienTo={`nq-${muc}`} /> : <p className="text-sm text-muted-foreground">Mục đang ẩn.</p>}
      </section>

      {p.coQuyenSua ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={luuNhap} disabled={dang}>
            Lưu nháp
          </Button>
          {p.nhap ? (
            <Button type="button" variant="outline" onClick={() => goi(() => boNhapNqAction(), "Đã bỏ nháp")} disabled={dang}>
              Bỏ nháp
            </Button>
          ) : null}
        </div>
      ) : null}

      {p.coQuyenSua ? (
        <details className="rounded-xl border border-border bg-card p-4 text-sm">
          <summary className="cursor-pointer font-semibold">Nạp bản soạn sẵn</summary>
          <p className="mt-2 text-muted-foreground">Dán nội dung tệp bản soạn sẵn vào đây. Bản này thay toàn bộ nháp hiện có, chưa lên website.</p>
          <Textarea aria-label="Nội dung bản soạn sẵn" className="mt-2 font-mono text-xs" rows={6} value={dan} onChange={(e) => datDan(e.target.value)} />
          <Button type="button" variant="outline" className="mt-2" onClick={napBanSoan} disabled={dang || !dan.trim()}>
            Nạp vào nháp
          </Button>
        </details>
      ) : null}

      {p.coQuyenDuyet && p.nhap && p.nhapGoc ? (
        <section className="rounded-xl border border-primary bg-primary-soft p-4 text-sm">
          <h2 className="font-semibold">Duyệt bản nháp</h2>
          <p className="mt-1">
            Mục thay đổi so với website:{" "}
            {p.mucKhac.length ? p.mucKhac.map((m) => `${NHAN_MUC_NQ[m]}${MUC_CO_SO_LIEU.includes(m) ? " (có số liệu)" : ""}`).join(", ") : "không có"}
          </p>
          <Button type="button" className="mt-3" onClick={() => datHoiDuyet(true)} disabled={dang || doi} title={doi ? "Đang có thay đổi chưa lưu — lưu nháp hoặc tải lại trước" : undefined}>
            Duyệt & xuất bản
          </Button>
        </section>
      ) : null}

      {p.lichSu.length ? (
        <section className="rounded-xl border border-border bg-card p-4 text-sm">
          <h2 className="font-semibold">Lịch sử bản đã chạy (mới nhất trước)</h2>
          <ul className="mt-2 space-y-2">
            {p.lichSu.map((l, i) => (
              <li key={`${l.luc}-${i}`} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Thay ra lúc {gio(l.luc)} (duyệt bởi {l.boi}) — khác hiện tại: {l.mucKhac.length ? l.mucKhac.map((m) => NHAN_MUC_NQ[m]).join(", ") : "không"}
                </span>
                {p.coQuyenSua ? (
                  <Button type="button" variant="outline" size="sm" disabled={dang} onClick={() => goi(() => nhapTuLichSuNqAction({ chiSo: i }), "Đã đưa bản cũ vào nháp — cần duyệt để lên trang")}>
                    Đưa vào nháp
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Dialog open={hoiDuyet} onOpenChange={datHoiDuyet}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duyệt & xuất bản trang nhượng quyền?</DialogTitle>
            <DialogDescription>
              Nội dung và số liệu trong bản nháp sẽ hiện ngay trên website. Bản đang chạy được giữ trong lịch sử. Mục thay đổi:{" "}
              {p.mucKhac.length ? p.mucKhac.map((m) => NHAN_MUC_NQ[m]).join(", ") : "không có"}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => datHoiDuyet(false)}>
              Huỷ
            </Button>
            <Button
              type="button"
              disabled={dang}
              onClick={() => {
                datHoiDuyet(false);
                goi(() => duyetXuatBanNqAction({ nhapDaXem: p.nhapGoc ?? "" }), "Đã duyệt — trang nhượng quyền đã cập nhật");
              }}
            >
              Duyệt & xuất bản
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TrangThai(p: Props & { doi: boolean }) {
  return (
    <p className="rounded-md border border-border bg-muted p-3 text-sm" role="status">
      {p.nhap ? `Đang có bản nháp CHỜ DUYỆT (lưu ${p.nhapLuc ? gio(p.nhapLuc) : ""}) — form đang hiện bản nháp.` : "Chưa có nháp — form đang hiện bản đang chạy trên website."}
      {p.doi ? " Có thay đổi chưa lưu." : ""}
      {!p.coQuyenSua ? " Bạn chỉ có quyền xem." : ""}
    </p>
  );
}

/** Nhóm ô theo mô tả. `goc` = giá trị gốc của MỤC (cho ô phụ thuộc số gói / số cột). */
function NhomO({ truong, v, goc, khoa, doi, tienTo }: { truong: readonly TruongNq[]; v: Obj; goc: Obj; khoa: boolean; doi: (v: Obj) => void; tienTo: string }) {
  return (
    <div className="space-y-3">
      {truong.map((t) => (
        <OTruong key={t.khoa} t={t} x={v[t.khoa]} goc={goc} khoa={khoa} id={`${tienTo}-${t.khoa}`} doi={(x) => doi({ ...v, [t.khoa]: x })} />
      ))}
    </div>
  );
}

function OTruong({ t, x, goc, khoa, id, doi }: { t: TruongNq; x: unknown; goc: Obj; khoa: boolean; id: string; doi: (x: unknown) => void }) {
  if (t.loai === "chu") {
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-xs font-medium">
          {t.nhan}
          {t.batBuoc ? " *" : ""} <span className="text-muted-foreground">(≤ {t.toiDa} ký tự)</span>
        </label>
        {t.dai ? (
          <Textarea id={id} value={chuoi(x)} maxLength={t.toiDa} disabled={khoa} onChange={(e) => doi(e.target.value)} />
        ) : (
          <Input id={id} value={chuoi(x)} maxLength={t.toiDa} disabled={khoa} onChange={(e) => doi(e.target.value)} />
        )}
      </div>
    );
  }
  if (t.loai === "nut") {
    const o = laObj(x) ? x : {};
    return (
      <fieldset className="rounded-md border border-border p-2">
        <legend className="px-1 text-xs font-medium">{t.nhan} (để trống cả hai ô = không có nút)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <Input aria-label={`${t.nhan} — chữ trên nút`} placeholder="Chữ trên nút" value={chuoi(o.nhan)} maxLength={60} disabled={khoa} onChange={(e) => doi({ ...o, nhan: e.target.value })} />
          <Input aria-label={`${t.nhan} — đường dẫn`} placeholder="#dang-ky, /lien-he, tel:…, https://…" value={chuoi(o.href)} maxLength={500} disabled={khoa} onChange={(e) => doi({ ...o, href: e.target.value })} />
        </div>
      </fieldset>
    );
  }
  if (t.loai === "ds") {
    const a = mang(x).map((p) => (laObj(p) ? p : {}));
    return (
      <fieldset className="rounded-md border border-border p-2">
        <legend className="px-1 text-xs font-medium">
          {t.nhan} ({t.toiThieu}–{t.toiDa})
        </legend>
        <ol className="space-y-3">
          {a.map((p, i) => (
            <li key={i} className="rounded-md bg-muted p-2">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs font-medium">
                <span>
                  {t.tenPhanTu} {i + 1}
                </span>
                <span className="flex gap-1">
                  <Button type="button" size="sm" variant="outline" disabled={khoa || i === 0} onClick={() => doi(doiCho(a, i, i - 1))}>
                    Lên
                  </Button>
                  <Button type="button" size="sm" variant="outline" disabled={khoa || i === a.length - 1} onClick={() => doi(doiCho(a, i, i + 1))}>
                    Xuống
                  </Button>
                  <Button type="button" size="sm" variant="outline" disabled={khoa || a.length <= t.toiThieu} onClick={() => doi(a.filter((_, j) => j !== i))}>
                    Xoá
                  </Button>
                </span>
              </div>
              <NhomO truong={t.con} v={p} goc={goc} khoa={khoa} tienTo={`${id}-${i}`} doi={(np) => doi(a.map((q, j) => (j === i ? np : q)))} />
            </li>
          ))}
        </ol>
        <Button type="button" size="sm" variant="outline" className="mt-2" disabled={khoa || a.length >= t.toiDa} onClick={() => doi([...a, taoRong(t.con, goc)])}>
          Thêm {t.tenPhanTu.toLowerCase()}
        </Button>
      </fieldset>
    );
  }
  if (t.loai === "dsChu") {
    const a = mang(x).map(chuoi);
    const nhanTheo = t.theo ? mang(goc[t.theo]).map((g, i) => (laObj(g) ? chuoi(g.ten) : chuoi(g)) || `#${i + 1}`) : [];
    return (
      <fieldset className="rounded-md border border-border p-2">
        <legend className="px-1 text-xs font-medium">{t.nhan}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {a.map((s, i) => (
            <Input key={i} aria-label={`${t.nhan} ${nhanTheo[i] ?? i + 1}`} placeholder={nhanTheo[i] ?? `Ô ${i + 1}`} value={s} maxLength={t.toiDaKyTu} disabled={khoa} onChange={(e) => doi(a.map((q, j) => (j === i ? e.target.value : q)))} />
          ))}
        </div>
        {t.theo ? (
          <p className="mt-1 text-xs text-muted-foreground">Số ô = số gói (thêm / bớt gói ở trên).</p>
        ) : (
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" variant="outline" disabled={khoa || a.length >= t.toiDa} onClick={() => doi([...a, ""])}>
              Thêm ô
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={khoa || a.length <= t.toiThieu} onClick={() => doi(a.slice(0, -1))}>
              Bớt ô cuối
            </Button>
          </div>
        )}
      </fieldset>
    );
  }
  // luoi
  const dong = mang(x).map((d) => mang(d).map(chuoi));
  const cot = mang(goc[t.theo]).map(chuoi);
  return (
    <fieldset className="rounded-md border border-border p-2">
      <legend className="px-1 text-xs font-medium">
        {t.nhan} ({t.toiThieu}–{t.toiDa} dòng; số ô mỗi dòng = số cột)
      </legend>
      <ol className="space-y-2">
        {dong.map((d, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <span className="w-14 text-xs text-muted-foreground">Dòng {i + 1}</span>
            {d.map((s, j) => (
              <Input
                key={j}
                className="w-36"
                aria-label={`Dòng ${i + 1} — ${cot[j] || `cột ${j + 1}`}`}
                placeholder={cot[j] || `Cột ${j + 1}`}
                value={s}
                maxLength={t.toiDaKyTu}
                disabled={khoa}
                onChange={(e) => doi(dong.map((q, a) => (a === i ? q.map((w, b) => (b === j ? e.target.value : w)) : q)))}
              />
            ))}
            <Button type="button" size="sm" variant="outline" disabled={khoa || dong.length <= t.toiThieu} onClick={() => doi(dong.filter((_, a) => a !== i))}>
              Xoá dòng
            </Button>
          </li>
        ))}
      </ol>
      <Button type="button" size="sm" variant="outline" className="mt-2" disabled={khoa || dong.length >= t.toiDa} onClick={() => doi([...dong, cot.map(() => "")])}>
        Thêm dòng
      </Button>
    </fieldset>
  );
}

function doiCho<T>(a: T[], i: number, j: number): T[] {
  const b = [...a];
  [b[i], b[j]] = [b[j]!, b[i]!];
  return b;
}
