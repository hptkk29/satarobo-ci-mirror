"use client";
/**
 * Khu «Báo cáo» trong Cổng (HEALTH-04/05/06, thiết kế duyệt 30/12/2026): số đo trong sổ + vài câu bấm chọn ⇒ `taoBaoCao` ⇒ `BaoCaoView`,
 * đúng hàm và đúng bản vẽ của báo cáo minh họa ngoài trang công khai. Chạy như nhau dù sổ nằm trên máy hay trong tài khoản.
 */
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BaoCaoView } from "@/components/suc-khoe/bao-cao-view";
import { bamLuaChon, chuCuaO, type CauBaoCao, type LuaChon, type TraLoiBaoCao } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { PHIEN_BAN_QUY_TAC } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { ngayHienThi, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { MUC_CAP_NHAT, type BaoCaoHook } from "./dung-bao-cao";
import { THE, NUT_CAM, NUT_VIEN } from "./kieu";

const O = (on: boolean) => `min-h-12 rounded-2xl border-2 px-4 py-2 text-left text-[15px] font-semibold leading-5 ${on ? "border-[#f97316] bg-[var(--sr-tint-orange,#ffe3c4)]" : "border-border bg-card"}`;

function Cau({ c, ten, tre, tl, bam }: { c: CauBaoCao; ten: string; tre: boolean; tl: TraLoiBaoCao; bam: (ma: string) => void }) {
  const chon = tl[c.id] ?? [];
  const o = (ds: readonly LuaChon[]) => (
    <div className="mt-2 flex flex-wrap gap-2">
      {ds.map((x) => (
        <button key={x[0]} type="button" aria-pressed={chon.includes(x[0])} onClick={() => bam(x[0])} className={O(chon.includes(x[0]))}>
          {chuCuaO(x, tre)}
        </button>
      ))}
    </div>
  );
  const soThem = c.them?.nhom.flatMap((g) => g.o.map((x): string => x[0])).filter((ma) => chon.includes(ma)).length ?? 0;
  return (
    <fieldset id={`bc-${c.id}`} className="m-0 min-w-0 scroll-mt-24 border-0 p-0">
      <legend className="p-0 text-base font-semibold leading-6">{c.hoi.replaceAll("{ten}", ten)}</legend>
      <p className="mt-0.5 text-[13px] leading-5 text-[var(--sr-ink-muted)]">{c.ghiChu ?? (c.nhieu ? "Chọn được nhiều ý" : "Chọn một ý")}</p>
      {o(c.o)}
      {c.them && (
        <details className="mt-3 rounded-2xl border border-border px-4">
          <summary className="flex min-h-12 cursor-pointer items-center text-[15px] font-semibold">
            {c.them.ten}
            {soThem > 0 ? ` (đã chọn ${soThem})` : ""}
          </summary>
          <div className="flex flex-col gap-4 pb-4">
            {c.them.nhom.map((g) => (
              <div key={g.ten} role="group" aria-label={g.ten}>
                <b className="text-sm">{g.ten}</b>
                {o(g.o)}
              </div>
            ))}
          </div>
        </details>
      )}
    </fieldset>
  );
}

/** «Có gì đổi từ lần trước?»: chỉ mục được chọn mới bị hỏi lại. */
function ChonMuc({ ten, h, themSoDo }: { ten: string; h: BaoCaoHook; themSoDo: (() => void) | null }) {
  const [chon, setChon] = useState<ReadonlySet<string>>(new Set());
  const bam = (t: string) => {
    const s = new Set(chon);
    if (!s.delete(t)) s.add(t);
    setChon(s);
  };
  return (
    <section ref={h.goc} aria-labelledby="bc-chon-muc" className={`${THE} scroll-mt-24`} data-testid="bao-cao-chon-muc">
      <h2 id="bc-chon-muc" className="text-xl font-bold leading-7">
        {ten} có gì đổi từ lần trước?
      </h2>
      <p className="text-[15px] leading-[23px]">Chọn mục đã đổi. Mục không chọn thì giữ nguyên câu trả lời cũ.</p>
      <div className="flex flex-wrap gap-2">
        {MUC_CAP_NHAT.map((m) => (
          <button key={m.ten} type="button" aria-pressed={chon.has(m.ten)} onClick={() => bam(m.ten)} className={O(chon.has(m.ten))}>
            {m.ten}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={NUT_CAM} disabled={chon.size === 0} onClick={() => h.hoiMuc(chon)}>
          Trả lời mục đã chọn
          <ArrowRight size={18} aria-hidden="true" />
        </button>
        {themSoDo && (
          <button type="button" className={NUT_VIEN} onClick={themSoDo}>
            Chiều cao, cân nặng mới
          </button>
        )}
        <button type="button" className={NUT_VIEN} onClick={() => h.moChonMuc(false)}>
          Không có gì đổi
        </button>
      </div>
    </section>
  );
}

export function BaoCaoCaNhan({ nguoi: n, h, themNguoi, themSoDo, noiLuu, them }: { nguoi: NguoiCong | null; h: BaoCaoHook; themNguoi: () => void; themSoDo: (() => void) | null; /** «Báo cáo đang lưu ở đâu». */ noiLuu: ReactNode; /** Phần phụ dưới báo cáo. */ them: ReactNode }) {
  if (!h.sanSang) return null;
  if (!n)
    return (
      <section className={`${THE} items-start`} data-testid="bao-cao-trong">
        <h2 className="text-xl font-bold leading-7">Làm báo cáo đầu tiên</h2>
        <p className="text-[15px] leading-[23px]">Nhập tháng sinh, chiều cao, cân nặng rồi bấm chọn vài câu. Báo cáo có ngay, câu nào chưa rõ thì bỏ qua.</p>
        <button type="button" className={NUT_CAM} onClick={themNguoi}>
          Bắt đầu với con
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </section>
    );
  const { tl, tre, gt, bc } = h;
  if (h.chonMuc) return <ChonMuc ten={n.ten} h={h} themSoDo={themSoDo} />;

  if (h.hoi) {
    const { trang, buoc } = h.hoi;
    const g = trang[buoc]!;
    const cuoi = buoc === trang.length - 1;
    const coTraLoi = g.cau.some((c) => tl[c.id]);
    return (
      <section ref={h.goc} aria-labelledby="bc-hoi" className={`${THE} scroll-mt-24 gap-5`} data-testid="bao-cao-hoi">
        <div>
          <div className="flex items-center justify-between text-[13px] font-semibold leading-5 text-[var(--sr-ink-muted)]">
            <span>{trang.length > 1 ? `Phần ${buoc + 1}/${trang.length}` : "Một phần"}</span>
            {!cuoi && (
              <button type="button" onClick={() => h.toiBuoc(null)} className="min-h-11 px-2 font-bold text-[var(--sr-purple-text,#620c8b)] underline underline-offset-2">
                Xem báo cáo luôn
              </button>
            )}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--sr-tint-purple,#f3eaf8)]" role="progressbar" aria-label="Tiến độ trả lời" aria-valuemin={1} aria-valuemax={trang.length} aria-valuenow={buoc + 1}>
            <span className="block h-full rounded-full bg-[#f97316]" style={{ width: `${((buoc + 1) / trang.length) * 100}%` }} />
          </div>
          <h2 id="bc-hoi" className="mt-4 text-xl font-bold leading-7">
            {g.ten.replaceAll("{ten}", n.ten)}
          </h2>
          <p className="text-sm leading-[21px] text-[var(--sr-ink-muted)]">{g.mo.replaceAll("{ten}", n.ten)}</p>
        </div>
        {tre && g.cau.some((c) => c.id === "ngu") && (
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="p-0 text-base font-semibold leading-6">{n.ten} là bé gái hay bé trai?</legend>
            <p className="mt-0.5 text-[13px] leading-5 text-[var(--sr-ink-muted)]">Bảng chiều cao của WHO tách riêng hai giới. Bỏ qua thì báo cáo không so chiều cao.</p>
            <div className="mt-2 flex gap-2">
              {(["nu", "nam"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={gt === x} onClick={() => h.ghi({ gt: x })} className={O(gt === x)}>
                  {x === "nu" ? "Bé gái" : "Bé trai"}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {g.cau.map((c) => (
          <Cau key={c.id} c={c} ten={n.ten} tre={tre} tl={tl} bam={(ma) => h.ghi({ tl: bamLuaChon(tl, c.id, ma) })} />
        ))}
        <div className="flex flex-wrap gap-3">
          {buoc > 0 && (
            <button type="button" className={NUT_VIEN} onClick={() => h.toiBuoc(buoc - 1)}>
              <ArrowLeft size={18} aria-hidden="true" />
              Trước
            </button>
          )}
          <button type="button" className={`${NUT_CAM} flex-1`} onClick={() => h.toiBuoc(cuoi ? null : buoc + 1)}>
            {cuoi ? "Xem báo cáo" : coTraLoi ? "Tiếp" : "Bỏ qua phần này"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const lanCu = h.xemLai ? h.cacLan.find((l) => l.id === h.xemLai) : undefined;
  const bcCu = lanCu && h.dungLai(lanCu);
  if (lanCu && bcCu)
    return (
      <section ref={h.goc} className="scroll-mt-24 text-foreground" data-testid="bao-cao-cu">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-[var(--sr-tint-purple,#f3eaf8)] p-4">
          <p className="min-w-0 flex-[1_1_220px] text-[15px] leading-[23px]">
            <b className="block">Báo cáo ngày {ngayHienThi(lanCu.ngay)}</b>
            {!lanCu.docDuoc
              ? "Bộ câu hỏi đã thay đổi từ hôm đó, nên chỉ dựng lại được từ những câu còn dùng."
              : lanCu.v === PHIEN_BAN_QUY_TAC
                ? "Dựng lại từ câu trả lời và số đo hôm đó."
                : "Câu trả lời và số đo của hôm đó; phần gợi ý tính theo bộ quy tắc hiện nay nên có thể khác lần đã xem."}
          </p>
          <button type="button" className={NUT_VIEN} onClick={() => h.moLai(null)}>
            <ArrowLeft size={18} aria-hidden="true" />
            Về báo cáo mới nhất
          </button>
        </div>
        <BaoCaoView cong ten={n.ten} bc={bcCu} phu={lanCu.do ? `số đo ngày ${ngayHienThi(lanCu.do.ngay)}` : undefined} />
      </section>
    );
  if (!bc) return null;

  const { daTraLoi, tong } = h;
  return (
    <section ref={h.goc} className="flex scroll-mt-24 flex-col gap-3 text-foreground" data-testid="bao-cao-ca-nhan">
      {daTraLoi < tong && (
        <div className="flex flex-col items-start gap-3 rounded-[22px] bg-[var(--sr-tint-orange,#ffe3c4)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="text-[15px] leading-[23px]">
            <b className="block text-lg leading-6">{daTraLoi === 0 ? `Vài câu nữa để có báo cáo riêng cho ${n.ten}` : `Còn ${tong - daTraLoi} câu chưa trả lời`}</b>
            {daTraLoi === 0 ? `${h.soPhan} phần ngắn, chỉ bấm chọn, câu nào cũng bỏ qua được.` : "Trả lời thêm thì báo cáo sát hơn. Bỏ qua cũng được."}
          </p>
          <button type="button" className={`${NUT_CAM} flex-none`} onClick={h.hoiHet}>
            {daTraLoi === 0 ? "Bắt đầu" : "Trả lời tiếp"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      <BaoCaoView cong ten={n.ten} bc={bc} phu={h.do0 ? `số đo ngày ${ngayHienThi(h.do0.ngay)}` : undefined} onTraLoi={h.hoiMotCau} />
      {h.layTuKhaoSat && n.ks && <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Vài câu đã lấy sẵn từ khảo sát ngày {ngayHienThi(n.ks.ngay)}. Có gì đổi thì ba mẹ bấm «Cập nhật báo cáo».</p>}
      {noiLuu}
      {them}
    </section>
  );
}
