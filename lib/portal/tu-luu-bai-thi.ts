import { LOI_CAU_DA_DOI, type BanCauTraLoi, type KetQuaLuuCauWeb, type MaLoiLuuCau } from "@/lib/lms/ban-nop-web";

/**
 * MOBILE-17 (P0) — BỘ TỰ LƯU câu trả lời ở màn làm bài web (THUẦN, không React). Bốn luật:
 *  · mỗi câu lưu NỐI ĐUÔI: lượt sau mang revision lượt trước trả về, không bao giờ hai lượt của một câu cùng bay;
 *  · «đã thấy bản nào» (`revision`) chỉ đổi khi máy chủ xác nhận đã lưu, hoặc khi NGƯỜI DÙNG chọn ở màn xung đột;
 *  · lưu hỏng thì câu trả lời vẫn nằm trong hàng chờ và câu mang trạng thái lỗi — không bao giờ được coi là «đã lưu»;
 *  · trước khi nộp phải `xaHet()`: đẩy hết phần đang chờ debounce, đợi hết phần đang bay, rồi mới biết còn câu nào CHƯA lưu.
 */
export type CauTraLoiTrenMan = { selected: string[]; text: string };
export type TrangThaiLuu = "sach" | "cho" | "dang_luu" | "loi" | "xung_dot";
export type CauTheoDoi = { trangThai: TrangThaiLuu; loi: string | null; maLoi: MaLoiLuuCau | null; banMayChu: BanCauTraLoi | null };

export type HamLuuCau = (eqId: string, cau: CauTraLoiTrenMan, baseRevision: string | null) => Promise<KetQuaLuuCauWeb>;

type Muc = CauTheoDoi & { revision: string | null; choGui: CauTraLoiTrenMan | null; hen: ReturnType<typeof setTimeout> | null; dangBay: Promise<void> | null };

export const LOI_MAT_MANG = "Chưa gửi được câu trả lời lên máy chủ — kiểm tra mạng rồi bấm «Thử lưu lại».";

export function taoBoTuLuu(y: { luu: HamLuuCau; revisionBanDau: Readonly<Record<string, string | null>>; treMs?: number; khiDoi: () => void }) {
  const tre = y.treMs ?? 800;
  const muc = new Map<string, Muc>();
  const lay = (eqId: string): Muc => {
    let m = muc.get(eqId);
    if (!m) {
      m = { trangThai: "sach", loi: null, maLoi: null, banMayChu: null, revision: y.revisionBanDau[eqId] ?? null, choGui: null, hen: null, dangBay: null };
      muc.set(eqId, m);
    }
    return m;
  };
  for (const eqId of Object.keys(y.revisionBanDau)) lay(eqId);

  const boHen = (m: Muc) => {
    if (m.hen) clearTimeout(m.hen);
    m.hen = null;
  };

  /** Gửi phần đang chờ của một câu, lần lượt, cho tới khi hết hoặc gặp lỗi/xung đột. */
  function gui(eqId: string): Promise<void> {
    const m = lay(eqId);
    boHen(m);
    if (m.dangBay) return m.dangBay;
    if (!m.choGui || m.trangThai === "xung_dot") return Promise.resolve();
    const chay = async () => {
      while (m.choGui) {
        const gia = m.choGui;
        m.choGui = null;
        m.trangThai = "dang_luu";
        m.loi = null;
        m.maLoi = null;
        y.khiDoi();
        let kq: KetQuaLuuCauWeb;
        try {
          kq = await y.luu(eqId, gia, m.revision);
        } catch {
          kq = { ok: false, error: LOI_MAT_MANG };
        }
        if (kq.ok) {
          m.revision = kq.revision;
          continue;
        }
        // Giữ lại phần CHƯA lưu (bản mới hơn nếu người dùng đã gõ tiếp trong lúc chờ).
        m.choGui = m.choGui ?? gia;
        m.loi = kq.error;
        m.maLoi = kq.ma ?? null;
        // Ba lỗi có BẢN ĐANG LƯU để người dùng nhìn rồi chọn. `CHI_SUA_TREN_UNG_DUNG` chỉ có một đường ra: dùng bản đang lưu (web không hiển thị được nên không được đè).
        if ((kq.ma === "REVISION_CONFLICT" || kq.ma === "BASE_REVISION_REQUIRED" || kq.ma === "CHI_SUA_TREN_UNG_DUNG") && kq.banDangLuu) {
          m.trangThai = "xung_dot";
          m.banMayChu = kq.banDangLuu;
        } else {
          m.trangThai = "loi";
        }
        // Người dùng gõ tiếp trong lúc chờ thì đã có hẹn mới; hẹn đó sẽ tự thử lại (trừ khi đang xung đột).
        return;
      }
      m.trangThai = "sach";
    };
    m.dangBay = chay().finally(() => {
      m.dangBay = null;
      y.khiDoi();
    });
    return m.dangBay;
  }

  return {
    /** Người dùng vừa đổi câu trả lời. */
    sua(eqId: string, cau: CauTraLoiTrenMan): void {
      const m = lay(eqId);
      m.choGui = cau;
      // Đang xung đột: KHÔNG tự gửi — chờ người dùng chọn giữ bản nào.
      if (m.trangThai !== "xung_dot") {
        if (!m.dangBay) m.trangThai = "cho";
        boHen(m);
        m.hen = setTimeout(() => void gui(eqId), tre);
      }
      y.khiDoi();
    },

    /** Đẩy hết rồi đợi hết. Trả về các câu CHƯA lưu được. */
    async xaHet(): Promise<{ eqId: string; trangThai: "loi" | "xung_dot"; maLoi: MaLoiLuuCau | null }[]> {
      await Promise.all(
        [...muc.keys()].map(async (eqId) => {
          const m = lay(eqId);
          boHen(m);
          if (m.dangBay) await m.dangBay;
          if (m.choGui && m.trangThai !== "xung_dot") await gui(eqId);
        }),
      );
      return [...muc.entries()].flatMap(([eqId, m]) => (m.trangThai === "loi" || m.trangThai === "xung_dot" ? [{ eqId, trangThai: m.trangThai, maLoi: m.maLoi }] : []));
    },

    thuLai(eqId: string): void {
      if (lay(eqId).trangThai === "loi") void gui(eqId);
    },

    /** Người dùng chọn GIỮ bản trên màn: nhận revision của bản máy chủ ĐÃ HIỆN cho họ, rồi gửi bản của họ đè lên. */
    giuBanTrenMan(eqId: string, banTrenMan: CauTraLoiTrenMan): void {
      const m = lay(eqId);
      if (m.trangThai !== "xung_dot" || !m.banMayChu || m.maLoi === "CHI_SUA_TREN_UNG_DUNG") return;
      m.revision = m.banMayChu.revision;
      m.banMayChu = null;
      m.trangThai = "cho";
      m.choGui = banTrenMan;
      void gui(eqId);
    },

    /** Người dùng chọn BỎ bản trên màn, dùng bản máy chủ. Trả về bản đó để màn hình thay vào ô. */
    dungBanMayChu(eqId: string): BanCauTraLoi | null {
      const m = lay(eqId);
      const ban = m.banMayChu;
      if (!ban) return null;
      boHen(m);
      m.revision = ban.revision;
      m.banMayChu = null;
      m.choGui = null;
      m.trangThai = "sach";
      m.loi = null;
      m.maLoi = null;
      y.khiDoi();
      return ban;
    },

    /** Máy chủ từ chối NỘP vì các câu này khác bản trên màn ⇒ đưa chúng vào trạng thái xung đột. */
    nhanXungDotKhiNop(ds: readonly { examQuestionId: string; banDangLuu: BanCauTraLoi }[], banTrenMan: (eqId: string) => CauTraLoiTrenMan | null): void {
      for (const x of ds) {
        const ban = banTrenMan(x.examQuestionId);
        if (!ban) continue;
        const m = lay(x.examQuestionId);
        boHen(m);
        m.trangThai = "xung_dot";
        m.loi = LOI_CAU_DA_DOI;
        m.maLoi = "REVISION_CONFLICT";
        m.banMayChu = x.banDangLuu;
        m.choGui = ban;
      }
      y.khiDoi();
    },

    /** Bản người dùng ĐÃ THẤY của từng câu — gửi kèm khi nộp. */
    daThay(): Record<string, string> {
      return Object.fromEntries([...muc.entries()].flatMap(([k, m]) => (m.revision ? [[k, m.revision]] : [])));
    },

    trangThai(eqId: string): CauTheoDoi {
      const m = lay(eqId);
      return { trangThai: m.trangThai, loi: m.loi, maLoi: m.maLoi, banMayChu: m.banMayChu };
    },

    tongQuat(): { dangLuu: number; chuaLuu: number } {
      const ds = [...muc.values()];
      return { dangLuu: ds.filter((m) => m.trangThai === "cho" || m.trangThai === "dang_luu").length, chuaLuu: ds.filter((m) => m.trangThai === "loi" || m.trangThai === "xung_dot").length };
    },

    huy(): void {
      for (const m of muc.values()) boHen(m);
    },
  };
}
export type BoTuLuu = ReturnType<typeof taoBoTuLuu>;
