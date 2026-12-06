"use client";

/**
 * «Lưu vào tài khoản phụ huynh» — hành động PHỤ, đặt SAU kết quả và quà. Dùng nguyên luồng `/api/disc/luu` hiện hành.
 * Tên, vai trò, năm sinh ba/mẹ CHỈ được hỏi ở đây (đường lưu đòi), và chỉ nằm trong bộ nhớ trang — không vào kho nào.
 */
import { useRef, useState } from "react";
import { useKeoToiLoi } from "@/components/public/goc-gia-dinh/keo-toi-loi";
import type { LuuInput, PhanHoiLuu } from "@/lib/disc/luu";
import { VAI_TRO_PHU_HUYNH } from "@/lib/disc/ho-so";
import type { GoiDiaChi, GoiLuu } from "@/components/disc/api-client";
import { HO_SO_TRONG, NHAN_VAI_TRO, kiemTraHoSoNhap, nhanBacHoc, type HoSoHopLe, type HoSoNhap } from "@/components/disc/ho-so-form";
import { loiLuuHienThi } from "@/components/disc/loi-luu";
import { ManHoanThanh, type DuLieuLuu, type TrangThaiLuu } from "@/components/disc/man-hoan-thanh";
import { ManThanhCong } from "@/components/disc/man-thanh-cong";

export type BaiDeLuu = LuuInput["bai"] & object;

export function LuuTaiKhoan({
  con,
  bai,
  namNay,
  goiApi,
  layDiaChi,
  layKhoa,
  onDaLuu,
  onSuaBai,
  onLamLai,
}: {
  con: { namSinh: number; bacHoc: string };
  bai: BaiDeLuu;
  namNay: number;
  goiApi: GoiLuu;
  layDiaChi?: GoiDiaChi;
  /** Khoá idempotency: cùng một lượt bài phải cùng một khoá. */
  layKhoa: () => string;
  onDaLuu: () => void;
  onSuaBai: (ai: "phuHuynh" | "hocSinh") => void;
  onLamLai: () => void;
}) {
  const [mo, setMo] = useState(false);
  const [hoSo, setHoSo] = useState<HoSoNhap>({
    ...HO_SO_TRONG,
    hocSinh: { hoTen: "", namSinh: String(con.namSinh), bacHoc: con.bacHoc },
    xacNhanLech: true,
  });
  const [hopLe, setHopLe] = useState<HoSoHopLe | null>(null);
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [trangThai, setTrangThai] = useState<TrangThaiLuu>({ kieu: "nhap" });
  const [thanhCong, setThanhCong] = useState<Extract<PhanHoiLuu, { ok: true }> | null>(null);
  const dangGui = useRef(false);
  const formHoSo = useRef<HTMLFormElement>(null);
  // Chỗ sai ĐẦU TIÊN theo thứ tự trên màn: ô nhập mang `aria-invalid` đứng trước câu lỗi của nó; nhóm nút chỉ có câu lỗi.
  const keoLoiHoSo = useKeoToiLoi(() => formHoSo.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]'));

  const dat = (nhom: "phuHuynh" | "hocSinh", truong: string, v: string) => setHoSo((h) => ({ ...h, [nhom]: { ...h[nhom], [truong]: v } }));

  const tiep = (e: React.FormEvent) => {
    e.preventDefault();
    const k = kiemTraHoSoNhap(hoSo, namNay);
    if (!k.ok) {
      setLoi(k.loi);
      keoLoiHoSo();
      return;
    }
    setLoi({});
    setHopLe(k.hoSo);
  };

  const luu = async (d: DuLieuLuu) => {
    if (dangGui.current || !hopLe) return;
    dangGui.current = true;
    setTrangThai({ kieu: "dangLuu" });
    try {
      const body: LuuInput = {
        idempotencyKey: layKhoa(),
        soDienThoai: d.soDienThoai,
        email: d.email,
        dongY: { xuLyHoSo: true, tiepThi: d.tiepThi },
        diaChi: d.diaChi,
        phuHuynh: hopLe.phuHuynh,
        hocSinh: hopLe.hocSinh,
        bai,
      };
      const r = await goiApi(body);
      if (r.ok) {
        setThanhCong(r);
        setTrangThai({ kieu: "nhap" });
        onDaLuu();
      } else setTrangThai({ kieu: "loi", loi: loiLuuHienThi(r) });
    } catch {
      setTrangThai({ kieu: "loi", loi: loiLuuHienThi({ ok: false, loi: "MANG" }) });
    } finally {
      dangGui.current = false;
    }
  };

  const o = (khoa: string, nhan: string, gia: string, doi: (v: string) => void, them: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="dj-fld">
      <label htmlFor={`dv2-${khoa}`}>{nhan}</label>
      <input id={`dv2-${khoa}`} className={loi[khoa] ? "inp bad" : "inp"} value={gia} onChange={(e) => doi(e.target.value)} aria-invalid={loi[khoa] ? true : undefined} {...them} />
      {loi[khoa] ? (
        <p className="dj-err" role="alert">
          {loi[khoa]}
        </p>
      ) : null}
    </div>
  );

  if (thanhCong) {
    return (
      <div className="dv2-luu">
        <ManThanhCong thongBao={thanhCong.thongBao} maNhan={thanhCong.maNhan} onLamLai={onLamLai} />
      </div>
    );
  }
  if (!mo) {
    return (
      <div className="dv2-luu">
        <p className="dv2-nho">Muốn xem lại kết quả trên máy khác? Lưu vào tài khoản phụ huynh (cần số điện thoại). Không lưu thì quà vẫn là của ba mẹ.</p>
        <button type="button" className="btn btn-line" onClick={() => setMo(true)} data-testid="disc-v2-mo-luu">
          Lưu vào tài khoản phụ huynh
        </button>
      </div>
    );
  }
  if (!hopLe) {
    return (
      <form ref={formHoSo} className="dv2-luu dv2-form" onSubmit={tiep} noValidate data-testid="disc-v2-ho-so-luu">
        <h2 className="dv2-tieu-muc">Lưu cho ai?</h2>
        <p className="dv2-nho">Phần lưu tài khoản cần họ tên và năm sinh để ghi kết quả cho đúng người. Con: {nhanBacHoc(con.bacHoc)}, sinh năm {con.namSinh}.</p>
        <div className="dj-fld">
          <span className="lb" id="dv2-vai">
            Bạn là
          </span>
          <div className="dpicks" role="group" aria-labelledby="dv2-vai">
            {VAI_TRO_PHU_HUYNH.map((v) => (
              <button key={v} type="button" className={`dpick${hoSo.phuHuynh.vaiTro === v ? " on" : ""}`} aria-pressed={hoSo.phuHuynh.vaiTro === v} onClick={() => dat("phuHuynh", "vaiTro", v)}>
                {NHAN_VAI_TRO[v]}
              </button>
            ))}
          </div>
          {loi["phuHuynh.vaiTro"] ? (
            <p className="dj-err" role="alert">
              {loi["phuHuynh.vaiTro"]}
            </p>
          ) : null}
        </div>
        {o("phuHuynh.hoTen", "Họ và tên của bạn", hoSo.phuHuynh.hoTen, (v) => dat("phuHuynh", "hoTen", v), { autoComplete: "name", maxLength: 80 })}
        {o("phuHuynh.namSinh", "Năm sinh của bạn", hoSo.phuHuynh.namSinh, (v) => dat("phuHuynh", "namSinh", v.replace(/\D/g, "")), { inputMode: "numeric", maxLength: 4 })}
        {o("hocSinh.hoTen", "Họ và tên của con", hoSo.hocSinh.hoTen, (v) => dat("hocSinh", "hoTen", v), { autoComplete: "off", maxLength: 80 })}
        {loi["hocSinh.namSinh"] ? (
          <p className="dj-err" role="alert">
            {loi["hocSinh.namSinh"]}
          </p>
        ) : null}
        <div className="dv2-nut">
          <button type="button" className="dv2-link" onClick={() => setMo(false)}>
            Để sau
          </button>
          <button type="submit" className="btn btn-acc">
            Tiếp tục
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="dv2-luu">
      <ManHoanThanh
        tomTat={{ tenPhuHuynh: hopLe.phuHuynh.hoTen, vaiTro: NHAN_VAI_TRO[hopLe.phuHuynh.vaiTro], tenHocSinh: hopLe.hocSinh.hoTen, bacHoc: nhanBacHoc(hopLe.hocSinh.bacHoc) }}
        trangThai={trangThai}
        onLuu={luu}
        onSuaHoSo={() => setHopLe(null)}
        onSuaBai={onSuaBai}
        layDiaChi={layDiaChi}
        loiDan={{
          tieuDe: "Lưu vào tài khoản phụ huynh",
          than: "Kết quả ba mẹ vừa xem chưa được lưu ở máy chủ. Khi lưu, câu trả lời được gửi lại để chấm và lưu kết quả kèm thông tin dưới đây.",
        }}
        anNhoTrenMay
        keoToiLoiKhiHong
      />
    </div>
  );
}
