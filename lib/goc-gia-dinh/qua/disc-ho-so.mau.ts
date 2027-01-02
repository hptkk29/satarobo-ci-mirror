/**
 * KẾT QUẢ MẪU của từng DẠNG, chấm bằng ĐÚNG engine và đường chấm công khai đang chạy (không gõ tay kết quả).
 * Chỉ dùng cho test và cho script sinh hồ sơ nghiệm thu. Đáp án mẫu: trục «trội» chọn mức cao sau khi đảo chiều, trục khác chọn thấp.
 */
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaCongKhai, MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { engineThat } from "@/lib/disc/engine-that";

export const NAM_MAU = 2026;
/** Lớp 8 ⇒ bộ của con có thang 5 mức: đủ mịn để dựng dạng pha có thứ tự trội rõ (xu hướng nào đứng đầu). */
const CON = { namSinh: 2012, bacHoc: "8" } as const;

export const DANG_MAU = ["don-D", "don-I", "don-S", "don-C", "pha-DI", "pha-ID", "pha-SC", "deu", "chua-du"] as const;
export type DangMau = (typeof DANG_MAU)[number];
export const TEN_DANG: Readonly<Record<DangMau, string>> = {
  "don-D": "Một nhóm trội: D",
  "don-I": "Một nhóm trội: I",
  "don-S": "Một nhóm trội: S",
  "don-C": "Một nhóm trội: C",
  "pha-DI": "Pha, D đứng đầu rồi tới I",
  "pha-ID": "Pha, I đứng đầu rồi tới D",
  "pha-SC": "Pha, S đứng đầu rồi tới C",
  deu: "Phổ đều",
  "chua-du": "Bài của con chưa đủ để kết luận",
};

type Cau = { id: string; truc: MaNhom; dao: boolean };

/**
 * Hỏi CHÍNH hàm chấm xem mỗi câu thuộc trục nào, chiều nào (đổi một câu, xem điểm trục nào nhúc nhích): không đọc ngân hàng câu hỏi,
 * nên không mở thêm đường nào tới khoá chấm (lưới ENG-P09 giữ nguyên).
 */
export function doCau(maBoDe: string): { cau: Cau[]; max: number } {
  const bo = engineThat.layBoDe(maBoDe)!;
  const muc = bo.thang!.map((m) => m.gia);
  const max = Math.max(...muc);
  const thap = max === 5 ? 2 : 1; // mức thấp KHÔNG phải mức giữa (thang 3 mức: 2 là mức giữa ⇒ engine coi là trả lời phẳng)
  const nen = Object.fromEntries(bo.cauHoi.map((c) => [c.id, thap]));
  const cham = (tl: Record<string, number>) => {
    const r = engineThat.cham(maBoDe, tl);
    if (!r.ok) throw new Error(`dò câu ${maBoDe}: ${r.lyDo}`);
    return r.ketQua.diem;
  };
  const goc = cham(nen);
  const cau = bo.cauHoi.map(({ id }) => {
    const moi = cham({ ...nen, [id]: max });
    const truc = (["D", "I", "S", "C"] as const).find((t) => moi[t] !== goc[t]);
    if (!truc) throw new Error(`câu ${id} không đổi điểm trục nào`);
    return { id, truc, dao: moi[truc] < goc[truc] };
  });
  return { cau, max };
}

/** `muc(truc, thuTuCauTrongTruc)` = điểm SAU đảo chiều muốn có, trên thang 1..max. */
export function traLoi(maBoDe: string, muc: (truc: MaNhom, thu: number, max: number) => number): Record<string, number> {
  const { cau, max } = doCau(maBoDe);
  const dem: Partial<Record<MaNhom, number>> = {};
  return Object.fromEntries(
    cau.map((q) => {
      const thu = (dem[q.truc] = (dem[q.truc] ?? 0) + 1) - 1;
      const sau = muc(q.truc, thu, max);
      return [q.id, q.dao ? max + 1 - sau : sau];
    }),
  );
}

export function mucCua(dang: string): (truc: MaNhom, thu: number, max: number) => number {
  if (dang === "deu") return (_t, _i, max) => (max === 5 ? 4 : max);
  if (dang === "chua-du") return (_t, _i, max) => Math.ceil(max / 2);
  const [kieu, chu] = dang.split("-") as ["don" | "pha", string];
  const [nhat, nhi] = chu.split("") as [MaNhom, MaNhom | undefined];
  // Xu hướng đứng nhì thấp hơn đúng MỘT nấc ở một câu ⇒ vẫn trong ngưỡng pha, nhưng thứ tự đứng đầu rõ ràng.
  return (truc, thu, max) => (truc === nhat ? max : kieu === "pha" && truc === nhi ? (thu === 0 ? max - 1 : max) : max === 5 ? 2 : 1);
}

/**
 * Ba lứa tuổi ⇒ ba bộ đề của con (MN · TH · THCS). Đo thật: bộ TH (lớp 3, thang 3 mức) KHÔNG dựng được dạng pha bằng cách trả lời mẫu —
 * mọi mẫu pha ra «một nhóm trội». Test và hồ sơ nghiệm thu phải rẽ theo `loai` engine trả, không theo tên mẫu.
 */
export const LUA_MAU = [
  { ten: "mầm non (4 tuổi)", con: { namSinh: NAM_MAU - 4, bacHoc: "MN" } },
  { ten: "lớp 3 (9 tuổi)", con: { namSinh: NAM_MAU - 9, bacHoc: "3" } },
  { ten: "lớp 8 (14 tuổi)", con: CON },
] as const;
const NHOM = ["D", "I", "S", "C"] as const;
/** Bốn một-nhóm-trội, ĐỦ 12 thứ tự pha, phổ đều. */
export const DANG_QUET: readonly string[] = [...NHOM.map((a) => `don-${a}`), ...NHOM.flatMap((a) => NHOM.filter((b) => b !== a).map((b) => `pha-${a}${b}`)), "deu"];

export function ketQuaMau(dang: string, conMau: (typeof LUA_MAU)[number]["con"] = CON): KetQuaCongKhai {
  const ph = engineThat.chonBoDe({ vai: "PH", namSinh: NAM_MAU - 35, namNay: NAM_MAU })!;
  const hs = engineThat.chonBoDe({ vai: "HS", bacHoc: conMau.bacHoc, namSinh: conMau.namSinh, namNay: NAM_MAU })!;
  const kq = chamCongKhai(
    {
      con: conMau,
      bai: {
        phuHuynh: { maBoDe: ph.ma, traLoi: traLoi(ph.ma, mucCua("don-S")) },
        hocSinh: { maBoDe: hs.ma, traLoi: traLoi(hs.ma, mucCua(dang)) },
      },
    },
    engineThat,
    NAM_MAU,
  );
  if (!kq.ok) throw new Error(`chấm mẫu ${dang} hỏng: ${kq.loi}`);
  return kq.ketQua;
}
