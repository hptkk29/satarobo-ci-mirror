"use client";
/**
 * Sổ sức khỏe trong TÀI KHOẢN ở phía trình duyệt: dữ liệu đầu do máy chủ dựng, mọi thao tác qua `POST /api/portal/suc-khoe/so` và màn chỉ đổi SAU khi máy chủ trả sổ mới.
 * Hỏng mạng ⇒ giữ nguyên màn, báo lỗi; gửi lại cùng nội dung dùng lại đúng mã chống trùng nên không nhân đôi.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { laTreEm, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { PHIEN_BAN_CAU_HOI, PHIEN_BAN_DONG_Y, gonTraLoi, type MaLoiSo, type NguoiNhap, type PhanHoiSo, type SoTaiKhoan, type TraLoi, type YeuCauSo } from "@/lib/suc-khoe/so-may-chu";
import { docTrenMay, KHOA_BO_SUNG, noiBoSung, thanhNguoiCong, TREN_MAY_TRONG, type BoSung, type TrenMay } from "../so-tren-may";

const LOI: Readonly<Record<MaLoiSo, string>> = {
  CHUA_DANG_NHAP: "Phiên đăng nhập đã hết hạn. Ba mẹ đăng nhập lại rồi thử lại nhé.",
  DU_LIEU_SAI: "Có ô chưa hợp lệ nên chưa lưu. Ba mẹ xem lại tên gọi, ngày và số đo nhé.",
  QUA_NHIEU_LAN: "Thao tác hơi nhanh. Ba mẹ chờ ít phút rồi thử lại nhé.",
  CHUA_DONG_Y: "Tài khoản chưa có đồng ý lưu còn hiệu lực nên chưa lưu. Ba mẹ tải lại trang để xem lại phần đồng ý nhé.",
  KHONG_THAY: "Thành viên này không còn trong sổ. Ba mẹ tải lại trang nhé.",
  DAY_NGUOI: "Sổ trong tài khoản đã đủ 6 người. Ba mẹ xoá bớt một người trước nhé.",
  DAY_LAN: "Thành viên này đã đủ số lần lưu tối đa. Ba mẹ xoá bớt lần cũ rồi lưu lại nhé.",
  CON_MOT_LAN: "Đây là lần đo cuối cùng. Muốn xoá hết, ba mẹ xoá người này khỏi sổ.",
  THANG_SINH_SAI: "Tháng sinh mới không khớp với lịch sử đã lưu: có lần đo trước tháng sinh, hoặc khảo sát làm bằng bộ câu của nhóm tuổi khác. Ba mẹ kiểm tra lại tháng sinh, hoặc xoá lần đó trước nhé.",
  CHUA_LUU_DUOC: "Chưa kết nối được với tài khoản nên chưa thay đổi gì. Ba mẹ kiểm tra mạng rồi bấm lại nhé.",
};

/** 404 rỗng: cờ lưu đã tắt trong lúc trang đang mở, hoặc phiên đã hết lúc cờ tắt. */
const LOI_TAM_DUNG = "Chưa thực hiện được vì việc lưu mới đang tạm dừng hoặc phiên đăng nhập đã hết. Ba mẹ tải lại trang nhé.";
export const CAU_TAM_DUNG = "Sata Robo đang tạm dừng lưu mới trong tài khoản nên chưa thêm được. Ba mẹ vẫn xem, tải bản sao và xoá được.";

function maMoi(): string {
  const c = globalThis.crypto;
  if (typeof c.randomUUID === "function") return c.randomUUID();
  return Array.from(c.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type LanDoMoi = { ngay: string; cao: number; nang: number };
type KetQua = { ok: true; so: SoTaiKhoan } | { ok: false; loi: string };

export function useSoTaiKhoan(dau: SoTaiKhoan, tamDung = false) {
  const [so, setSo] = useState(dau);
  const [dangLuu, setDangLuu] = useState(false);
  const [trenMay, setTrenMay] = useState<TrenMay>(TREN_MAY_TRONG);
  const [daNap, setDaNap] = useState(false);
  const dangGui = useRef(false);
  const maCu = useRef(new Map<string, string>());

  useEffect(() => {
    try {
      setTrenMay(docTrenMay(window.localStorage.getItem(KHOA_BO_SUNG)));
    } catch {
      /* không có localStorage: bổ sung chỉ sống trong phiên */
    }
    setDaNap(true);
  }, []);
  /** Đang dùng sổ trong tài khoản. Còn dữ liệu mà không còn đồng ý thì vẫn phải bày ra để xoá được. */
  const trongTk = so.dongY !== null || so.nguoi.length > 0;
  useEffect(() => {
    if (!daNap) return;
    try {
      if (trongTk) window.localStorage.setItem(KHOA_BO_SUNG, JSON.stringify(trenMay));
      else window.localStorage.removeItem(KHOA_BO_SUNG);
    } catch {
      /* chế độ riêng tư / hết dung lượng */
    }
  }, [daNap, trenMay, trongTk]);

  const gui = useCallback(async (yc: YeuCauSo): Promise<KetQua> => {
    if (dangGui.current) return { ok: false, loi: "Đang lưu thao tác trước, ba mẹ chờ một chút nhé." };
    dangGui.current = true;
    setDangLuu(true);
    let cau = LOI.CHUA_LUU_DUOC;
    try {
      const res = await fetch("/api/portal/suc-khoe/so", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(yc), cache: "no-store" });
      const j = (await res.json().catch(() => null)) as PhanHoiSo | null;
      if (j?.ok) {
        setSo(j.so);
        return j;
      }
      if (j) cau = LOI[j.loi];
      else if (res.status === 404) cau = LOI_TAM_DUNG;
    } catch {
      /* mất mạng: giữ nguyên màn */
    } finally {
      dangGui.current = false;
      setDangLuu(false);
    }
    return { ok: false, loi: cau };
  }, []);

  /** Gửi lệnh thêm với mã chống trùng gắn vào NỘI DUNG: cùng nội dung gửi lại sau khi hỏng ⇒ cùng mã; đã lưu xong hoặc sửa nội dung ⇒ mã mới. */
  const guiThem = async (noiDung: unknown, dung: (khoa: string) => YeuCauSo): Promise<{ kq: KetQua; khoa: string }> => {
    const k = JSON.stringify(noiDung);
    const khoa = maCu.current.get(k) ?? maMoi();
    maCu.current.set(k, khoa);
    const kq = await gui(dung(khoa));
    if (kq.ok) maCu.current.delete(k);
    return { kq, khoa };
  };

  const ds = useMemo(() => so.nguoi.map((n) => thanhNguoiCong(n, trenMay.boSung[n.id])), [so, trenMay.boSung]);
  const luuBoSung = (id: string, bs: BoSung) => setTrenMay((t) => ({ ...t, boSung: { ...t.boSung, [id]: bs } }));

  return {
    so,
    ds,
    dangLuu,
    trenMay,
    /** Đã bật và đồng ý ĐÚNG văn bản hiện hành. */
    hieuLuc: !tamDung && so.dongY?.phienBan === PHIEN_BAN_DONG_Y,
    trongTk,
    /** Cờ lưu đang tắt: chỉ xem, tải, xoá, rút. */
    tamDung,
    /** Người lớn mà máy này chưa biết thai kỳ / bệnh nền / giới tính ⇒ màn không phân loại BMI, không ước tính năng lượng. */
    thieuBoSung: (n: NguoiCong) => !laTreEm(n.ns) && !trenMay.boSung[n.id],
    luuBoSung,
    datThu: (id: string, tick: boolean[]) => setTrenMay((t) => ({ ...t, thu: { ...t.thu, [id]: tick } })),
    themNguoi: async (p: { ten: string; thangSinh: string; do: LanDoMoi }, bs: BoSung): Promise<{ ok: true; id: string } | { ok: false; loi: string }> => {
      const { kq, khoa } = await guiThem(["nguoi", p], (khoa) => ({ viec: "them-nguoi", khoa, ten: p.ten, thangSinh: p.thangSinh, lanDo: { khoa: "dau", ...p.do } }));
      if (!kq.ok) return kq;
      const id = kq.so.nguoi.find((n) => n.khoa === khoa)?.id ?? "";
      luuBoSung(id, bs);
      return { ok: true, id };
    },
    themDo: async (nguoiId: string, d: LanDoMoi) => (await guiThem(["do", nguoiId, d], (khoa) => ({ viec: "them-do", nguoiId, lanDo: { khoa, ...d } }))).kq,
    themKhaoSat: async (n: NguoiCong, tl: TraLoi) => {
      const noi = { ngay: layHomNay(), bo: laTreEm(n.ns) ? ("tre" as const) : ("lon" as const), tl: gonTraLoi(tl) };
      return (await guiThem(["ks", n.id, noi], (khoa) => ({ viec: "them-khao-sat", nguoiId: n.id, khaoSat: { khoa, phienBan: PHIEN_BAN_CAU_HOI, ...noi } }))).kq;
    },
    suaNguoi: (id: string, ten: string, thangSinh: string) => gui({ viec: "sua-nguoi", id, ten, thangSinh }),
    xoa: (viec: "xoa-do" | "xoa-khao-sat" | "xoa-nguoi", id: string) => gui({ viec, id }),
    bat: async (nhap: NguoiNhap[] | null, tuMay: readonly NguoiCong[], thu: Record<string, boolean[]>) => {
      const kq = await gui({ viec: "bat", dongY: true, phienBan: PHIEN_BAN_DONG_Y, nhap: nhap?.length ? nhap : null });
      if (kq.ok && nhap) setTrenMay((t) => noiBoSung(t, tuMay, thu, kq.so));
      return kq;
    },
    nhap: async (nhap: NguoiNhap[], tuMay: readonly NguoiCong[], thu: Record<string, boolean[]>) => {
      const kq = await gui({ viec: "nhap", nhap });
      if (kq.ok) setTrenMay((t) => noiBoSung(t, tuMay, thu, kq.so));
      return kq;
    },
    /** Rút đồng ý / xoá hết: phần bổ sung trên máy cũng bỏ theo. */
    xoaHet: async (rut: boolean) => {
      const kq = await gui({ viec: rut ? "rut" : "xoa-het" });
      if (kq.ok) setTrenMay(TREN_MAY_TRONG);
      return kq;
    },
    docLai: () => gui({ viec: "doc" }),
  };
}
export type SoTaiKhoanHook = ReturnType<typeof useSoTaiKhoan>;
