"use client";
/**
 * Màn «Sức khỏe» của cổng phụ huynh, bốn khu theo thiết kế duyệt 30/12/2026: Báo cáo · Số đo · Thay đổi · Hồ sơ và lưu trữ.
 * Một khảo sát, một báo cáo cho mỗi người. Nằm TRONG vỏ cổng (menu bên / thanh tab do layout dựng); chuyển khu bằng trạng thái, không route con.
 * `SucKhoeCong` = sổ chỉ trên máy. Sổ trong tài khoản: `suc-khoe-cong-v2.tsx`, cùng khung này.
 */
import { useState, type ReactNode } from "react";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { laTreEm, ngayHienThi, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import type { LanBaoCaoTk, LanKhaoSat } from "@/lib/suc-khoe/so-may-chu";
import { BaoCaoCaNhan } from "./bao-cao-ca-nhan";
import { useBaoCao } from "./dung-bao-cao";
import { useNhac, type NhacHook } from "./dung-nhac";
import type { SoTaiKhoanHook } from "./dung-so-tai-khoan";
import { FormSoDo } from "./form-so-do";
import { DauHieu, GoiYChung, LoiNhan } from "./goi-y-chung";
import { HoSo } from "./ho-so";
import { NUT_CHINH, NUT_PHU, NUT_VIEN } from "./kieu";
import { LuuBaoCao } from "./luu-bao-cao";
import { NoiLuu } from "./noi-luu";
import { SoDo } from "./so-do";
import { SuaTrenMay } from "./sua-thanh-vien";
import { ThayDoi } from "./thay-doi";
import { ThemVaoSoGiaDinh } from "./them-vao-so-gia-dinh";
import { useSucKhoeCongVm, type Khu, type NguoiNhaChung } from "./vm";

type Vm = ReturnType<typeof useSucKhoeCongVm>;
const KHONG_BAO_CAO: readonly LanBaoCaoTk[] = [];

/** Khảo sát cũ trong sổ trên máy (tối đa một lần), cùng hình dạng với sổ tài khoản để xem lại. */
export const khaoSatTrenMay = (n: NguoiCong | null): LanKhaoSat[] => (n?.ks ? [{ id: "ks", ngay: n.ks.ngay, bo: laTreEm(n.ns) ? "tre" : "lon", docDuoc: true, tl: n.ks.tl }] : []);

export function SucKhoeCong({ nguoiNha = null, giuHet = false }: { nguoiNha?: NguoiNhaChung; /** Chưa kiểm được sổ trong tài khoản ⇒ không dọn câu trả lời của ai. */ giuHet?: boolean }) {
  const vm = useSucKhoeCongVm(null, nguoiNha);
  const nhac = useNhac(vm);
  const n = vm.nguoiDangXem;
  return (
    <KhungSucKhoe
      vm={vm}
      nhac={nhac}
      homNay={layHomNay()}
      conLai={giuHet ? null : vm.ds.map((x) => x.id)}
      khaoSat={khaoSatTrenMay(n)}
      suaNguoi={n && <SuaTrenMay key={`${n.id}|${n.ten}`} nguoi={n} luu={(p) => vm.may.suaNguoi(n.id, p)} />}
      noiLuu={() => (
        <>
          <ThemVaoSoGiaDinh nguoi={n} nguoiNha={nguoiNha} baoTin={vm.baoTin} />
          <NoiLuu tk={null} may={{ ds: vm.may.so.ds, thu: vm.may.so.thu, xoa: vm.may.xoa }} baoTin={vm.baoTin} taiBanSao={vm.tq.saoLuu} nhac={nhac.nhac} datNhac={nhac.datNhac} />
        </>
      )}
    />
  );
}

const KHU: readonly (readonly [Khu, string])[] = [
  ["bao-cao", "Báo cáo"],
  ["so-do", "Số đo"],
  ["thay-doi", "Thay đổi"],
  ["ho-so", "Hồ sơ và lưu trữ"],
];

export function KhungSucKhoe({
  vm,
  nhac,
  homNay,
  idMay,
  conLai,
  tk = null,
  thieuThongTin = false,
  baoCaoTk = KHONG_BAO_CAO,
  khaoSat,
  xoaKhaoSat = null,
  bang = null,
  boSung = null,
  suaNguoi,
  noiLuu,
}: {
  vm: Vm;
  nhac: NhacHook;
  homNay: string;
  /** Id của người đang xem ở sổ trên máy (đã đưa lên tài khoản từ máy này). */
  idMay?: string;
  /** Mọi id còn trong sổ (máy này và tài khoản): câu trả lời báo cáo của id khác thì dọn. */
  conLai: readonly string[] | null;
  /** `null` = cờ lưu tắt, chỉ có sổ trên máy. */
  tk?: SoTaiKhoanHook | null;
  /** Máy này chưa có bệnh nền của người đang xem. */
  thieuThongTin?: boolean;
  baoCaoTk?: readonly LanBaoCaoTk[];
  khaoSat: readonly LanKhaoSat[];
  xoaKhaoSat?: ((id: string) => void) | null;
  /** Thông báo đầu màn. */
  bang?: ReactNode;
  /** Khối hỏi bổ sung cho người lớn trên máy mới. */
  boSung?: ReactNode;
  suaNguoi: ReactNode;
  /** Khối «Nơi lưu sổ»; `moSan` = mở thẳng văn bản đồng ý. */
  noiLuu: (moSan: boolean) => ReactNode;
}) {
  const n = vm.nguoiDangXem;
  const { khu, tq } = vm;
  const h = useBaoCao({ nguoi: n, idMay, conLai, daNap: vm.daNap, thieuThongTin, homNay, baoCaoTk });
  const [moDongY, setMoDongY] = useState(false);
  const toiKhu = (k: Khu) => {
    setMoDongY(false);
    vm.setKhu(k);
  };
  const xemDongY = () => {
    setMoDongY(true);
    vm.setKhu("ho-so");
    window.setTimeout(() => document.getElementById("noi-luu-sk")?.scrollIntoView({ block: "start", behavior: "smooth" }), 60);
  };
  const tamDung = tk?.trongTk === true && tk.tamDung;
  const themSoDo = tamDung ? null : tq.moForm;
  const capNhat = () => {
    toiKhu("bao-cao");
    h.moChonMuc(true);
  };
  // Ở khu «Hồ sơ và lưu trữ» văn bản đồng ý nằm ngay khối dưới, không đặt thêm nút dẫn tới.
  const luuBaoCao = n && <LuuBaoCao nguoi={n} h={h} tk={tk} xemDongY={khu === "ho-so" ? null : xemDongY} baoTin={vm.baoTin} />;

  return (
    <div id="dau-sk" className="mx-auto flex w-full max-w-[1160px] scroll-mt-24 flex-col gap-4 text-foreground">
      {bang}
      <header>
        <h1 className="m-0 text-[28px] font-extrabold leading-9">{n ? `Sức khỏe của ${n.ten}` : "Sức khỏe cả nhà"}</h1>
        <p className="text-[15px] leading-[23px] text-[var(--sr-ink-muted)]">{h.sanSang && h.daTraLoi > 0 ? `Báo cáo mới nhất ${ngayHienThi(h.ngayMoi)}. ` : ""}Mỗi người một sổ riêng.</p>
      </header>

      {nhac.denHan && n && (
        <section aria-label="Đến lịch đo lại" className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-4">
          <p className="min-w-0 flex-[1_1_220px] text-sm leading-[22px]">
            <b>Đến lịch đo lại.</b> Ba mẹ đã đặt nhắc {nhac.nhac?.thang} tháng một lần trên máy này.
          </p>
          {themSoDo && (
            <button type="button" className={NUT_CHINH} onClick={themSoDo}>
              Đo hôm nay
            </button>
          )}
          <button type="button" className={NUT_PHU} onClick={nhac.hoan}>
            Để tuần sau
          </button>
        </section>
      )}

      {n && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Chọn thành viên" className="flex flex-wrap gap-2">
            {tq.nguoi.map((x) => (
              <button key={x.id} type="button" aria-pressed={x.on} onClick={x.bam} className={`min-h-11 rounded-full border px-4 py-1.5 text-[15px] font-semibold leading-5 ${x.on ? "border-[var(--sr-purple,#620c8b)] bg-[var(--sr-purple,#620c8b)] text-white" : "border-border bg-card"}`}>
                {x.ten} <span className="text-[13px] font-normal">{x.tuoi}</span>
              </button>
            ))}
            <button type="button" onClick={tq.themNguoi} className="min-h-11 rounded-full border border-dashed border-border px-4 text-[15px] font-semibold text-[var(--sr-purple-text,#620c8b)]">
              Thêm người
            </button>
          </div>
          {h.daTraLoi > 0 && (
            <button type="button" className={NUT_VIEN} onClick={capNhat}>
              Cập nhật báo cáo
            </button>
          )}
        </div>
      )}

      {n && (
        <nav aria-label="Mục sức khỏe" className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--sr-tint-purple,#f3eaf8)] p-1 sm:grid-cols-4">
          {KHU.map(([k, ten]) => (
            <button key={k} type="button" aria-current={k === khu ? "page" : undefined} onClick={() => toiKhu(k)} className={`min-h-11 rounded-xl px-2 text-[15px] leading-5 ${k === khu ? "bg-card font-bold" : "font-semibold text-[var(--sr-ink-muted)]"}`}>
              {ten}
            </button>
          ))}
        </nav>
      )}

      {tq.coForm && (
        <FormSoDo
          key={tq.lanMoForm}
          goiY={tq.goiYNguoiNha}
          taiKhoan={tq.trenTaiKhoan ? { dangLuu: tq.dangLuu, ngaySinhTuThang: tq.ngaySinhTuThang } : null}
          form={tq.form}
          dsNguoi={tq.dsChonNguoi}
          homNay={homNay}
          conCho={tq.conCho}
          capNhat={tq.capNhatForm}
          chonNguoi={tq.chonNguoiForm}
          luu={() => void tq.luuForm()}
          dong={tq.dongForm}
        />
      )}

      {(khu === "bao-cao" || !n) && (
        <>
          {vm.daNap && <DauHieu ds={tq.dauHieu} />}
          <BaoCaoCaNhan nguoi={n} h={h} themNguoi={tq.themNguoi} themSoDo={themSoDo} noiLuu={luuBaoCao} them={n && <GoiYChung ten={n.ten} vm={tq} />} />
        </>
      )}
      {n && khu === "so-do" && (
        <>
          {boSung}
          <SoDo key={`do-${n.id}`} nguoi={n} ct={tq.ct} trongTaiKhoan={tq.trenTaiKhoan} dangLuu={tq.dangLuu} xoaDo={vm.xoaBan} themSoDo={themSoDo} />
        </>
      )}
      {n && khu === "thay-doi" && h.sanSang && (
        <ThayDoi
          key={n.id}
          nguoi={n}
          h={{ ...h, moLai: (id) => (toiKhu("bao-cao"), h.moLai(id)) }}
          khaoSat={khaoSat}
          dangLuu={tq.dangLuu}
          xoaKhaoSat={xoaKhaoSat}
          xoaLan={(l) => {
            if (l.noi === "may") {
              h.xoaLanMay(l.ngay);
              return vm.baoTin("Đã xoá báo cáo.");
            }
            void tk?.xoa("xoa-bao-cao", l.id).then((kq) => vm.baoTin(kq.ok ? "Đã xoá báo cáo." : kq.loi));
          }}
        />
      )}
      {n && khu === "ho-so" && h.sanSang && (
        <>
          <HoSo
            nguoi={n}
            h={{ ...h, moChonMuc: (mo) => (toiKhu("bao-cao"), h.moChonMuc(mo)) }}
            suaNguoi={suaNguoi}
            dangLuu={tq.dangLuu}
            xoa={{ mo: tq.coXoa, dat: (mo) => (mo ? tq.moXoa() : tq.huyXoa()), lam: tq.xoaThat }}
          />
          {luuBaoCao}
        </>
      )}
      {vm.daNap && (khu === "ho-so" || !n) && <div key={String(moDongY)} className="flex flex-col gap-4">{noiLuu(moDongY)}</div>}

      <LoiNhan toiDaNguoi={tq.toiDaNguoi} toiDaBan={tq.toiDaBan} />
      {vm.coToast && (
        <div role="status" aria-live="polite" className="fixed bottom-[104px] left-1/2 z-50 box-border w-max max-w-[min(92vw,420px)] -translate-x-1/2 rounded-[14px] bg-[#241133] px-4 py-3 text-sm leading-5 text-white shadow-lg">
          {vm.toast}
        </div>
      )}
    </div>
  );
}
