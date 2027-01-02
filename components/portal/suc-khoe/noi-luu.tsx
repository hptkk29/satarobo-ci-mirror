"use client";
/**
 * «Sổ đang nằm ở đâu»: chỉ trên máy (mặc định) hay trong tài khoản. Bật cần đọc văn bản và TỰ tích (không tích sẵn); đưa sổ trên máy lên là câu hỏi riêng, mặc định KHÔNG.
 * Rút đồng ý / xoá hết đều hỏi lại ngay trong trang. Không lệnh nào ở đây tự xoá sổ trên máy, trừ nút «Xoá sổ trên máy này».
 */
import { useState } from "react";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { ngayHienThi, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { DAI_TEN, tenHopLe, VAN_BAN_DONG_Y } from "@/lib/suc-khoe/so-may-chu";
import { legalUrlTuyetDoi } from "@/lib/legal-pages";
import { ngayVN } from "@/lib/format/thoi-gian-vn";
import type { SoTaiKhoanHook } from "./dung-so-tai-khoan";
import { chuanBiNhap } from "./so-tren-may";
import { NUT_CHINH, NUT_PHU, NUT_XOA, O_CHON } from "./kieu";
import { NHIP_NHAC, type NhacLich } from "./nhac-lich";

type Props = {
  /** `null` = nhánh chỉ có sổ trên máy (cờ lưu tắt): không có lối bật, không có gì trong tài khoản. */
  tk: SoTaiKhoanHook | null;
  /** Mở sẵn văn bản đồng ý: ba mẹ vừa bấm «Lưu vào tài khoản» ở báo cáo. */
  moSan?: boolean;
  /** Sổ trên máy này (`sata.portal-suc-khoe.v1`). */
  may: { ds: readonly NguoiCong[]; thu: Record<string, boolean[]>; xoa: () => void };
  baoTin: (t: string) => void;
  taiBanSao: () => void;
  nhac: NhacLich | null;
  datNhac: (thang: NhacLich["thang"] | null) => void;
};
type Mo = null | "bat" | "nhap" | "rut" | "xoa-het" | "xoa-may";

const demMay = (ds: readonly NguoiCong[]) => `${ds.length} người, ${ds.reduce((s, n) => s + n.ban.length, 0)} lần đo, ${ds.filter((n) => n.ks).length} khảo sát`;

export function NoiLuu({ tk, may, moSan = false, baoTin, taiBanSao, nhac, datNhac }: Props) {
  const [mo, setMo] = useState<Mo>(moSan ? "bat" : null);
  const [loi, setLoi] = useState("");
  const dat = (m: Mo) => (setMo(m), setLoi(""));
  const dongY = tk?.so.dongY ?? null;
  const soNguoi = tk?.so.nguoi.length ?? 0;
  const trongTk = tk?.trongTk ?? false;
  const tamDung = tk?.tamDung ?? false;
  const hieuLuc = tk?.hieuLuc ?? false;
  const dangLuu = tk?.dangLuu ?? false;

  const xoa = async (rut: boolean) => {
    if (!tk) return;
    const kq = await tk.xoaHet(rut);
    if (!kq.ok) return setLoi(kq.loi);
    dat(null);
    baoTin(rut ? "Đã thôi lưu và xoá sổ trong tài khoản. Từ giờ sổ chỉ nằm trên máy này." : "Đã xoá hết sổ trong tài khoản.");
  };

  return (
    <section aria-labelledby="noi-luu-sk" className="flex flex-col gap-3 rounded-[22px] border border-border bg-card text-foreground p-4 sm:p-5">
      <h2 id="noi-luu-sk" className="text-lg font-bold">
        Nơi lưu sổ
      </h2>
      {trongTk ? (
        <>
          <p className="text-sm leading-[22px]">
            <b>Trong tài khoản của ba mẹ</b>{dongY ? `, từ ${ngayHienThi(ngayVN(new Date(dongY.luc)))}` : ""}. Đăng nhập ở máy khác vẫn thấy lại. Vai trò, mức vận động, thai kỳ, bệnh nền và thử thách đã tích chỉ nằm trên máy này; giới tính chỉ lên tài khoản cùng báo cáo ba mẹ bấm lưu.
          </p>
          {!hieuLuc && !tamDung && mo !== "bat" && (
            <div role="alert" className="flex flex-col items-start gap-2 rounded-2xl bg-[var(--sr-tint-orange,#ffe3c4)] p-3 text-sm">
              Văn bản đồng ý đã thay đổi. Ba mẹ vẫn xem và xoá được, nhưng cần đọc và đồng ý lại trước khi lưu thêm.
              <button type="button" className={NUT_CHINH} onClick={() => dat("bat")}>
                Đọc văn bản mới
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm leading-[22px]">
          <b>Chỉ trên máy này.</b> Sata Robo không nhận được gì. Đổi máy hoặc xoá dữ liệu trình duyệt là mất sổ, trừ khi ba mẹ đã tải bản sao.
        </p>
      )}

      {mo === null && (
        <div className="flex flex-wrap gap-2">
          {tk && !trongTk && (
            <button type="button" className={NUT_CHINH} onClick={() => dat("bat")}>
              Xem cách lưu trong tài khoản
            </button>
          )}
          <button type="button" className={NUT_PHU} disabled={dangLuu} onClick={taiBanSao}>
            Tải bản sao
          </button>
          {hieuLuc && may.ds.length > 0 && (
            <button type="button" className={NUT_PHU} onClick={() => dat("nhap")}>
              Đưa sổ trên máy này vào tài khoản
            </button>
          )}
          {soNguoi > 0 && (
            <button type="button" className={NUT_PHU} onClick={() => dat("xoa-het")}>
              Xoá hết sổ trong tài khoản
            </button>
          )}
          {may.ds.length > 0 && (
            <button type="button" className={NUT_PHU} onClick={() => dat("xoa-may")}>
              Xoá sổ trên máy này
            </button>
          )}
          {trongTk && (
            <button type="button" className={NUT_PHU} onClick={() => dat("rut")}>
              Thôi lưu trong tài khoản
            </button>
          )}
        </div>
      )}

      {mo === "bat" && tk && <KhungDongY tk={tk} may={may} baoTin={baoTin} dong={() => dat(null)} />}
      {mo === "nhap" && tk && <KhungNhap tk={tk} may={may} baoTin={baoTin} dong={() => dat(null)} />}
      {mo === "rut" && (
        <HoiLai
          tieuDe="Thôi lưu và xoá sổ trong tài khoản?"
          noiDung={`Sata Robo sẽ xoá ngay ${soNguoi} thành viên cùng mọi số đo, khảo sát và báo cáo đang lưu trong tài khoản. Không lấy lại được. Chỉ giữ phiên bản văn bản, thời điểm đồng ý và thời điểm rút. ${may.ds.length > 0 ? "Sổ trên máy này vẫn còn." : "Máy này đang không có sổ riêng, nên ba mẹ tải bản sao trước nếu còn cần."}`}
          nut="Thôi lưu và xoá"
          {...{ loi, taiBanSao }}
          dangLuu={dangLuu}
          huy={() => dat(null)}
          lam={() => void xoa(true)}
        />
      )}
      {mo === "xoa-het" && (
        <HoiLai
          tieuDe="Xoá hết sổ trong tài khoản?"
          noiDung={`Xoá ${soNguoi} thành viên cùng mọi số đo, khảo sát và báo cáo. Không lấy lại được. ${tamDung ? "Đồng ý lưu vẫn còn; muốn bỏ luôn thì chọn «Thôi lưu trong tài khoản»." : "Việc lưu trong tài khoản vẫn bật cho lần sau."}`}
          nut="Xoá hết"
          {...{ loi, taiBanSao }}
          dangLuu={dangLuu}
          huy={() => dat(null)}
          lam={() => void xoa(false)}
        />
      )}
      {mo === "xoa-may" && (
        <HoiLai
          tieuDe="Xoá sổ trên máy này?"
          noiDung={`Xoá ${demMay(may.ds)} khỏi trình duyệt này. Không lấy lại được.${trongTk ? " Sổ trong tài khoản không bị ảnh hưởng." : ""}`}
          nut="Xoá khỏi máy"
          {...{ loi, taiBanSao }}
          dangLuu={false}
          huy={() => dat(null)}
          lam={() => {
            may.xoa();
            dat(null);
            baoTin("Đã xoá sổ trên máy này.");
          }}
        />
      )}

      {!tamDung && <label className="flex flex-col gap-1 border-t border-border pt-3 text-sm font-semibold">
        Nhắc cập nhật sổ khi mở cổng trên máy này
        <select className={`${O_CHON} max-w-xs`} value={nhac?.thang ?? ""} onChange={(e) => datNhac(NHIP_NHAC.find((t) => String(t) === e.target.value) ?? null)}>
          <option value="">Không nhắc</option>
          {NHIP_NHAC.map((t) => (
            <option key={t} value={t}>
              {t} tháng sau lần đo gần nhất
            </option>
          ))}
        </select>
        <span className="text-[13px] font-normal leading-5 text-[var(--sr-ink-muted)]">Chỉ là một dòng nhắc trên màn, không gửi tin nhắn hay email.</span>
      </label>}
    </section>
  );
}

function HoiLai(p: { tieuDe: string; noiDung: string; nut: string; loi: string; dangLuu: boolean; taiBanSao: () => void; huy: () => void; lam: () => void }) {
  return (
    <div role="alertdialog" aria-label={p.tieuDe} className="flex flex-col gap-3 rounded-2xl border border-[#f3c9cb] bg-[#fdf1f1] p-4 text-sm leading-[22px] text-[#241133]">
      <b className="text-base">{p.tieuDe}</b>
      <p>{p.noiDung}</p>
      {p.loi && (
        <p role="alert" className="font-semibold text-[#a3262a]">
          {p.loi}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" autoFocus className={NUT_PHU} disabled={p.dangLuu} onClick={p.huy}>
          Giữ lại
        </button>
        <button type="button" className={NUT_PHU} disabled={p.dangLuu} onClick={p.taiBanSao}>
          Tải bản sao trước
        </button>
        <button type="button" className={NUT_XOA} disabled={p.dangLuu} onClick={p.lam}>
          {p.dangLuu ? "Đang xoá…" : p.nut}
        </button>
      </div>
    </div>
  );
}

type PropsKhung = Pick<Props, "may" | "baoTin"> & { tk: SoTaiKhoanHook; dong: () => void };
const LOI_TEN = `Tên gọi chỉ gồm chữ, tối đa ${DAI_TEN} ký tự và không có số điện thoại.`;
const cauBoQua = (n: number) => (n > 0 ? ` ${n} mục trên máy không đúng khuôn nên không đưa lên.` : "");

function KhungDongY({ tk, may, baoTin, dong }: PropsKhung) {
  const [tich, setTich] = useState(false);
  const [dua, setDua] = useState(false);
  const [ten, setTen] = useState<Record<string, string>>({});
  const [loi, setLoi] = useState("");
  const bat = async () => {
    if (!tich) return setLoi("Ba mẹ đọc và tích vào ô đồng ý trước nhé.");
    const nhap = dua ? chuanBiNhap(may.ds, ten, layHomNay()) : null;
    if (dua && !nhap) return setLoi(LOI_TEN);
    const kq = await tk.bat(nhap?.nguoi ?? null, may.ds, may.thu);
    if (!kq.ok) return setLoi(`${kq.loi} Sổ trên máy vẫn còn nguyên.`);
    dong();
    baoTin(`Đã bật lưu trong tài khoản.${cauBoQua(nhap?.boQua ?? 0)}`);
  };
  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-[var(--sr-purple,#620c8b)] p-4 text-sm leading-[22px]">
      <h3 className="text-base font-bold">{VAN_BAN_DONG_Y.tieuDe}</h3>
      {VAN_BAN_DONG_Y.doan.map((d) => (
        <p key={d}>{d}</p>
      ))}
      <a href={legalUrlTuyetDoi("chinh-sach-bao-mat")} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center self-start font-semibold text-[var(--sr-purple-text)] underline">
        Xem Chính sách bảo vệ dữ liệu cá nhân
      </a>
      <label className="flex min-h-11 items-start gap-3 rounded-xl bg-[var(--sr-tint-purple,#f3eaf8)] p-3">
        <input type="checkbox" className="mt-0.5 size-5 flex-none accent-[#620c8b]" checked={tich} onChange={(e) => (setTich(e.target.checked), setLoi(""))} />
        <span>{VAN_BAN_DONG_Y.xacNhan}</span>
      </label>
      {may.ds.length > 0 && (
        <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
          <legend className="mb-1 font-bold">Máy này đang có sổ riêng ({demMay(may.ds)}). Ba mẹ muốn thế nào?</legend>
          <LuaChon chon={!dua} bam={() => setDua(false)} ten={tk.trongTk ? "Không đưa lên" : "Không đưa lên, bắt đầu sổ mới trong tài khoản"} />
          <LuaChon chon={dua} bam={() => setDua(true)} ten="Đưa sổ trên máy này vào tài khoản" />
          <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Cách nào thì sổ trên máy cũng được giữ nguyên.</p>
        </fieldset>
      )}
      {dua && <DanhSachTen ds={may.ds} ten={ten} dat={setTen} />}
      {loi && (
        <p role="alert" className="font-semibold text-[var(--sr-danger,#a3262a)]">
          {loi}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={NUT_PHU} disabled={tk.dangLuu} onClick={dong}>
          Không, giữ như hiện tại
        </button>
        <button type="button" className={NUT_CHINH} disabled={tk.dangLuu} onClick={() => void bat()}>
          {tk.dangLuu ? "Đang lưu…" : "Đồng ý và lưu trong tài khoản"}
        </button>
      </div>
    </div>
  );
}

function KhungNhap({ tk, may, baoTin, dong }: PropsKhung) {
  const [ten, setTen] = useState<Record<string, string>>({});
  const [loi, setLoi] = useState("");
  const dua = async () => {
    const nhap = chuanBiNhap(may.ds, ten, layHomNay());
    if (!nhap) return setLoi(LOI_TEN);
    if (nhap.nguoi.length === 0) return setLoi("Sổ trên máy không có số đo nào đúng khuôn để đưa lên.");
    const kq = await tk.nhap(nhap.nguoi, may.ds, may.thu);
    if (!kq.ok) return setLoi(`${kq.loi} Sổ trên máy vẫn còn nguyên.`);
    dong();
    baoTin(`Đã đưa sổ trên máy vào tài khoản.${cauBoQua(nhap.boQua)}`);
  };
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border p-4 text-sm leading-[22px]">
      <h3 className="text-base font-bold">Đưa sổ trên máy này vào tài khoản</h3>
      <p>{demMay(may.ds)}. Người đã đưa lên trước đó không bị nhân đôi. Sổ trên máy vẫn được giữ nguyên.</p>
      <DanhSachTen ds={may.ds} ten={ten} dat={setTen} />
      {loi && (
        <p role="alert" className="font-semibold text-[var(--sr-danger,#a3262a)]">
          {loi}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={NUT_PHU} disabled={tk.dangLuu} onClick={dong}>
          Không đưa lên
        </button>
        <button type="button" className={NUT_CHINH} disabled={tk.dangLuu} onClick={() => void dua()}>
          {tk.dangLuu ? "Đang lưu…" : "Đưa lên"}
        </button>
      </div>
    </div>
  );
}

function LuaChon({ chon, bam, ten }: { chon: boolean; bam: () => void; ten: string }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="radio" name="dua-so-len" className="size-5 flex-none accent-[#620c8b]" checked={chon} onChange={bam} />
      {ten}
    </label>
  );
}

/** Xem lại tên trước khi đưa lên: tên trên máy có thể đang là họ tên đầy đủ. */
function DanhSachTen({ ds, ten, dat }: { ds: readonly NguoiCong[]; ten: Record<string, string>; dat: (t: Record<string, string>) => void }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <p>Nên dùng tên gọi ở nhà, không dùng họ tên đầy đủ. Ngày sinh chỉ đưa lên tháng và năm.</p>
      {ds.map((n) => {
        const gt = ten[n.id] ?? n.ten;
        return (
          <label key={n.id} className="flex flex-col gap-1 text-[13px] font-semibold">
            Tên gọi của {n.ten}
            <input className={O_CHON} value={gt} aria-invalid={!tenHopLe(gt)} onChange={(e) => dat({ ...ten, [n.id]: e.target.value })} />
            {!tenHopLe(gt) && <span className="font-normal text-[var(--sr-danger,#a3262a)]">{LOI_TEN}</span>}
          </label>
        );
      })}
    </div>
  );
}
