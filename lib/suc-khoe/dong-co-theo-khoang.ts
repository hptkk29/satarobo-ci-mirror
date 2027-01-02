/**
 * ĐỘNG CƠ «Sức khỏe cả nhà» BỌC theo KHOẢNG TUỔI cho người CHỈ biết LỚP (L5-F → đợt 2). Dùng chung cho Sổ gia đình (`components/public/suc-khoe/vm.ts`)
 * và 6 công cụ nhỏ (`lib/suc-khoe/cong-cu/adapter.ts`) — MỘT nơi, không viết song song. Động cơ gốc `dong-co-goc.ts` KHÔNG sửa (test vàng).
 *
 * Người có `nsUocTinh` (ngày sinh là ƯỚC TÍNH từ lớp) kèm `nsTu`/`nsDen` (khoảng ngày sinh có thể):
 *  · khoảng «CHẮC» (không biên nhóm/ngưỡng nào giữa hai đầu) ⇒ động cơ chạy như thường; thẻ ngủ ghi «(ước tính theo lớp)»;
 *  · khoảng «MƠ HỒ» ⇒ nhóm TRẺ nhất cho bộ câu hỏi + GỘP câu cảnh báo (nguy hiểm/tinh thần/thuốc lá) của mọi nhóm trẻ em khả dĩ; thẻ theo ngưỡng tuổi
 *    (ngủ/vận động/màn hình) KHÔNG kết luận: «Chưa đủ chắc chắn theo lớp…»; cờ «thiếu/nhiều» tắt nên không kích hoạt câu đào sâu theo ngưỡng.
 * Người KHÔNG có `nsUocTinh` đi thẳng vào động cơ gốc (hành vi cũ giữ nguyên).
 */
import * as Dong from "./dong-co-goc";
import { CAU_CHUA_CHAC, LV_GOP_CAU, LV_NGUONG_TUOI, nsChoNhom, phanTichUocTinh, type PhanTichUocTinh } from "./khoang-tuoi";

type NhomTuoi = "u5" | "c6" | "c12" | "nl" | "gia";
export type NguoiKhoang = { ns: string; nsUocTinh?: boolean; nsTu?: string; nsDen?: string };
type Dong2 = readonly (readonly [string, string])[];
type TheMin = { lv: string; muc: string; soLieu: string; dong: Dong2 };
type TlMin = Record<string, string | number>;

/** Phần động cơ gốc mà lớp bọc cần (cùng chữ ký với `dong-co-goc.ts`). */
type MayGoc = {
  layHomNay: () => string;
  LV: readonly { id: string }[];
  LOI: readonly { id: string }[];
  DS: readonly unknown[];
  ngCtx: (ng: never, a: never) => object;
  cauCuaLv: (lv: string, ng: never, a: never) => { id: string }[];
  daoSau: (lv: string, ng: never, a: never) => { id: string }[];
  manHinh: (ng: never, a: never) => string[];
  ketQua: (ng: never, a: never) => { the: readonly TheMin[]; coDo: boolean; hoTro: boolean; c: object };
  nhomTuoi: (ns: string) => NhomTuoi | null;
  nhanTl: (it: never, v: unknown) => string;
};

const NHOM_TRE_EM: readonly NhomTuoi[] = ["u5", "c6", "c12"];
const NANG: Record<string, number> = { chua: 0, on: 1, cy: 2, gap: 3 };

/** Bọc động cơ `goc` (mặc định: động cơ thật). Trả về 6 hàm cùng chữ ký + `nhomNguoi`; kiểu tham số/giá trị lấy theo `goc` của nơi gọi (ép kiểu ở đó). */
export function boDongTheoKhoang(goc: unknown = Dong) {
  const G = goc as MayGoc;
  type Ng = NguoiKhoang & Record<string, unknown>;
  const phanTich = (ng: NguoiKhoang): PhanTichUocTinh | null => (ng.nsUocTinh ? phanTichUocTinh(ng, G.layHomNay()) : null);
  const moHo = (ng: NguoiKhoang): PhanTichUocTinh | null => {
    const pt = phanTich(ng);
    return pt && !pt.chac ? pt : null;
  };
  const ngTre = (ng: Ng, pt: PhanTichUocTinh): Ng => ({ ...ng, ns: pt.nsTre });
  /** Người «đại diện» cho từng nhóm trẻ em khả dĩ — để gộp câu cảnh báo (id khác nhau giữa nhóm nên không trùng). */
  const ngCacNhom = (ng: Ng, pt: PhanTichUocTinh): Ng[] =>
    pt.nhoms.filter((g) => NHOM_TRE_EM.includes(g)).map((g) => ({ ...ng, ns: g === pt.nhomAnToan ? pt.nsTre : nsChoNhom(pt, g, G.layHomNay()) }));

  const cauCuaLv = (lv: string, ng: Ng, a: TlMin) => {
    const pt = moHo(ng);
    const goiGoc = (n: Ng) => G.cauCuaLv(lv, n as never, a as never);
    if (!pt) return goiGoc(ng);
    if (!LV_GOP_CAU.includes(lv)) return goiGoc(ngTre(ng, pt));
    const ids = new Set(ngCacNhom(ng, pt).flatMap((n) => goiGoc(n).map((c) => c.id)));
    return G.LOI.filter((c) => ids.has(c.id));
  };

  return {
    ngCtx: (ng: Ng, a: TlMin) => {
      const pt = moHo(ng);
      if (!pt) return G.ngCtx(ng as never, a as never);
      // Không suy ngưỡng theo tuổi khi chưa chắc nhóm/ngưỡng: ba cờ «thiếu/nhiều» tắt, nên không kích hoạt câu đào sâu theo ngưỡng.
      return { ...G.ngCtx(ngTre(ng, pt) as never, a as never), nguThieu: false, vdThieu: false, mhNhieu: false, moHo: true };
    },
    cauCuaLv,
    manHinh: (ng: Ng, a: TlMin): string[] => (moHo(ng) ? G.LV.filter((lv) => cauCuaLv(lv.id, ng, a).length > 0).map((lv) => lv.id) : G.manHinh(ng as never, a as never)),
    daoSau: (lv: string, ng: Ng, a: TlMin) => {
      const pt = moHo(ng);
      if (!pt) return G.daoSau(lv, ng as never, a as never);
      if (lv !== "tt") return G.daoSau(lv, ngTre(ng, pt) as never, a as never);
      const ids = new Set(ngCacNhom(ng, pt).flatMap((n) => G.daoSau(lv, n as never, a as never).map((d) => d.id)));
      return G.DS.filter((d) => ids.has((d as { id: string }).id));
    },
    ketQua: (ng: Ng, a: TlMin) => {
      const pt = phanTich(ng);
      if (!pt) return G.ketQua(ng as never, a as never);
      if (pt.chac) {
        const r = G.ketQua(ng as never, a as never);
        // «Khuyến nghị cho tuổi này» dựa trên tuổi ƯỚC TÍNH ⇒ nói thật.
        return {
          ...r,
          the: r.the.map((t) =>
            t.lv === "ngu" ? { ...t, dong: t.dong.map((d, i): readonly [string, string] => (i === 0 ? [d[0].replace("Khuyến nghị cho tuổi này:", "Khuyến nghị cho tuổi này (ước tính theo lớp):"), d[1]] : d)) } : t
          ),
        };
      }
      const r = G.ketQua(ngTre(ng, pt) as never, a as never);
      // N-1: khoảng mơ hồ c6/c12 hỏi CẢ tt6 lẫn PHQ/GAD, nhưng động cơ gốc chỉ đọc MỘT nhánh (PHQ/WHO-5 thắng tt6) ⇒ xét thêm nhánh tt6 (bỏ khoá PHQ/GAD/WHO-5),
      // lấy mức NẶNG hơn; nhánh nào kích hoạt hỗ trợ ⇒ hoTro = true. Đợt 2: câu của nhánh tt6 chỉ thêm khi nó KHÔNG «ổn» (tránh hai câu ngược nhau trên một thẻ),
      // và dòng tóm tắt nói rõ câu tt6 đã được xét.
      let kq = r;
      if (a.tt6 != null && r.the.some((t) => t.lv === "tt") && ((a.p1 != null && a.p2 != null) || ["w1", "w2", "w3", "w4", "w5"].every((k) => a[k] != null))) {
        const aTt6 = Object.fromEntries(Object.entries(a).filter(([k]) => !["w1", "w2", "w3", "w4", "w5", "p1", "p2", "g1", "g2"].includes(k)));
        const r6 = G.ketQua(ngTre(ng, pt) as never, aTt6 as never);
        const the6 = r6.the.find((t) => t.lv === "tt");
        if (the6) {
          const nhanTt6 = G.nhanTl(G.LOI.find((x) => x.id === "tt6") as never, a.tt6);
          kq = {
            ...r,
            hoTro: r.hoTro || r6.hoTro,
            the: r.the.map((t): TheMin => {
              if (t.lv !== "tt") return t;
              const muc = (NANG[the6.muc] ?? 0) > (NANG[t.muc] ?? 0) ? the6.muc : t.muc;
              return {
                ...t,
                muc,
                soLieu: t.soLieu + (nhanTt6 ? " · Câu cho trẻ (buồn, lo kéo dài): " + nhanTt6 : ""),
                dong: the6.muc === "on" ? t.dong : [...t.dong, ...the6.dong],
              };
            }),
          };
        }
      }
      return {
        ...kq,
        // `c.kh` (dải ngủ của nhóm trẻ nhất) KHÔNG phải khuyến nghị cho người này: đánh dấu để mọi hình/email/bản in không vẽ nó ra (G-1).
        c: { ...kq.c, moHo: true },
        the: kq.the.map((t): TheMin => (LV_NGUONG_TUOI.includes(t.lv) ? { ...t, muc: "chua", dong: [[CAU_CHUA_CHAC + ".", "Chưa rõ nhóm tuổi theo lớp"]] } : t)),
      };
    },
    /** Nhóm tuổi DÙNG ĐỂ HIỂN THỊ / chọn bộ câu cho một người: mơ hồ ⇒ nhóm trẻ nhất (thận trọng). */
    nhomNguoi: (ng: NguoiKhoang): NhomTuoi | null => {
      const pt = moHo(ng);
      return pt ? pt.nhomAnToan : G.nhomTuoi(ng.ns);
    },
    /** Dùng cho nhãn «chưa rõ nhóm»: phân tích khoảng (null nếu không phải người chỉ-lớp). */
    moHo,
    phanTich,
  };
}
