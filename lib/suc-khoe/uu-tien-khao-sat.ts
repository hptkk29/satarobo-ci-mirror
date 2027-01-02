/**
 * CÁ NHÂN HOÁ GỢI Ý THEO KHẢO SÁT (Owner 28/12/2026, mục A8) — phần tính toán THUẦN, chạy trong trình duyệt, không gửi câu trả lời đi đâu.
 *
 * Cách làm an toàn: KHÔNG sinh lời khuyên mới. Câu trả lời chỉ quyết định dòng nào CÓ SẴN trong khuôn (`khuon-ket-qua.ts`) được đưa lên đầu và gắn nhãn.
 * Khuôn vẫn chọn theo tuổi + số đo + thai kỳ/bệnh nền như cũ; khuôn nào không có dòng tương ứng thì bỏ qua (vd không nhắc tập nặng cho người mang thai).
 * Sổ trong tài khoản mà máy này chưa có phần thai kỳ/bệnh nền ⇒ không đưa dòng nào lên (`thieuThaiKyBenhNen`).
 * Hai ngoại lệ, cùng hướng thận trọng hơn:
 *   - người lớn có đau/tức ngực ⇒ dùng khuôn «dac-biet» (hỏi bác sĩ trước), không dùng khuôn thúc đi bộ nhanh / tập sức mạnh;
 *   - hai DẤU HIỆU nên đi khám có một câu riêng (`CAU_DAU_HIEU`), không gọi tên bệnh.
 *
 * Câu trả lời lưu theo SỐ THỨ TỰ câu và SỐ THỨ TỰ lựa chọn (thứ tự tốt → xấu KHÔNG thống nhất giữa các câu), nên mỗi luật ghi kèm trích câu hỏi và
 * các lựa chọn; bộ test đối chiếu từng luật với `khao-sat-cong.ts`. Đổi bộ câu mà quên bảng này ⇒ test đỏ.
 */
import { nhomTuoi } from "./dong-co-goc";
import { KHAO_SAT_CONG } from "./khao-sat-cong";
import { KHUON_KET_QUA, type MucGoiY, type TenKhuon } from "./khuon-ket-qua";
import { laTreEm, type NguoiCong } from "./so-cong";

export type NhomGoiY = "an" | "vd" | "ng";
type LuatUuTien = {
  readonly bo: "tre" | "lon";
  /** Số thứ tự câu trong bộ. */
  readonly cau: number;
  /** Trích câu hỏi, để test bắt khi bộ câu đổi thứ tự. */
  readonly hoi: string;
  /** Các lựa chọn làm luật này chạy (nguyên văn). */
  readonly khi: readonly string[];
  readonly nhom: NhomGoiY;
  /** Chỉ áp dụng cho trẻ dưới số tuổi này (tuổi teen ngủ 8–10 giờ là đủ). */
  readonly tuoiDuoi?: 13;
  /** Khuôn ⇒ đoạn nhận ra đúng MỘT dòng có sẵn. */
  readonly dong: Partial<Record<TenKhuon, string>>;
};

export const LUAT_UU_TIEN: readonly LuatUuTien[] = [
  // Trẻ em
  { bo: "tre", cau: 0, hoi: "ăn sáng bao nhiêu ngày", khi: ["Hầu như không ăn", "1–3 ngày"], nhom: "an", dong: { tre: "Đừng bỏ bữa sáng" } },
  { bo: "tre", cau: 17, hoi: "ăn rau trong ít nhất một bữa chính", khi: ["0–2 ngày", "3–5 ngày"], nhom: "an", dong: { tre: "Rau nhiều màu", "tre-nho": "Ăn đủ nhóm" } },
  { bo: "tre", cau: 1, hoi: "uống nước ngọt có ga", khi: ["3–6 lần", "Mỗi ngày từ 1 lần trở lên"], nhom: "an", dong: { tre: "hạn chế nước ngọt", "tre-nho": "tránh nước ngọt" } },
  { bo: "tre", cau: 18, hoi: "ăn bánh kẹo, kem hoặc snack ngọt", khi: ["6–7 ngày"], nhom: "an", dong: { tre: "hạn chế nước ngọt", "tre-nho": "tránh nước ngọt" } },
  { bo: "tre", cau: 20, hoi: "mang bình nước riêng", khi: ["Không mang, mua ở trường hoặc chờ về nhà", "Có mang nhưng thường còn đầy"], nhom: "an", dong: { tre: "Uống nước lọc đủ" } },
  { bo: "tre", cau: 2, hoi: "cộng dồn đủ 60 phút", khi: ["0–2 ngày", "3–5 ngày"], nhom: "vd", dong: { tre: "60 phút/ngày", "tre-nho": "180 phút/ngày" } },
  { bo: "tre", cau: 21, hoi: "chơi mạnh tới mức thở dốc", khi: ["Không ngày nào"], nhom: "vd", dong: { tre: "xương và cơ" } },
  { bo: "tre", cau: 4, hoi: "dùng màn hình để giải trí", khi: ["Hơn 2 đến 3 giờ", "Hơn 3 giờ"], nhom: "vd", dong: { "tre-nho": "không quá 1 giờ/ngày" } },
  { bo: "tre", cau: 4, hoi: "dùng màn hình để giải trí", khi: ["Hơn 2 đến 3 giờ", "Hơn 3 giờ"], nhom: "ng", dong: { tre: "20–20–20" } },
  { bo: "tre", cau: 3, hoi: "thường ngủ được tổng cộng", khi: ["Dưới 8 tiếng"], nhom: "ng", dong: { tre: "9–12 giờ ngủ", "tre-nho": "10–13 giờ" } },
  { bo: "tre", cau: 3, hoi: "thường ngủ được tổng cộng", khi: ["8 đến dưới 9 tiếng"], nhom: "ng", tuoiDuoi: 13, dong: { tre: "9–12 giờ ngủ", "tre-nho": "10–13 giờ" } },
  { bo: "tre", cau: 23, hoi: "Trong 1 giờ trước khi ngủ", khi: ["Thường xuyên", "Hầu như mọi tối"], nhom: "ng", dong: { tre: "1 giờ trước khi ngủ", "tre-nho": "Nếp trước khi ngủ" } },
  // Người lớn
  { bo: "lon", cau: 0, hoi: "ăn rau xanh vào bao nhiêu ngày", khi: ["0–2 ngày", "3–5 ngày"], nhom: "an", dong: { "nl-binh-thuong": "½ rau", "nl-can-chu-y": "Thêm rau", "dac-biet": "nhiều rau" } },
  { bo: "lon", cau: 18, hoi: "ăn trái cây vào bao nhiêu ngày", khi: ["0–2 ngày"], nhom: "an", dong: { "nl-binh-thuong": "½ rau", "dac-biet": "nhiều rau" } },
  { bo: "lon", cau: 1, hoi: "bao nhiêu ly nước lọc", khi: ["Dưới 4 ly"], nhom: "an", dong: { "nl-binh-thuong": "1,5–2 lít nước", "dac-biet": "Uống đủ nước" } },
  { bo: "lon", cau: 20, hoi: "rắc thêm muối", khi: ["Luôn luôn", "Thường xuyên"], nhom: "an", dong: { "nl-binh-thuong": "nước chấm mặn" } },
  { bo: "lon", cau: 21, hoi: "món chiên ngập dầu", khi: ["Từ 5 lần trở lên", "3–4 lần"], nhom: "an", dong: { "nl-binh-thuong": "Hạn chế đồ chiên", "nl-can-chu-y": "Giảm nước ngọt" } },
  { bo: "lon", cau: 22, hoi: "nước ngọt có gas", khi: ["Từ 7 lon trở lên", "3–6 lon"], nhom: "an", dong: { "nl-binh-thuong": "đồ ngọt", "nl-can-chu-y": "Giảm nước ngọt" } },
  { bo: "lon", cau: 19, hoi: "ăn sáng bao nhiêu ngày", khi: ["0–2 ngày", "3–5 ngày"], nhom: "an", dong: { "nl-nhe-can": "Không bỏ bữa" } },
  { bo: "lon", cau: 2, hoi: "vận động từ mức vừa", khi: ["Dưới 60 phút", "60–149 phút"], nhom: "vd", dong: { "nl-binh-thuong": "150–300 phút/tuần", "nl-nhe-can": "Đi bộ nhẹ hằng ngày", "nl-can-chu-y": "đi bộ nhanh 20–30 phút" } },
  { bo: "lon", cau: 23, hoi: "tập cho cơ bắp chắc khỏe", khi: ["Không ngày nào", "1 ngày"], nhom: "vd", dong: { "nl-binh-thuong": "2 buổi/tuần", "nl-nhe-can": "2–3 buổi/tuần", "nl-can-chu-y": "2 buổi tập sức mạnh nhẹ" } },
  { bo: "lon", cau: 24, hoi: "ngồi hoặc nằm nghỉ (không ngủ)", khi: ["8–10 giờ", "Hơn 10 giờ"], nhom: "vd", dong: { "nl-binh-thuong": "Ngồi nhiều" } },
  { bo: "lon", cau: 3, hoi: "trung bình mỗi đêm", khi: ["Dưới 6 tiếng", "6 đến dưới 7 tiếng"], nhom: "ng", dong: { "nl-binh-thuong": "7–9 giờ ngủ", "nl-nhe-can": "7–9 giờ", "nl-can-chu-y": "7–9 giờ", "dac-biet": "Ngủ đủ giấc" } },
  { bo: "lon", cau: 27, hoi: "mức căng thẳng chung", khi: ["Rất căng thẳng", "Khá căng thẳng"], nhom: "ng", dong: { "nl-binh-thuong": "thở sâu", "nl-nhe-can": "Căng thẳng kéo dài", "nl-can-chu-y": "Giảm căng thẳng" } },
  { bo: "lon", cau: 14, hoi: "đi khám sức khỏe tổng quát", khi: ["Hơn 2 năm trước", "Chưa bao giờ hoặc không nhớ"], nhom: "ng", dong: { "nl-binh-thuong": "Khám sức khoẻ định kỳ", "dac-biet": "theo dõi định kỳ" } },
];

/** Dấu hiệu nên đi khám: hiện ở cả ba nhóm gợi ý. Câu MỚI, không có trong khuôn — đổi chữ phải trình Owner. */
export const CAU_DAU_HIEU = {
  nguc: { bo: "lon", cau: 17, hoi: "đau, tức hoặc đè nặng ở ngực", khi: ["Có, chưa đi khám"], muc: ["🩺", "Khảo sát ghi {ten} có lúc đau hoặc tức ngực mà chưa đi khám. Nên **đi khám sớm**, trước khi tập thêm. Nếu đau nhiều hoặc khó thở, đến ngay cơ sở y tế gần nhất."] },
  mat: { bo: "tre", cau: 16, hoi: "nheo mắt, nghiêng đầu", khi: ["Thường xuyên"], muc: ["👀", "Khảo sát ghi {ten} thường xuyên nheo mắt hoặc ghé sát khi nhìn. Ba mẹ nên **cho con đi đo mắt**."] },
} as const;
/** Có đau/tức ngực, dù đã khám hay chưa ⇒ khuôn thận trọng. */
export const KHI_DAU_NGUC = ["Có, đã được bác sĩ khám", "Có, chưa đi khám"] as const;

export type UuTien = {
  readonly khuon: TenKhuon;
  readonly dauHieu: readonly MucGoiY[];
  /** Nội dung các dòng có sẵn được đưa lên đầu, theo nhóm. */
  readonly dong: Readonly<Record<NhomGoiY, readonly string[]>>;
};

export const khoiCua = (khuon: TenKhuon, nhom: NhomGoiY) => {
  const k = KHUON_KET_QUA[khuon];
  return nhom === "an" ? k.anUong : nhom === "vd" ? k.vanDong : k.nghiNgoi;
};

const tuoiTai = (ns: string, ngay: string): number => Number(ngay.slice(0, 4)) - Number(ns.slice(0, 4)) - (ngay.slice(5) < ns.slice(5) ? 1 : 0);

export function uuTienTheoKhaoSat(n: Pick<NguoiCong, "ns" | "ks">, khuonGoc: TenKhuon, homNay: string, thieuThaiKyBenhNen: boolean): UuTien {
  const trong: UuTien = { khuon: khuonGoc, dauHieu: [], dong: { an: [], vd: [], ng: [] } };
  const ks = n.ks;
  if (!ks) return trong;
  const bo = laTreEm(n.ns) ? "tre" : "lon";
  // Làm khảo sát hồi còn dưới 18 tuổi, nay đã sang bộ người lớn ⇒ số thứ tự trỏ sang câu khác, không dùng.
  const nhomLuc = (nhomTuoi as unknown as (ns: string, ngay: string) => string | null)(n.ns, ks.ngay);
  if ((nhomLuc === "u5" || nhomLuc === "c6" || nhomLuc === "c12" ? "tre" : "lon") !== bo) return trong;

  const chon = (cau: number): readonly string[] => {
    const v = ks.tl[String(cau)];
    const chu: readonly string[] = KHAO_SAT_CONG[bo][cau]?.[4] ?? [];
    return v === undefined ? [] : (Array.isArray(v) ? v : [v]).flatMap((i) => (chu[i] === undefined ? [] : [chu[i]!]));
  };
  const trung = (l: { bo: string; cau: number; khi: readonly string[] }) => l.bo === bo && chon(l.cau).some((c) => l.khi.includes(c));

  const dauNguc = trung({ ...CAU_DAU_HIEU.nguc, khi: KHI_DAU_NGUC });
  const khuon = dauNguc ? "dac-biet" : khuonGoc;
  const tuoi = tuoiTai(n.ns, homNay);
  const dong: Record<NhomGoiY, string[]> = { an: [], vd: [], ng: [] };
  const dauHieu = Object.values(CAU_DAU_HIEU).filter(trung).map((d) => d.muc);
  // Máy này chưa biết người đó có thai kỳ / bệnh nền hay không ⇒ không đẩy lời khuyên nào lên, chỉ giữ câu nhắc đi khám.
  if (thieuThaiKyBenhNen) return { khuon, dauHieu, dong };
  for (const l of LUAT_UU_TIEN) {
    const doan = l.dong[khuon];
    if (!doan || !trung(l) || (l.tuoiDuoi !== undefined && tuoi >= l.tuoiDuoi)) continue;
    const muc = khoiCua(khuon, l.nhom).muc.find((m) => m[1].includes(doan));
    if (muc && !dong[l.nhom].includes(muc[1])) dong[l.nhom].push(muc[1]);
  }
  return { khuon, dauHieu, dong };
}
