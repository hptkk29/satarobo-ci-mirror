/**
 * Phễu «Góc gia đình» — phần tính THUẦN (Owner 27/12/2026: phụ huynh rơi ở chặng nào). Đơn vị đếm là LƯỢT MÁY: máy khác nhau của khách đã đồng ý cookie
 * phân tích, cộng mỗi lượt mở trang của khách chưa chọn cookie (mã tạm, tải lại trang là lượt mới). Không phải khách hay lead.
 *
 * «Đi tiếp» của một bậc = trong số máy ĐÃ qua bậc liền trước, bao nhiêu phần có thêm bậc này. Không chia thẳng hai con số: có máy vào giữa phễu
 * (mở thẳng trang phiếu quà, làm tiếp bài hôm trước) nên bậc sau có thể nhiều máy hơn bậc trước.
 */
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import type { TenSuKien } from "../su-kien";

export type DongPheu = { deviceKey: string; feature: string; event: string; persistent: boolean; partyId: string | null; campaign: string | null };

/** Dưới ngần này máy ở bậc trước thì tỷ lệ nhảy lung tung ⇒ không kết luận bậc nào rơi nhiều nhất. */
export const MAU_TOI_THIEU = 20;

/** Không dùng `gift_offer_view`: nó bắn cả khi khối đang ẩn hoặc máy đã nhận quà, đặt làm một bậc là tạo ra một chỗ rơi giả. */
const BAC_NHAN_QUA = ["gift_preview_view", "gift_claim_click", "gift_granted"] as const satisfies readonly TenSuKien[];
/** Tủ sách không có bài để làm; Sức khỏe hiện kết quả cùng lúc với làm xong nên không tách bậc «xem kết quả». */
export const BAC_PHEU: Readonly<Record<NguonQua, readonly TenSuKien[]>> = {
  disc: ["family_feature_view", "experience_start", "experience_complete", "result_view", ...BAC_NHAN_QUA],
  "suc-khoe": ["family_feature_view", "experience_start", "experience_complete", ...BAC_NHAN_QUA],
  "tu-sach": ["family_feature_view", ...BAC_NHAN_QUA],
};
/** Trang giới thiệu Tủ sách / Sức khỏe (Owner 29/12/2026): xem giá trị → bấm nút Google → đăng nhập xong được đưa vào Cổng. Bấm nút cũng là lúc sang Google nên là MỘT bậc. */
export const BAC_VAO_CONG = ["family_feature_view", "value_view", "auth_start", "module_enter"] as const satisfies readonly TenSuKien[];
/** Chặng tài khoản, KHÔNG tách theo tính năng: chỉ `auth_start` biết khách bấm từ đâu, các mốc sau do máy chủ ghi `chung`. */
export const MOC_TAI_KHOAN = ["auth_start", "account_created", "auth_success", "auth_failure", "profile_completed", "portal_entry", "trial_registration"] as const satisfies readonly TenSuKien[];
/** Sự kiện báo cáo cần đọc. */
export const SU_KIEN_CUA_PHEU: readonly TenSuKien[] = [
  ...new Set<TenSuKien>([...Object.values(BAC_PHEU).flat(), ...BAC_VAO_CONG, "gift_hub_view", "gift_card_click", "return_visit", ...MOC_TAI_KHOAN]),
];

export type TyLe = { tu: number; mau: number };
export type BacPheu = {
  suKien: TenSuKien;
  /** Số máy khác nhau có sự kiện này. */
  may: number;
  /** null = bậc đầu. */
  diTiep: TyLe | null;
  roiNhieuNhat: boolean;
};
/** `lamXong` null = tính năng không có bậc đó. */
export type SoNhom = { khoa: string | null; vao: number; lamXong: number | null; bamNhan: number; nhanQua: number };
export type PheuTinhNang = { nguon: NguonQua; coDuLieu: boolean; bac: BacPheu[]; doiTac: SoNhom[]; chienDich: SoNhom[]; vaoCong: VaoCong | null };
/** CHỈ máy đã đồng ý cookie: sang Google rồi quay về là tải lại trang, mã tạm đổi nên không nối được. null = DISC (không có trang này). */
export type VaoCong = { bac: BacPheu[]; chienDich: { khoa: string | null; may: number[] }[] };
export type BaoCaoPheuTinh = {
  hub: { xem: number; bam: TyLe; theoThe: { nguon: NguonQua; may: number }[] };
  tinhNang: PheuTinhNang[];
  // Ba tỷ lệ dưới CHỈ trên máy đã đồng ý: mã tạm mất khi tải lại trang nên không bao giờ thấy được quay lại hay bộ quà thứ hai.
  /** Máy có `return_visit` trong khoảng ngày / máy có xem trang trong khoảng ngày. */
  quayLai: TyLe;
  /** Máy nhận từ 2 bộ và đủ 3 bộ / máy nhận ít nhất một bộ. */
  nhanHaiBo: TyLe;
  nhanDuBaBo: TyLe;
};

export type MocTaiKhoan = {
  suKien: (typeof MOC_TAI_KHOAN)[number];
  /** Ngày đầu tiên từng ghi được mốc này (YYYY-MM-DD, không theo bộ lọc); null = chưa ghi được lần nào. */
  ngayDau: string | null;
  /** Số máy đã đồng ý cookie có mốc này. `null` = CHƯA ĐO (chưa ghi được lần nào, hoặc cả khoảng lọc nằm trước `ngayDau`) — khác với 0. */
  may: number | null;
  /** Trong số máy có bấm tạo tài khoản / đăng nhập, bao nhiêu máy có thêm mốc này; null = chính mốc bấm, hoặc một trong hai chưa đo. */
  trongSoDaBam: TyLe | null;
};

/** Mốc máy chủ chỉ ghi được cho máy ĐÃ ĐỒNG Ý cookie, nên cả khối (kể cả `auth_start`) chỉ tính máy đó — lẫn mã tạm vào mẫu số là tỷ lệ luôn thấp giả. */
export function tinhTaiKhoan(dong: readonly DongPheu[], p: { ngayDau: Readonly<Partial<Record<string, string>>>; den: string | null }): MocTaiKhoan[] {
  const may = (suKien: TenSuKien) => new Set(dong.filter((d) => d.persistent && d.event === suKien).map((d) => d.deviceKey));
  const daDo = (suKien: TenSuKien) => {
    const dau = p.ngayDau[suKien];
    return dau !== undefined && (p.den === null || p.den >= dau);
  };
  const bam = may("auth_start");
  return MOC_TAI_KHOAN.map((suKien) => {
    const m = may(suKien);
    return {
      suKien,
      ngayDau: p.ngayDau[suKien] ?? null,
      may: daDo(suKien) ? m.size : null,
      trongSoDaBam: suKien !== "auth_start" && daDo(suKien) && daDo("auth_start") ? { tu: giao(m, bam), mau: bam.size } : null,
    };
  });
}

const giao = (a: ReadonlySet<string>, b: ReadonlySet<string>) => [...a].filter((x) => b.has(x)).length;
const tyLeCua = (t: TyLe) => t.tu / t.mau;

function xepBac(tap: readonly { suKien: TenSuKien; may: ReadonlySet<string> }[]): BacPheu[] {
  const bac = tap.map(({ suKien, may: m }, i): BacPheu => {
    const truoc = tap[i - 1]?.may;
    return { suKien, may: m.size, diTiep: truoc ? { tu: giao(m, truoc), mau: truoc.size } : null, roiNhieuNhat: false };
  });
  const xet = bac.filter((b) => b.diTiep && b.diTiep.mau >= MAU_TOI_THIEU && b.diTiep.tu < b.diTiep.mau);
  const te = xet.reduce<BacPheu | null>((a, b) => (!a || tyLeCua(b.diTiep!) < tyLeCua(a.diTiep!) ? b : a), null);
  if (te) te.roiNhieuNhat = true;
  return bac;
}

/** `dong` xếp theo ngày tăng dần: đối tác / chiến dịch của một máy là giá trị ĐẦU TIÊN thấy trên máy đó. */
export function tinhPheu(dong: readonly DongPheu[]): BaoCaoPheuTinh {
  const tap = new Map<string, Set<string>>();
  const doiTacCuaMay = new Map<string, string>();
  const chienDichCuaMay = new Map<string, string>();
  const daDongY = new Set<string>();
  for (const d of dong) {
    const k = `${d.feature}|${d.event}`;
    if (!tap.has(k)) tap.set(k, new Set());
    tap.get(k)!.add(d.deviceKey);
    if (d.partyId && !doiTacCuaMay.has(d.deviceKey)) doiTacCuaMay.set(d.deviceKey, d.partyId);
    if (d.campaign && !chienDichCuaMay.has(d.deviceKey)) chienDichCuaMay.set(d.deviceKey, d.campaign);
    if (d.persistent) daDongY.add(d.deviceKey);
  }
  const may = (feature: string, event: TenSuKien): ReadonlySet<string> => tap.get(`${feature}|${event}`) ?? new Set<string>();

  const tinhNang = NGUON_QUA.map((nguon): PheuTinhNang => {
    const tapBac = BAC_PHEU[nguon].map((suKien) => ({ suKien, may: may(nguon, suKien) }));
    const bac = xepBac(tapBac);
    const tapVao = BAC_VAO_CONG.map((suKien) => ({ suKien, may: new Set([...may(nguon, suKien)].filter((x) => daDongY.has(x))) }));
    const nhomVao = [...new Set(tapVao.flatMap((t) => [...t.may].map((x) => chienDichCuaMay.get(x) ?? null)))];
    const vaoCong: VaoCong | null =
      nguon === "disc"
        ? null
        : {
            bac: xepBac(tapVao),
            chienDich: nhomVao
              .map((khoa) => ({ khoa, may: tapVao.map((t) => [...t.may].filter((x) => (chienDichCuaMay.get(x) ?? null) === khoa).length) }))
              .sort((a, b) => Number(a.khoa === null) - Number(b.khoa === null) || b.may[0]! - a.may[0]!),
          };

    const coLamXong = BAC_PHEU[nguon].includes("experience_complete");
    const tach = (nhomCuaMay: ReadonlyMap<string, string>): SoNhom[] => {
      const nhom = new Map<string | null, SoNhom>();
      const cong = (suKien: TenSuKien, cot: "vao" | "lamXong" | "bamNhan" | "nhanQua") => {
        for (const x of may(nguon, suKien)) {
          const khoa = nhomCuaMay.get(x) ?? null;
          const o = nhom.get(khoa) ?? { khoa, vao: 0, lamXong: coLamXong ? 0 : null, bamNhan: 0, nhanQua: 0 };
          o[cot] = (o[cot] ?? 0) + 1;
          nhom.set(khoa, o);
        }
      };
      cong("family_feature_view", "vao");
      if (coLamXong) cong("experience_complete", "lamXong");
      cong("gift_claim_click", "bamNhan");
      cong("gift_granted", "nhanQua");
      // Dòng «không có» đứng cuối.
      return [...nhom.values()].sort((a, b) => Number(a.khoa === null) - Number(b.khoa === null) || b.vao - a.vao || (a.khoa ?? "").localeCompare(b.khoa ?? ""));
    };
    return {
      nguon,
      coDuLieu: bac.some((b) => b.may > 0),
      bac,
      doiTac: tach(doiTacCuaMay),
      chienDich: tach(chienDichCuaMay),
      vaoCong,
    };
  });

  const theoThe = NGUON_QUA.map((nguon) => ({ nguon, bam: may(nguon, "gift_card_click") }));
  const xemHub = may("chung", "gift_hub_view");
  const coXem = new Set([...xemHub, ...NGUON_QUA.flatMap((n) => [...may(n, "family_feature_view")])].filter((x) => daDongY.has(x)));
  const soBo = new Map<string, number>();
  for (const n of NGUON_QUA) for (const x of may(n, "gift_granted")) if (daDongY.has(x)) soBo.set(x, (soBo.get(x) ?? 0) + 1);
  const nhan = (toiThieu: number): TyLe => ({ tu: [...soBo.values()].filter((v) => v >= toiThieu).length, mau: soBo.size });

  return {
    hub: { xem: xemHub.size, bam: { tu: giao(new Set(theoThe.flatMap((t) => [...t.bam])), xemHub), mau: xemHub.size }, theoThe: theoThe.map((t) => ({ nguon: t.nguon, may: t.bam.size })) },
    tinhNang,
    quayLai: { tu: giao(may("chung", "return_visit"), coXem), mau: coXem.size },
    nhanHaiBo: nhan(2),
    nhanDuBaBo: nhan(NGUON_QUA.length),
  };
}
