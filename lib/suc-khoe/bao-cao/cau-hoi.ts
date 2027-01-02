/**
 * BỘ CÂU cho BÁO CÁO CÁ NHÂN (Owner 29/12/2026, HEALTH-05/06). THUẦN.
 * Tách khỏi `KHAO_SAT_CONG` có chủ đích: câu cũ lưu theo VỊ TRÍ và gắn phiên bản đồng ý (`[SMC-04]`); câu ở đây lưu theo MÃ
 * (không đổi tên mã đã có: câu trả lời đã lưu đọc theo mã).
 * Mọi câu bỏ qua được; câu bỏ qua ⇒ phần liên quan nói «chưa đủ», không đoán.
 */
import { z } from "zod";

/** Đổi câu hỏi hay lựa chọn ⇒ đổi mã này (đi kèm mỗi lần lưu vào tài khoản). */
export const PHIEN_BAN_CAU_BAO_CAO = "cau-bao-cao/2026-12-30";

/** `chuLon` = cách nói cho người lớn khi chữ của trẻ nghe không hợp. */
export type LuaChon = readonly [ma: string, chu: string, chuLon?: string];
export type CauBaoCao = {
  id: MaCau;
  hoi: string;
  nhieu: boolean;
  o: readonly LuaChon[];
  /** Lựa chọn «không có / không ngại món nào»: chọn nó thì bỏ các ý khác. */
  rieng?: string;
  /** Lựa chọn phụ, gập lại trên màn: loại trừ từng nguyên liệu, gia vị. */
  them?: { ten: string; nhom: readonly { ten: string; o: readonly LuaChon[] }[] };
  ghiChu?: string;
  chiCho?: "tre" | "lon";
};
export type NhomCauBaoCao = { ten: string; mo: string; cau: readonly CauBaoCao[] };

export const MA_CAU = ["ngu", "nguDeu", "vd", "vdTuan", "mh", "rau", "thich", "khongThich", "kieu", "cho", "dungCu", "hanChe", "diUng", "khongAn", "mon", "cung", "ranh"] as const;
export type MaCau = (typeof MA_CAU)[number];
export type TraLoiBaoCao = Partial<Record<MaCau, readonly string[]>>;

/** Giá trị số của lựa chọn: đầu khoảng thận trọng (không bao giờ tính thừa phần thiếu). */
export const GIO_NGU: Readonly<Record<string, number>> = { "6": 6, "7": 7, "8": 8, "9": 9, "10": 10, "11": 11, "12": 12, "13": 13 };
export const PHUT_VAN_DONG: Readonly<Record<string, number>> = { "15": 15, "30": 30, "45": 45, "60": 60, "90": 90 };

/** Mã = mã nguyên liệu (`./nguyen-lieu`); món nào có thứ đã chọn thì bị loại hẳn. */
const LOAI_TUNG_THU = {
  ten: "Loại từng nguyên liệu, gia vị",
  nhom: [
    { ten: "Gạo, bún, bánh", o: [["gao", "Gạo và đồ làm từ gạo"], ["gao-nep", "Gạo nếp"], ["bun", "Bún"], ["banh-pho", "Bánh phở"], ["mien", "Miến"], ["banh-mi", "Bánh mì"], ["khoai-lang", "Khoai lang"], ["bap", "Bắp"]] },
    { ten: "Đậu hạt", o: [["dau-xanh", "Đậu xanh"], ["dau-do", "Đậu đỏ"], ["dau-phong", "Đậu phộng"]] },
    { ten: "Rau củ", o: [["dua-leo", "Dưa leo"], ["ca-chua", "Cà chua"], ["ca-rot", "Cà rốt"], ["bi-do", "Bí đỏ"], ["bi-xanh", "Bí xanh"], ["su-su", "Su su"], ["dau-que", "Đậu que"], ["bong-cai", "Bông cải"], ["gia-do", "Giá đỗ"], ["hanh-tay", "Hành tây"], ["nam", "Nấm"], ["cai", "Rau cải"], ["rau-muong", "Rau muống"], ["mong-toi", "Mồng tơi"], ["rau-thom", "Rau thơm"]] },
    { ten: "Trái cây, sữa", o: [["chuoi", "Chuối"], ["qua-mua", "Trái cây khác"], ["sua-chua", "Sữa chua"]] },
    { ten: "Gia vị", o: [["nuoc-mam", "Nước mắm"], ["nuoc-tuong", "Nước tương"], ["dau-an", "Dầu ăn"], ["muoi", "Muối"], ["gung", "Gừng"], ["toi", "Tỏi"], ["hanh", "Hành lá, hành tím"]] },
  ],
} as const satisfies CauBaoCao["them"];

export const NHOM_CAU: readonly NhomCauBaoCao[] = [
  {
    ten: "Một ngày của {ten}",
    mo: "Nhớ lại tuần vừa rồi, ước chừng là được.",
    cau: [
      { id: "ngu", hoi: "Mỗi đêm {ten} ngủ khoảng mấy giờ?", nhieu: false, o: [["6", "6 giờ trở xuống"], ["7", "7 giờ"], ["8", "8 giờ"], ["9", "9 giờ"], ["10", "10 giờ"], ["11", "11 giờ"], ["12", "12 giờ"], ["13", "13 giờ trở lên"]] },
      { id: "nguDeu", hoi: "Giờ đi ngủ các ngày trong tuần lệch nhau nhiều không?", nhieu: false, o: [["deu", "Khá đều, dưới 30 phút"], ["vua", "Lệch 30–60 phút"], ["lech", "Lệch hơn 1 giờ"]] },
      { id: "vd", chiCho: "tre", hoi: "Mỗi ngày {ten} chạy nhảy, chơi tới mức thở nhanh hơn khoảng bao lâu?", nhieu: false, o: [["15", "15 phút trở xuống"], ["30", "30 phút"], ["45", "45 phút"], ["60", "60 phút"], ["90", "Hơn 60 phút"]], ghiChu: "Tính cả giờ ra chơi và giờ thể dục ở trường." },
      { id: "vdTuan", chiCho: "lon", hoi: "Cả tuần cộng lại, {ten} vận động tới mức thở nhanh hơn khoảng bao lâu?", nhieu: false, o: [["duoi60", "Dưới 60 phút"], ["60-149", "60–149 phút"], ["150-300", "150–300 phút"], ["tren300", "Hơn 300 phút"]] },
      { id: "mh", hoi: "Mỗi ngày {ten} xem màn hình giải trí bao lâu?", nhieu: false, o: [["duoi1", "Dưới 1 giờ"], ["1-2", "1–2 giờ"], ["2-3", "Hơn 2 đến 3 giờ"], ["tren3", "Hơn 3 giờ"]] },
      { id: "rau", hoi: "Trong 7 ngày qua, mấy ngày {ten} có ăn rau ở bữa chính?", nhieu: false, o: [["0-2", "0–2 ngày"], ["3-5", "3–5 ngày"], ["6-7", "6–7 ngày"]] },
    ],
  },
  {
    ten: "Sở thích vận động",
    mo: "Để chọn đúng 2–3 môn {ten} dễ theo lâu, thay vì một danh sách dài.",
    cau: [
      { id: "thich", hoi: "{ten} thích kiểu nào?", nhieu: true, o: [["nhac", "Âm nhạc, nhảy múa"], ["bong", "Chơi bóng"], ["xe", "Đạp xe"], ["nuoc", "Chơi dưới nước"], ["chay", "Chạy nhảy, đuổi bắt", "Chạy bộ, đi nhanh"], ["vot", "Cầu lông, chơi vợt"], ["khoe-kheo", "Leo trèo, giữ thăng bằng", "Giữ thăng bằng, dẻo dai"], ["nhe", "Nhẹ nhàng, chậm rãi"], ["thien-nhien", "Cây cối, đi dạo"]] },
      { id: "khongThich", hoi: "{ten} không thích điều gì?", nhieu: true, rieng: "khong", o: [["khong", "Không ngại gì"], ["va-cham", "Va chạm, đối kháng"], ["thi-dau", "Thi thắng thua"], ["nuoc", "Xuống nước"], ["dong-nguoi", "Chỗ đông người"]] },
      { id: "kieu", hoi: "{ten} thích vận động cùng ai?", nhieu: true, o: [["mot-minh", "Một mình"], ["ban", "Nhóm bạn"], ["nha", "Người nhà"]] },
      { id: "cho", hoi: "Chỗ nào tiện cho nhà mình?", nhieu: true, o: [["trong", "Trong nhà"], ["ngoai", "Sân, công viên gần nhà"], ["ho-boi", "Hồ bơi có người trông"]] },
      { id: "dungCu", hoi: "Nhà đang có sẵn gì?", nhieu: true, rieng: "khong", o: [["khong", "Chưa có gì"], ["xe-dap", "Xe đạp"], ["bong", "Quả bóng"], ["vot", "Vợt cầu lông"], ["day-nhay", "Dây nhảy"]] },
      { id: "hanChe", hoi: "Có điều gì cần tránh khi {ten} vận động không?", nhieu: true, rieng: "khong", o: [["khong", "Không có"], ["khop", "Đau khớp, đau xương"], ["hen", "Hen, hay khó thở khi chạy"], ["chan-thuong", "Đang chấn thương"], ["bac-si", "Bác sĩ dặn hạn chế, bệnh tim"]], ghiChu: "Câu này dùng để LOẠI môn không phù hợp trước khi gợi ý." },
    ],
  },
  {
    ten: "Bữa ăn của {ten}",
    mo: "Món nấu chung cho cả nhà, không nấu riêng, không ăn kiêng.",
    cau: [
      { id: "diUng", hoi: "{ten} có dị ứng thực phẩm nào không?", nhieu: true, rieng: "khong", o: [["khong", "Không có"], ["trung", "Trứng"], ["sua", "Sữa"], ["ca", "Cá"], ["tom-cua", "Tôm, cua, mực"], ["dau-phong", "Đậu phộng"], ["dau-nanh", "Đậu nành"], ["lua-mi", "Lúa mì"], ["khac", "Loại khác"]], ghiChu: "Món có thành phần này bị loại hẳn, không chỉ xếp xuống dưới." },
      { id: "khongAn", hoi: "Món nào {ten} không ăn hoặc nhà không dùng?", nhieu: true, rieng: "khong", o: [["khong", "Ăn được hết"], ["ca", "Cá"], ["tom-cua", "Tôm, cua, mực"], ["heo", "Thịt heo"], ["bo", "Thịt bò"], ["ga", "Thịt gà"], ["trung", "Trứng"], ["sua", "Sữa"], ["dau-phu", "Đậu phụ"], ["rau-la", "Rau lá"], ["chay", "Nhà ăn chay"]], them: LOAI_TUNG_THU },
      { id: "mon", hoi: "{ten} thích ăn kiểu nào?", nhieu: true, o: [["com", "Cơm và món mặn"], ["nuoc", "Bún, phở, cháo"], ["banh", "Bánh mì, xôi"], ["trai-cay", "Trái cây"]] },
    ],
  },
  {
    ten: "Thời gian của cả nhà",
    mo: "Để hoạt động chung vừa với lịch thật của gia đình.",
    cau: [
      { id: "cung", hoi: "Ai hay có thời gian cùng {ten}?", nhieu: true, o: [["me", "Mẹ"], ["bo", "Bố"], ["anh-chi-em", "Anh chị em"], ["ong-ba", "Ông bà"], ["con", "Các con"]] },
      { id: "ranh", hoi: "Cả nhà thường rảnh lúc nào?", nhieu: true, o: [["toi", "Buổi tối, 15–30 phút"], ["cuoi-tuan", "Cuối tuần"]] },
    ],
  },
];

const CAU = new Map<MaCau, CauBaoCao>(NHOM_CAU.flatMap((n) => n.cau).map((c) => [c.id, c]));
export const cauTheoMa = (id: MaCau): CauBaoCao => CAU.get(id)!;
/** Mọi lựa chọn của câu, kể cả phần gập lại. */
export const oCua = (c: CauBaoCao): LuaChon[] => [...c.o, ...(c.them?.nhom.flatMap((n) => n.o) ?? [])];
export const chuCuaO = (o: LuaChon, tre: boolean): string => (tre ? o[1] : (o[2] ?? o[1]));
export const chuCua = (id: MaCau, ma: string, tre = true): string => {
  const o = oCua(cauTheoMa(id)).find((x) => x[0] === ma);
  return o ? chuCuaO(o, tre) : "";
};

export const cauCho = (tre: boolean): NhomCauBaoCao[] =>
  NHOM_CAU.map((n) => ({ ...n, cau: n.cau.filter((c) => !c.chiCho || c.chiCho === (tre ? "tre" : "lon")) }));

/** Bấm một lựa chọn: câu một ý thì thay, câu nhiều ý thì bật/tắt; ý «không có» loại trừ các ý còn lại. Bỏ hết ⇒ coi như chưa trả lời. */
export function bamLuaChon(tl: TraLoiBaoCao, id: MaCau, ma: string): TraLoiBaoCao {
  const c = cauTheoMa(id);
  const cu = tl[id] ?? [];
  const moi = cu.includes(ma) ? cu.filter((x) => x !== ma) : !c.nhieu || ma === c.rieng ? [ma] : [...cu.filter((x) => x !== c.rieng), ma];
  const { [id]: _bo, ...con } = tl;
  return moi.length ? { ...con, [id]: moi } : con;
}

const thoSchema = z.record(z.string(), z.unknown());
/** Đọc dữ liệu đã lưu: bỏ câu lạ, lựa chọn lạ, lựa chọn thừa. Không bao giờ ném. */
export function docTraLoiBaoCao(x: unknown): TraLoiBaoCao {
  const tho = thoSchema.safeParse(x);
  if (!tho.success) return {};
  const kq: TraLoiBaoCao = {};
  for (const id of MA_CAU) {
    const v = tho.data[id];
    if (!Array.isArray(v)) continue;
    const c = cauTheoMa(id);
    const ds = oCua(c).map((o) => o[0]).filter((m) => v.includes(m));
    if (ds.length === 0) continue;
    // Dữ liệu mâu thuẫn («Không có» đi cùng «Trứng»): giữ ý CHẶT hơn.
    const chat = c.rieng && ds.length > 1 ? ds.filter((m) => m !== c.rieng) : ds;
    kq[id] = c.nhieu ? chat : chat.slice(0, 1);
  }
  return kq;
}

/** Kiểm CHẶT trước khi lưu lên tài khoản: mã câu lạ, lựa chọn lạ, trùng, mâu thuẫn, sai số lượng, sai nhóm tuổi hay trống ⇒ từ chối (không âm thầm bỏ như lúc đọc). */
export function traLoiBaoCaoHopLe(tl: Readonly<Record<string, readonly string[]>>, tre: boolean): boolean {
  const cho = new Map(cauCho(tre).flatMap((n) => n.cau).map((c) => [c.id as string, c]));
  const ds = Object.entries(tl);
  return (
    ds.length > 0 &&
    ds.every(([id, v]) => {
      const c = cho.get(id);
      if (!c || v.length === 0 || (!c.nhieu && v.length > 1) || new Set(v).size !== v.length || (c.rieng && v.length > 1 && v.includes(c.rieng))) return false;
      const ma = new Set(oCua(c).map((o) => o[0]));
      return v.every((x) => ma.has(x));
    })
  );
}
