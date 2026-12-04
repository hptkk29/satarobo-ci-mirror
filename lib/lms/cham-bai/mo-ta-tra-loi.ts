import { traLoiSchema, type KhoiTraLoi, type TraLoi } from "./cham";
import { idMu } from "./chieu";
import { chuanHoaCau, type CauChuanHoa, type CauHoiGoc, type VungHinh } from "./chuan-hoa";
import { coNoiDungTraLoi, traLoiTuHang, type HangTraLoi } from "./cham-luot";

/**
 * Chữ cho NGƯỜI CHẤM đọc: câu trả lời và đáp án của BẢN ĐỀ CỦA LƯỢT, kể cả dạng cấu trúc (id mờ được dịch ngược bằng hạt của lượt).
 * THUẦN. Chỉ dùng sau cổng quyền chấm — có đáp án, tuyệt đối không gửi cho người làm bài.
 * Tệp và ảnh KHÔNG nằm trong chữ: chỉ nêu tên; đường mở do máy chủ ký riêng (`../cham-tay-lien-ket.ts`).
 */
const KHONG_CON = "(mục không còn trong đề của lượt)";
const phanTram = (x: number) => `${Math.round(x * 1000) / 10}%`;
const dong = (ds: readonly string[]) => ds.join("\n");

/** Tên một lựa chọn; lựa chọn chỉ có ảnh ⇒ nêu số thứ tự (ảnh mở bằng đường ký riêng). */
export const tenLuaChon = (cau: CauHoiGoc, id: string): string => {
  const ds = [...cau.choices].sort((a, b) => a.order - b.order);
  const i = ds.findIndex((x) => x.id === id);
  if (i < 0) return "(lựa chọn không còn trong đề của lượt)";
  return ds[i]!.text.trim() || `(lựa chọn ${i + 1}, chỉ có ảnh)`;
};

const bang = (hat: string, cauId: string, loai: string, ds: readonly string[]) => new Map(ds.map((ten, i) => [idMu(hat, cauId, loai, i), ten] as const));

function chuongTrinh(ten: ReadonlyMap<string, string>, ds: readonly KhoiTraLoi[], tien: string, lui: string): string[] {
  return ds.flatMap((k, i) => {
    const so = `${tien}${i + 1}`;
    return [`${lui}${so}. ${ten.get(k.khoiId) ?? KHONG_CON}`, ...chuongTrinh(ten, k.con ?? [], `${so}.`, `${lui}   `)];
  });
}

/** `null` = không dịch được (đề không chuẩn hoá được hoặc câu trả lời lệch dạng) ⇒ bên gọi in dạng thô. */
function moTaCauTruc(c: CauChuanHoa, tl: TraLoi, hat: string): string | null {
  const id = c.goc.id;
  if (c.dang === "dien_khuyet" && tl.dang === "dien_khuyet") return dong(tl.cho.map((x, i) => `Chỗ trống ${i + 1}: ${x.trim() ? x : "(để trống)"}`));
  if (c.dang === "ghep_cap" && tl.dang === "ghep_cap") {
    const t = bang(hat, id, "t", c.trai);
    const p = bang(hat, id, "p", c.phai);
    return dong(tl.cap.map((x) => `${t.get(x.traiId) ?? KHONG_CON} → ${p.get(x.phaiId) ?? KHONG_CON}`));
  }
  if (c.dang === "sap_xep" && tl.dang === "sap_xep") {
    const m = bang(hat, id, "m", c.muc);
    return dong(tl.thuTu.map((x, i) => `${i + 1}. ${m.get(x) ?? KHONG_CON}`));
  }
  if (c.dang === "phan_loai" && tl.dang === "phan_loai") {
    const the = bang(hat, id, "c", c.the.map((x) => x.noiDung));
    const nhom = bang(hat, id, "n", c.nhom.map((x) => x.ten));
    return dong(tl.gan.map((x) => `${the.get(x.theId) ?? KHONG_CON} → nhóm ${nhom.get(x.nhomId) ?? KHONG_CON}`));
  }
  if (c.dang === "sap_khoi_lenh" && tl.dang === "sap_khoi_lenh") return dong(chuongTrinh(new Map(c.hopKhoi.map((k) => [k.id, k.nhan] as const)), tl.chuongTrinh, "", ""));
  return null;
}

/** Hai dạng đọc được KHÔNG cần đề: điểm chạm trên ảnh, số đã nhập. */
function moTaKhongCanDe(tl: TraLoi): string | null {
  if (tl.dang === "chon_tren_hinh") return dong(tl.diem.map((d, i) => `Điểm chạm ${i + 1}: cách mép trái ${phanTram(d.x)}, cách mép trên ${phanTram(d.y)}`));
  if (tl.dang === "nhap_so") return `Số đã nhập: ${tl.giaTri} ${tl.donVi ?? ""}`.trim();
  return null;
}

export function moTaTraLoiChoNguoiCham(cau: CauHoiGoc, hang: HangTraLoi | null | undefined, hat: string, tenTep: ReadonlyMap<string, string>): string {
  if (!hang || !coNoiDungTraLoi(hang)) return "(không có câu trả lời)";
  const p = traLoiSchema.safeParse(hang.answerData);
  const tl = p.success ? p.data : traLoiTuHang(cau, hang);
  if (tl && (tl.dang === "ngan" || tl.dang === "tu_luan")) return tl.vanBan.trim() || "(chỉ có khoảng trắng)";
  if (tl?.dang === "nop_san_pham") return `Tệp đã nộp trên ứng dụng: ${tl.tepIds.map((x) => tenTep.get(x) ?? "(không rõ tên)").join(", ")}`;
  if (tl) {
    const c = chuanHoaCau(cau);
    const chu = moTaKhongCanDe(tl) ?? (c.ok ? moTaCauTruc(c.cau, tl, hat) : null);
    if (chu !== null) return chu;
  }
  if (hang.textAnswer) return hang.textAnswer;
  if (hang.selectedChoiceIds.length > 0) return `Đã chọn: ${hang.selectedChoiceIds.map((x) => tenLuaChon(cau, x)).join("; ")}`;
  return `Câu trả lời máy không dịch được: ${JSON.stringify(hang.answerData)}`;
}

const vung = (v: VungHinh, i: number): string => {
  if (v.loai === "tron") return `Vùng ${i + 1}: tròn, tâm cách mép trái ${phanTram(v.x)}, mép trên ${phanTram(v.y)}, bán kính ${phanTram(v.r)} chiều cao ảnh`;
  if (v.loai === "chu_nhat") return `Vùng ${i + 1}: chữ nhật, góc trên trái (${phanTram(v.x)}; ${phanTram(v.y)}), rộng ${phanTram(v.rong)}, cao ${phanTram(v.cao)}`;
  return `Vùng ${i + 1}: đa giác ${v.diem.map(([x, y]) => `(${phanTram(x)}; ${phanTram(y)})`).join(" ")}`;
};

/** Đáp án / hướng dẫn chấm của BẢN ĐỀ CỦA LƯỢT. `null` = đề không có đáp án để đối chiếu. */
export function moTaDapAnChoNguoiCham(cau: CauHoiGoc): string | null {
  const r = chuanHoaCau(cau);
  if (!r.ok) return cau.correctAnswer?.trim() || null;
  const c = r.cau;
  switch (c.dang) {
    case "chon_mot":
    case "chon_nhieu":
    case "dung_sai":
      return c.dungIds.map((x) => tenLuaChon(cau, x)).join("; ");
    case "ngan":
      return c.dapAn;
    case "tu_luan":
    case "nop_san_pham":
      return cau.correctAnswer?.trim() || null;
    case "dien_khuyet":
      return dong(c.chapNhan.map((ds, i) => `Chỗ trống ${i + 1}: ${ds.join(" hoặc ")}`));
    case "ghep_cap":
      return dong(c.trai.map((t, i) => `${t} → ${c.phai[i]!}`));
    case "sap_xep":
      return dong(c.muc.map((m, i) => `${i + 1}. ${m}`));
    case "phan_loai":
      return dong(c.the.map((t) => `${t.noiDung} → nhóm ${c.nhom.find((n) => n.id === t.nhomId)?.ten ?? KHONG_CON}`));
    case "chon_tren_hinh":
      return dong(c.vung.map(vung));
    case "nhap_so":
      return `${c.giaTri} ${c.donVi ?? ""}`.trim() + (c.saiSo ? ` (sai số ±${c.saiSo})` : "");
    case "sap_khoi_lenh":
      return `Chạy chương trình trên bản đồ ${c.banDo.hang}×${c.banDo.cot}: robot dừng đúng ô đích (hàng ${c.banDo.dich[0] + 1}, cột ${c.banDo.dich[1] + 1}), tối đa ${c.soKhoiToiDa} khối.`;
  }
}
