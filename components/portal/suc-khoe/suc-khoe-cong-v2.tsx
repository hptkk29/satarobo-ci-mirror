"use client";
/**
 * «Sức khỏe cả nhà» khi cờ `SUC_KHOE_LUU_MAY_CHU_ENABLED` BẬT (Owner 27/12/2026): màn cũ + theo dõi qua các lần + nơi lưu + nhắc trên màn.
 * Cờ TẮT mà tài khoản còn sổ (`tamDung`): cùng màn nhưng chỉ xem, tải, xoá, rút; rút xong thì về màn cũ.
 * Chưa đồng ý ⇒ sổ vẫn chỉ trên máy, y như màn cũ. Đã đồng ý ⇒ mọi thao tác ghi vào tài khoản; sổ trên máy đứng yên.
 */
import { useEffect, useState } from "react";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import type { SoTaiKhoan } from "@/lib/suc-khoe/so-may-chu";
import { laTreEm } from "@/lib/suc-khoe/so-cong";
import { BoSungTrenMay } from "./bo-sung";
import { useSoTaiKhoan, type SoTaiKhoanHook } from "./dung-so-tai-khoan";
import { NUT_CHINH } from "./kieu";
import { layNhac, luuNhac, type NhacLich } from "./nhac-lich";
import { NoiLuu } from "./noi-luu";
import { banSaoTaiKhoan } from "./so-tren-may";
import { SuaThanhVien } from "./sua-thanh-vien";
import { KhungSucKhoe, SucKhoeCong } from "./suc-khoe-cong";
import { TheoDoi } from "./theo-doi";
import { ThemVaoSoGiaDinh } from "./them-vao-so-gia-dinh";
import { useSucKhoeCongVm, type NguoiNhaChung } from "./vm";

/** DB lỗi: nói rõ và không cho ghi, thay vì bày sổ trống hay sổ trên máy như thể đó là sổ trong tài khoản. */
export function SucKhoeCongLoi() {
  return (
    <section role="alert" className="flex flex-col items-start gap-3 rounded-[22px] border border-border bg-card text-foreground p-5">
      <h1 className="text-xl font-bold">Sức khỏe cả nhà</h1>
      <p className="text-sm leading-[22px]">Chưa mở được sổ sức khỏe. Dữ liệu không bị mất; ba mẹ tải lại trang sau ít phút nhé.</p>
      <button type="button" className={NUT_CHINH} onClick={() => window.location.reload()}>
        Tải lại
      </button>
    </section>
  );
}

/** Cờ tắt và chưa kiểm được «còn sổ trong tài khoản không»: vẫn cho dùng màn cũ, nhưng nói để người có sổ biết mà tải lại. */
export function SucKhoeCongChuaKiemDuoc({ nguoiNha = null }: { nguoiNha?: NguoiNhaChung }) {
  return (
    <>
      <p role="status" className="mb-4 rounded-2xl border border-border bg-card p-4 text-sm leading-[22px] text-foreground">
        Nếu trước đây ba mẹ đã lưu sổ trong tài khoản: lúc này chưa mở được phần đó, ba mẹ tải lại trang sau ít phút nhé. Sổ dưới đây là sổ trên máy này.
      </p>
      <SucKhoeCong nguoiNha={nguoiNha} />
    </>
  );
}

export function SucKhoeCongV2({ soBanDau, tamDung = false, nguoiNha = null }: { soBanDau: SoTaiKhoan; tamDung?: boolean; nguoiNha?: NguoiNhaChung }) {
  const tk = useSoTaiKhoan(soBanDau, tamDung);
  if (tamDung && !tk.trongTk)
    return (
      <>
        <p role="status" className="mb-4 rounded-2xl border border-border bg-card p-4 text-sm font-semibold text-foreground">
          Đã thôi lưu và xoá sổ trong tài khoản. Từ giờ sổ chỉ nằm trên máy này.
        </p>
        <SucKhoeCong nguoiNha={nguoiNha} />
      </>
    );
  return <SoCaNha tk={tk} nguoiNha={nguoiNha} />;
}

function SoCaNha({ tk, nguoiNha }: { tk: SoTaiKhoanHook; nguoiNha: NguoiNhaChung }) {
  const { trongTk, tamDung } = tk;
  const vm = useSucKhoeCongVm(trongTk ? tk : null, nguoiNha);
  const [nhac, setNhac] = useState<NhacLich | null>(null);
  const n = vm.nguoiDangXem;
  const mocMoi = vm.ds.flatMap((x) => x.ban.map((b) => b.ngay)).sort().at(-1) ?? null;

  useEffect(() => setNhac(layNhac()), []);
  // Đã bật nhắc thì mốc đi theo lần đo gần nhất trong sổ đang xem.
  useEffect(() => {
    if (!vm.daNap || !nhac || nhac.moc === mocMoi) return;
    const moi = { ...nhac, moc: mocMoi, hoanToi: null };
    luuNhac(moi);
    setNhac(moi);
  }, [vm.daNap, nhac, mocMoi]);
  const datNhac = (thang: NhacLich["thang"] | null) => {
    const moi = thang ? { thang, moc: mocMoi, hoanToi: null } : null;
    if (!luuNhac(moi)) return vm.baoTin("Trình duyệt này không cho lưu nên chưa đặt nhắc được.");
    setNhac(moi);
  };

  const taiBanSao = async () => {
    if (!trongTk) return vm.tq.saoLuu();
    // Đọc lại từ máy chủ để bản sao có cả phần vừa ghi ở máy khác.
    const kq = await tk.docLai();
    if (!kq.ok) return vm.baoTin(kq.loi);
    vm.taiTep(banSaoTaiKhoan(kq.so, tk.trenMay, { v: 1, ...vm.may.so }));
  };
  const xoa = async (viec: "xoa-do" | "xoa-khao-sat", id: string) => {
    if (!trongTk) return vm.xoaBan(id);
    const kq = await tk.xoa(viec, id);
    vm.baoTin(kq.ok ? "Đã xoá." : kq.loi);
  };
  const thanhVien = tk.so.nguoi.find((x) => x.id === n?.id);
  const khaoSat = !n
    ? []
    : trongTk
      ? (tk.so.nguoi.find((x) => x.id === n.id)?.khaoSat ?? [])
      : n.ks
        ? [{ id: "ks", ngay: n.ks.ngay, bo: laTreEm(n.ns) ? ("tre" as const) : ("lon" as const), docDuoc: true, tl: n.ks.tl }]
        : [];

  return (
    <KhungSucKhoe vm={vm} homNay={layHomNay()} conLai={[...vm.may.so.ds, ...tk.so.nguoi].map((x) => x.id)} thieuThongTin={trongTk && !!n && !tk.trenMay.boSung[n.id]} trongTaiKhoan={trongTk}>
      <div className="mx-auto mt-[22px] flex max-w-[1160px] flex-col gap-[22px]">
        {tamDung && (
          <p role="status" className="rounded-2xl bg-[var(--sr-tint-orange,#ffe3c4)] p-4 text-sm leading-[22px] text-foreground">
            <b>Đang tạm dừng lưu mới trong tài khoản.</b> Sổ đã lưu vẫn còn nguyên. Ba mẹ xem, tải bản sao, xoá từng lần hoặc thôi lưu được ở phần «Nơi lưu sổ» bên dưới.
          </p>
        )}
        {n && vm.daNap && trongTk && tk.thieuBoSung(n) && <BoSungTrenMay key={n.id} nguoi={n} luu={(b) => tk.luuBoSung(n.id, b)} />}
        <ThemVaoSoGiaDinh nguoi={n} nguoiNha={nguoiNha} baoTin={vm.baoTin} />
        {n && <TheoDoi nguoi={n} khaoSat={khaoSat} trongTaiKhoan={trongTk} dangLuu={tk.dangLuu} xoaDo={(id) => void xoa("xoa-do", id)} xoaKhaoSat={(id) => void xoa("xoa-khao-sat", id)} lamKhaoSat={tamDung ? null : () => vm.tq.lamKs()} suaNguoi={thanhVien && tk.hieuLuc ? <SuaThanhVien key={`${thanhVien.id}|${thanhVien.ten}|${thanhVien.thangSinh}`} nguoi={thanhVien} tk={tk} baoTin={vm.baoTin} /> : null} />}
        <NoiLuu tk={tk} may={{ ds: vm.may.so.ds, thu: vm.may.so.thu, xoa: vm.may.xoa }} baoTin={vm.baoTin} taiBanSao={() => void taiBanSao()} nhac={nhac} datNhac={datNhac} />
      </div>
    </KhungSucKhoe>
  );
}
