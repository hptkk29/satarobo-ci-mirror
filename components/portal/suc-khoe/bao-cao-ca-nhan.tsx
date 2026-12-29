"use client";
/**
 * Báo cáo riêng của người đang xem trong Cổng (Owner 29/12/2026, HEALTH-04/05/06): số đo trong sổ + vài câu bấm chọn ⇒ `taoBaoCao` ⇒ `BaoCaoView`,
 * đúng hàm và đúng bản vẽ của báo cáo mẫu ngoài trang công khai. Chạy như nhau dù sổ nằm trên máy hay trong tài khoản.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import { BaoCaoView } from "@/components/suc-khoe/bao-cao-view";
import { bamLuaChon, cauCho, type CauBaoCao, type MaCau, type TraLoiBaoCao } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { PHIEN_BAN_QUY_TAC, taoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { laTreEm, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { CacLanTruoc } from "./cac-lan-truoc";
import { boNguoiDaXoa, boSoDo, daKhaiDauNguc, docKho, ghiLan, KHOA_BAO_CAO, tuKhaoSat, type KhoBaoCao, type LanBaoCao, type MotNguoi } from "./tra-loi-tren-may";

const NUT = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold";
const CHINH = `${NUT} bg-[#f97316] text-[#241133]`;
const VIEN = `${NUT} border border-border bg-card text-[var(--sr-purple-text,#620c8b)]`;

function Cau({ c, ten, tl, bam }: { c: CauBaoCao; ten: string; tl: TraLoiBaoCao; bam: (ma: string) => void }) {
  return (
    <fieldset id={`bc-${c.id}`} className="m-0 min-w-0 scroll-mt-24 border-0 p-0">
      <legend className="p-0 text-base font-semibold leading-6">{c.hoi.replaceAll("{ten}", ten)}</legend>
      <p className="mt-0.5 text-[13px] leading-5 text-[var(--sr-ink-muted)]">{c.ghiChu ?? (c.nhieu ? "Chọn được nhiều ý" : "Chọn một ý")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {c.o.map(([ma, chu]) => {
          const on = tl[c.id]?.includes(ma) ?? false;
          return (
            <button key={ma} type="button" aria-pressed={on} onClick={() => bam(ma)} className={`min-h-12 rounded-2xl border-2 px-4 py-2 text-left text-[15px] font-semibold leading-5 ${on ? "border-[#f97316] bg-[var(--sr-tint-orange,#ffe3c4)]" : "border-border bg-card"}`}>
              {chu}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Đầu vào của báo cáo hiện tại: câu đã trả lời + câu lấy sẵn từ khảo sát. Thiếu thông tin thì để trống, không đoán. */
function dauVao(n: NguoiCong, cua: MotNguoi | undefined, thieuThongTin: boolean, homNay: string) {
  const { tl: rieng, gt } = cua ?? { tl: {}, ngay: homNay };
  const san = tuKhaoSat(n);
  return {
    tl: { ...san, ...rieng } as TraLoiBaoCao,
    layTuKhaoSat: Object.keys(san).some((k) => !(k in rieng)),
    gt: thieuThongTin ? (gt ?? null) : n.gt,
    can: n.mt || n.benhNen || daKhaiDauNguc(n) ? true : thieuThongTin ? undefined : false,
    do0: n.ban[0] ?? null,
  };
}

export function BaoCaoCaNhan({
  nguoi: n,
  conLai,
  daNap,
  thieuThongTin,
  homNay,
  trongTaiKhoan,
  themNguoi,
}: {
  nguoi: NguoiCong | null;
  /** Mọi id còn ở sổ trên máy HOẶC sổ trong tài khoản: câu trả lời của người khác thì dọn. */
  conLai: readonly string[];
  daNap: boolean;
  /** Sổ trong tài khoản, máy này chưa có giới tính / bệnh nền của người này: không được đoán. */
  thieuThongTin: boolean;
  homNay: string;
  trongTaiKhoan: boolean;
  themNguoi: () => void;
}) {
  const [kho, setKho] = useState<KhoBaoCao>({});
  const [daDoc, setDaDoc] = useState(false);
  const [luuDuoc, setLuuDuoc] = useState(true);
  /** Nhóm câu đang mở; null = đang xem báo cáo. */
  const [buoc, setBuoc] = useState<number | null>(null);
  /** Ngày của lần cũ đang mở lại; null = báo cáo hiện tại. */
  const [xemLai, setXemLai] = useState<string | null>(null);
  const goc = useRef<HTMLElement>(null);
  const khoaCon = conLai.join("|");

  useEffect(() => {
    try {
      setKho(docKho(window.localStorage.getItem(KHOA_BAO_CAO)));
    } catch {
      setLuuDuoc(false);
    }
    setDaDoc(true);
  }, []);
  useEffect(() => {
    if (!daDoc || !daNap) return;
    const sach = boNguoiDaXoa(kho, new Set(khoaCon.split("|")));
    try {
      if (Object.keys(sach).length) window.localStorage.setItem(KHOA_BAO_CAO, JSON.stringify(sach));
      else window.localStorage.removeItem(KHOA_BAO_CAO);
    } catch {
      setLuuDuoc(false);
    }
    if (Object.keys(sach).length !== Object.keys(kho).length) setKho(sach);
  }, [kho, daDoc, daNap, khoaCon]);
  useEffect(() => {
    setBuoc(null);
    setXemLai(null);
  }, [n?.id]);

  const vao = n ? dauVao(n, kho[n.id], thieuThongTin, homNay) : null;
  const lanNay: LanBaoCao | null = vao ? { ngay: homNay, v: PHIEN_BAN_QUY_TAC, tl: vao.tl, gt: vao.gt, ...(vao.can === undefined ? {} : { can: vao.can }), do: vao.do0 && { ngay: vao.do0.ngay, cao: vao.do0.cao, nang: vao.do0.nang } } : null;
  const chuLan = lanNay && Object.keys(lanNay.tl).length ? JSON.stringify(lanNay) : null;
  // Lần làm của hôm nay được chép vào lịch sử khi đang XEM báo cáo (không chép lúc đang bấm dở từng câu).
  useEffect(() => {
    const id = n?.id;
    if (daDoc && daNap && id && chuLan && buoc === null) setKho((k) => ghiLan(k[id] ? k : { ...k, [id]: { tl: {}, ngay: homNay } }, id, JSON.parse(chuLan) as LanBaoCao));
  }, [daDoc, daNap, n?.id, chuLan, buoc, homNay]);

  // Danh sách số đo NGẮN ĐI = ba mẹ vừa xoá (sổ đầy thì lần cũ bị thay, độ dài giữ nguyên) ⇒ lịch sử bỏ số đo đó theo.
  const banCu = useRef<{ id: string; ngay: string[] } | null>(null);
  useEffect(() => {
    if (!n || !daDoc) return;
    const cu = banCu.current;
    const ngay = n.ban.map((b) => b.ngay);
    banCu.current = { id: n.id, ngay };
    if (cu?.id !== n.id || cu.ngay.length <= ngay.length) return;
    const xoa = new Set(cu.ngay.filter((x) => !ngay.includes(x)));
    if (xoa.size) setKho((k) => boSoDo(k, n.id, xoa));
  }, [n, daDoc]);

  if (!daNap || !daDoc) return null;
  if (!n || !vao)
    return (
      <section className="mt-[22px] flex flex-col items-start gap-3 rounded-[22px] border border-border bg-card p-5 text-foreground" data-testid="bao-cao-trong">
        <h2 className="text-xl font-bold leading-7">Làm báo cáo đầu tiên</h2>
        <p className="text-[15px] leading-[23px]">Nhập tháng sinh, chiều cao, cân nặng rồi bấm chọn vài câu. Báo cáo có ngay, câu nào chưa rõ thì bỏ qua.</p>
        <button type="button" className={CHINH} onClick={themNguoi}>
          Bắt đầu với con
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </section>
    );

  const tre = laTreEm(n.ns);
  const { tl, layTuKhaoSat, gt, can, do0 } = vao;
  const nhom = cauCho(tre);
  const tong = nhom.reduce((s, g) => s + g.cau.length, 0);
  const bc = taoBaoCao({ ten: n.ten, ns: n.ns, gt, canHoiBacSi: can, do: do0, tl }, homNay);
  if (!bc) return null;

  const ghi = (doi: Partial<MotNguoi>) => setKho((k) => ({ ...k, [n.id]: { ...(k[n.id] ?? { tl: {} }), ...doi, ngay: homNay } }));
  const dauKhoi = () => window.setTimeout(() => goc.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 40);
  const toiBuoc = (b: number | null) => {
    setBuoc(b);
    dauKhoi();
  };
  const toiCau = (ma: MaCau) => {
    setBuoc(Math.max(0, nhom.findIndex((g) => g.cau.some((c) => c.id === ma))));
    window.setTimeout(() => document.getElementById(`bc-${ma}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 60);
  };

  if (buoc !== null) {
    const g = nhom[buoc]!;
    const cuoi = buoc === nhom.length - 1;
    const coTraLoi = g.cau.some((c) => tl[c.id]);
    return (
      <section ref={goc} aria-labelledby="bc-hoi" className="mt-[22px] flex scroll-mt-24 flex-col gap-5 rounded-[22px] border border-border bg-card p-4 text-foreground sm:p-6" data-testid="bao-cao-hoi">
        <div>
          <div className="flex items-center justify-between text-[13px] font-semibold leading-5 text-[var(--sr-ink-muted)]">
            <span>
              Phần {buoc + 1}/{nhom.length}
            </span>
            <button type="button" onClick={() => toiBuoc(null)} className="min-h-11 px-2 font-bold text-[var(--sr-purple-text,#620c8b)] underline underline-offset-2">
              Xem báo cáo luôn
            </button>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--sr-tint-purple,#f3eaf8)]" role="progressbar" aria-label="Tiến độ trả lời" aria-valuemin={1} aria-valuemax={nhom.length} aria-valuenow={buoc + 1}>
            <span className="block h-full rounded-full bg-[#f97316]" style={{ width: `${((buoc + 1) / nhom.length) * 100}%` }} />
          </div>
          <h2 id="bc-hoi" className="mt-4 text-xl font-bold leading-7">
            {g.ten.replaceAll("{ten}", n.ten)}
          </h2>
          <p className="text-sm leading-[21px] text-[var(--sr-ink-muted)]">{g.mo.replaceAll("{ten}", n.ten)}</p>
        </div>
        {buoc === 0 && tre && thieuThongTin && (
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="p-0 text-base font-semibold leading-6">{n.ten} là bé gái hay bé trai?</legend>
            <p className="mt-0.5 text-[13px] leading-5 text-[var(--sr-ink-muted)]">Bảng chiều cao của WHO tách riêng hai giới.</p>
            <div className="mt-2 flex gap-2">
              {(["nu", "nam"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={gt === x} onClick={() => ghi({ gt: x })} className={`min-h-12 rounded-2xl border-2 px-4 text-[15px] font-semibold ${gt === x ? "border-[#f97316] bg-[var(--sr-tint-orange,#ffe3c4)]" : "border-border bg-card"}`}>
                  {x === "nu" ? "Bé gái" : "Bé trai"}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {g.cau.map((c) => (
          <Cau key={c.id} c={c} ten={n.ten} tl={tl} bam={(ma) => ghi({ tl: bamLuaChon(tl, c.id, ma) })} />
        ))}
        <div className="flex flex-wrap gap-3">
          {buoc > 0 && (
            <button type="button" className={VIEN} onClick={() => toiBuoc(buoc - 1)}>
              <ArrowLeft size={18} aria-hidden="true" />
              Trước
            </button>
          )}
          <button type="button" className={`${CHINH} flex-1`} onClick={() => toiBuoc(cuoi ? null : buoc + 1)}>
            {cuoi ? "Xem báo cáo" : coTraLoi ? "Tiếp" : "Bỏ qua phần này"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const cacLan = (kho[n.id]?.lan ?? []).filter((l) => l.ngay !== homNay);
  const dungLai = (l: LanBaoCao) => taoBaoCao({ ten: n.ten, ns: n.ns, gt: l.gt, canHoiBacSi: l.can, do: l.do, tl: l.tl }, l.ngay);
  const lanCu = xemLai ? cacLan.find((l) => l.ngay === xemLai) : undefined;
  const bcCu = lanCu && dungLai(lanCu);
  if (lanCu && bcCu)
    return (
      <section ref={goc} className="mt-[22px] scroll-mt-24 text-foreground" data-testid="bao-cao-cu">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-[var(--sr-tint-purple,#f3eaf8)] p-4">
          <p className="min-w-0 flex-[1_1_220px] text-[15px] leading-[23px]">
            <b className="block">Báo cáo ngày {lanCu.ngay.split("-").reverse().join("/")}</b>
            {lanCu.v === PHIEN_BAN_QUY_TAC ? "Dựng lại từ câu trả lời và số đo hôm đó." : "Câu trả lời và số đo của hôm đó; phần gợi ý tính theo bộ quy tắc hiện nay nên có thể khác lần đã xem."}
          </p>
          <button
            type="button"
            className={VIEN}
            onClick={() => {
              setXemLai(null);
              dauKhoi();
            }}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Về báo cáo mới nhất
          </button>
        </div>
        <BaoCaoView ten={n.ten} bc={bcCu} phu={lanCu.do ? `số đo ngày ${lanCu.do.ngay.split("-").reverse().join("/")}` : undefined} />
      </section>
    );

  const daTraLoi = nhom.flatMap((g) => g.cau).filter((c) => tl[c.id]).length;
  const cauThieu = nhom.findIndex((g) => g.cau.some((c) => !tl[c.id]));
  return (
    <section ref={goc} className="mt-[22px] scroll-mt-24 text-foreground" data-testid="bao-cao-ca-nhan">
      {daTraLoi < tong && (
        <div className="mb-3 flex flex-col items-start gap-3 rounded-[22px] bg-[var(--sr-tint-orange,#ffe3c4)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="text-[15px] leading-[23px]">
            <b className="block text-lg leading-6">{daTraLoi === 0 ? `Vài câu nữa để có báo cáo riêng cho ${n.ten}` : `Còn ${tong - daTraLoi} câu chưa trả lời`}</b>
            {daTraLoi === 0 ? `${nhom.length} phần ngắn, chỉ bấm chọn, câu nào cũng bỏ qua được.` : "Trả lời thêm thì báo cáo sát hơn. Bỏ qua cũng được."}
          </p>
          <button type="button" className={`${CHINH} flex-none`} onClick={() => toiBuoc(Math.max(0, cauThieu))}>
            {daTraLoi === 0 ? "Bắt đầu" : "Trả lời tiếp"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      <BaoCaoView ten={n.ten} bc={bc} phu={do0 ? `số đo ngày ${do0.ngay.split("-").reverse().join("/")}` : undefined} onTraLoi={toiCau} />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {daTraLoi > 0 && (
          <button type="button" className={VIEN} onClick={() => toiBuoc(0)}>
            <Pencil size={16} aria-hidden="true" />
            Cập nhật báo cáo
          </button>
        )}
        <p className="min-w-0 flex-[1_1_260px] text-[13px] leading-5 text-[var(--sr-ink-muted)]">
          {luuDuoc ? "Câu trả lời của phần này chỉ nằm trên máy đang dùng" : "Trình duyệt này không cho lưu, đóng trang là mất câu trả lời của phần này"}
          {!luuDuoc ? "." : trongTaiKhoan ? "; số đo vẫn lưu trong tài khoản. Mở ở máy khác thì trả lời lại, các báo cáo trước cũng chỉ xem được trên máy này." : ", kể cả các báo cáo trước. Xoá dữ liệu trình duyệt là mất."}
          {layTuKhaoSat ? " Một vài câu đã lấy sẵn từ khảo sát thói quen." : ""}
        </p>
      </div>
      <CacLanTruoc
        ten={n.ten}
        nay={bc}
        lan={cacLan}
        dungLai={dungLai}
        mo={(ngay) => {
          setXemLai(ngay);
          dauKhoi();
        }}
      />
    </section>
  );
}
