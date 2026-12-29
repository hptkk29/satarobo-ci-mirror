/**
 * BÁO CÁO SỨC KHỎE CÁ NHÂN (Owner 29/12/2026, HEALTH-02/06). MỘT hàm THUẦN cho cả báo cáo demo ở trang công khai lẫn Cổng phụ huynh:
 * không đồng hồ, không ngẫu nhiên, không mạng ⇒ cùng đầu vào luôn ra cùng báo cáo; mỗi phần chỉ đọc câu của phần đó.
 *
 * Tám bước: đọc đầu vào → kiểm đủ → đối chiếu nguồn (WHO, AASM) → tìm điều đáng chú ý → LOẠI thứ không phù hợp → xếp hạng → lấy vài đề xuất kèm lý do
 * → gắn phiên bản quy tắc + căn cứ. Dị ứng và hạn chế vận động lọc TRƯỚC khi xếp hạng; chưa trả lời hai câu đó thì KHÔNG gợi ý món / môn.
 *
 * Không chẩn đoán, không nói «bình thường / bất thường / thiếu chất», không nhắc tăng giảm cân. Nhãn phân loại của WHO không đưa ra màn này.
 */
import { dienGiaiWho } from "../cong-cu/who/dien-giai";
import { nguKhuyen } from "../dong-co-goc";
import { thangTu } from "../khoang-tuoi";
import { chuCua, GIO_NGU, PHUT_VAN_DONG, type MaCau, type TraLoiBaoCao } from "./cau-hoi";
import { chuNguyenLieu, coKhongRo, nguyenLieu, nhomCua, thanhPhanCua, type MaNguyenLieu, type NhomChat } from "./nguyen-lieu";
import { HOAT_DONG_GIA_DINH, MON_AN, MON_VAN_DONG, type LoaiMon, type MonAn, type MonVanDong } from "./thu-vien";

/** Đổi quy tắc, ngưỡng hay thư viện ⇒ đổi mã này. */
export const PHIEN_BAN_QUY_TAC = "bao-cao/2026-12-30";

export type HoSoBaoCao = {
  ten: string;
  /** yyyy-mm-dd */
  ns: string;
  /** null = chưa biết ⇒ không so bảng theo giới. */
  gt: "nu" | "nam" | null;
  /** Người lớn: đang mang thai / cho con bú, có bệnh nền, hoặc từng đau tức ngực; `undefined` = chưa biết. */
  canHoiBacSi?: boolean;
  do: { ngay: string; cao: number; nang: number } | null;
  tl: TraLoiBaoCao;
};

export type Nguon = { ten: string; url: string };
export const NGUON_BAO_CAO = {
  ngu: { ten: "AASM 2016, khuyến nghị giờ ngủ cho trẻ em", url: "https://aasm.org/resources/pdf/pediatricsleepdurationconsensus.pdf" },
  nguLon: { ten: "AASM/SRS 2015, giờ ngủ người lớn", url: "https://aasm.org/seven-or-more-hours-of-sleep-per-night-a-health-necessity-for-adults/" },
  vanDong: { ten: "WHO 2020, hướng dẫn vận động", url: "https://www.who.int/publications/i/item/9789240015128" },
  duoi5: { ten: "WHO 2019, trẻ dưới 5 tuổi", url: "https://www.who.int/publications/i/item/9789241550536" },
  nepNgu: { ten: "CDC, About Sleep", url: "https://www.cdc.gov/sleep/about/index.html" },
  anUong: { ten: "WHO, Healthy diet", url: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet" },
  manHinh: { ten: "AAP, Kế hoạch dùng truyền thông gia đình", url: "https://www.healthychildren.org/English/fmp/Pages/MediaPlan.aspx" },
} as const satisfies Record<string, Nguon>;

export type ThanhSo = { dau: number; cuoi: number; cua: number; /** Vùng tham chiếu. */ tu: number; den: number; /** Vạch mốc (trung vị / mục tiêu). */ moc: number | null };
export type ChiSoBaoCao = {
  ma: "cao" | "nang" | "bmi" | "ngu" | "vd" | "mh" | "rau";
  ten: string;
  giaTri: string;
  donVi: string;
  /** Một câu so sánh; "" = chỉ ghi nhận, không so. */
  so: string;
  /** Mốc rất ngắn cho bản tóm tắt; "" = không có mốc. */
  moc: string;
  trangThai: "tot" | "de-y" | "ghi-nhan";
  thanh: ThanhSo | null;
  nguon: Nguon | null;
};
export type DieuChuY = { ma: string; tieuDe: string; duaTren: string; nhanXet: string; viec: string[]; nguon: Nguon };
export type GoiY = { id: string; ten: string; hinh: string; lyDo: string[]; cach: string; /** Chỉ môn vận động. */ anToan?: string };
export type MonGoiY = { id: string; ten: string; /** ĐỦ nguyên liệu kể cả gia vị, để ba mẹ tự đối chiếu. */ nguyenLieu: string; thay?: string; luuY?: string };
export type BuaAn = { bua: "sang" | "trua" | "toi" | "phu"; ten: string; mon: MonGoiY[]; /** Món thay được. */ doi: MonGoiY[]; /** Bữa này có những nhóm gì. */ coGi: string; lyDo: string };
/** `du` = có đề xuất · `chua-du` = cần trả lời thêm · `can-hoi` = hỏi bác sĩ trước, không gợi ý. */
export type PhanGoiY<T> = { trangThai: "du" | "chua-du" | "can-hoi"; muc: T[]; ghiChu: string; thieu: MaCau[] };
/** `ghiChu` = câu cảnh báo ngắn luôn hiện; `luuYDiUng` = giới hạn của việc lọc dị ứng, đọc kỹ hơn. */
export type PhanBua = PhanGoiY<BuaAn> & { luuYDiUng: string[] };
/** `nhip` = bắt đầu ở mức nào, theo lượng vận động đã khai. */
export type PhanTheThao = PhanGoiY<GoiY> & { nhip: string };
export type BaoCaoSucKhoe = {
  phienBan: string;
  thang: number;
  tuoiChu: string;
  tre: boolean;
  chiSo: ChiSoBaoCao[];
  diemSang: string[];
  chuY: DieuChuY[];
  theThao: PhanTheThao;
  bua: PhanBua;
  giaDinh: PhanGoiY<GoiY>;
  /** Trả lời được bao nhiêu / tổng số câu dành cho người này. */
  daTraLoi: number;
};

const so1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",").replace(",0", "");
const TUOI_CO_GOI_Y = 36;
/** Cách nói gọn của lựa chọn khi viết thành lý do. */
const THICH: Readonly<Record<string, string>> = { nhac: "nhảy múa", bong: "chơi bóng", xe: "đạp xe", nuoc: "chơi dưới nước", chay: "chạy nhảy", vot: "cầu lông", "khoe-kheo": "leo trèo", nhe: "chơi nhẹ nhàng", "thien-nhien": "cây cối" };
const THICH_MON: Readonly<Record<string, string>> = { com: "cơm và món mặn", nuoc: "món nước", banh: "bánh mì, xôi", "trai-cay": "trái cây" };

export function tuoiThanhChu(thang: number): string {
  if (thang < 24) return `${thang} tháng`;
  const du = thang % 12;
  return thang < 216 && du ? `${Math.floor(thang / 12)} tuổi ${du} tháng` : `${Math.floor(thang / 12)} tuổi`;
}

/** Xếp theo điểm giảm dần; bằng điểm thì giữ thứ tự thư viện. */
const xepHang = <T>(ds: readonly { x: T; diem: number }[]): T[] => ds.map((d, i) => ({ ...d, i })).sort((a, b) => b.diem - a.diem || a.i - b.i).map((d) => d.x);
const giao = (a: readonly string[], b: readonly string[]) => a.filter((x) => b.includes(x));

/** Lấy tối đa 3 theo hạng, ưu tiên món chạm tới một ý thích CHƯA có ở món đã chọn (không để ba gợi ý cùng một kiểu). */
function chonDaDang<T>(hang: readonly T[], y: (x: T) => readonly string[]): T[] {
  const con = [...hang];
  const chon: T[] = [];
  const daCo = new Set<string>();
  while (chon.length < 3 && con.length) {
    const i = Math.max(0, con.findIndex((x) => y(x).some((k) => !daCo.has(k))));
    const [x] = con.splice(i, 1) as [T];
    y(x).forEach((k) => daCo.add(k));
    chon.push(x);
  }
  return chon;
}

function phanChiSo(hs: HoSoBaoCao, thang: number, tre: boolean): { chiSo: ChiSoBaoCao[]; diemSang: string[]; chuY: { d: DieuChuY; diem: number }[] } {
  const { ten, tl } = hs;
  const chiSo: ChiSoBaoCao[] = [];
  const diemSang: string[] = [];
  const chuY: { d: DieuChuY; diem: number }[] = [];

  if (hs.do) {
    const { cao, nang, ngay } = hs.do;
    // Tuổi tại NGÀY ĐO, không phải hôm nay: số đo cũ mà so với tuổi mới là so sai.
    const thangDo = thangTu(hs.ns, ngay) ?? thang;
    const c = tre && hs.gt ? dienGiaiWho("cao", hs.gt, thangDo, cao) : null;
    const nguon = c ? { ten: c.bang.ten, url: c.bang.url } : null;
    if (c) {
      const lech = cao - c.trungVi;
      chiSo.push({
        ma: "cao",
        ten: "Chiều cao",
        giaTri: so1(cao),
        donVi: "cm",
        so: `Trung vị WHO của bé ${hs.gt === "nu" ? "gái" : "trai"} ${tuoiThanhChu(thangDo)}: ${so1(c.trungVi)} cm. ${Math.abs(lech) < 0.05 ? "Vừa đúng mốc giữa." : `${ten} ${lech > 0 ? "cao hơn" : "thấp hơn"} mốc giữa ${so1(Math.abs(lech))} cm.`} Mốc này để tham khảo, không phải chỉ tiêu.`,
        moc: `Mốc giữa ${so1(c.trungVi)} cm`,
        trangThai: "ghi-nhan",
        thanh: { dau: c.trungVi - 1.5 * (c.trungVi - c.tru2), cuoi: c.trungVi + 1.5 * (c.cong2 - c.trungVi), cua: cao, tu: c.tru2, den: c.cong2, moc: c.trungVi },
        nguon,
      });
    } else {
      chiSo.push({ ma: "cao", ten: "Chiều cao", giaTri: so1(cao), donVi: "cm", so: tre && !hs.gt ? "Cần biết giới tính để so với bảng WHO." : "", moc: "", trangThai: "ghi-nhan", thanh: null, nguon: null });
    }
    chiSo.push({ ma: "nang", ten: "Cân nặng", giaTri: so1(nang), donVi: "kg", so: tre ? "Cân nặng cần đọc cùng chiều cao và nhiều lần đo, nên không có con số phải đạt." : "", moc: "", trangThai: "ghi-nhan", thanh: null, nguon: null });
    if (tre && hs.gt) {
      const bmi = nang / Math.pow(cao / 100, 2);
      const b = dienGiaiWho("bmi", hs.gt, thangDo, bmi);
      const ngoaiCao = c !== null && (cao < c.tru2 || cao > c.cong2);
      const ngoaiBmi = b !== null && (b.z < -2 || b.z > (thangDo > 60 ? 1 : 2));
      if (c && (ngoaiCao || ngoaiBmi)) {
        chuY.push({
          diem: 100,
          d: {
            ma: "so-do",
            tieuDe: "Mang số đo này cho bác sĩ nhi xem",
            duaTren: `Cao ${so1(cao)} cm, nặng ${so1(nang)} kg, so với bảng WHO cùng tuổi và giới`,
            nhanXet: `Số đo của ${ten} khác khá nhiều so với đa số trẻ cùng tuổi. Một lần đo chưa nói lên điều gì; bác sĩ sẽ xem cả đường tăng trưởng.`,
            viec: ["Đo lại vào buổi sáng, bỏ giày, đứng sát tường, rồi ghi vào sổ.", "Mang các lần đo tới trạm y tế hoặc bác sĩ nhi ở lần khám gần nhất. Không tự cho con ăn kiêng."],
            nguon: nguon!,
          },
        });
      }
    }
  }

  const ma = (id: MaCau) => tl[id]?.[0];
  const gio = GIO_NGU[ma("ngu") ?? ""];
  const mh = ma("mh");
  const mhNhieu = mh !== undefined && (thang < 60 ? mh !== "duoi1" : tre && (mh === "2-3" || mh === "tren3"));
  if (gio !== undefined) {
    const [tu, den] = nguKhuyen(thang) as [number, number];
    const nguon = tre ? NGUON_BAO_CAO.ngu : NGUON_BAO_CAO.nguLon;
    const thieu = gio < tu;
    const lech = ma("nguDeu") === "lech";
    chiSo.push({
      ma: "ngu",
      ten: "Giấc ngủ",
      giaTri: ma("ngu") === "6" ? "≤ 6" : ma("ngu") === "13" ? "≥ 13" : String(gio),
      donVi: "giờ mỗi đêm, ước chừng",
      moc: `Nên ${tu}–${den} giờ`,
      so: `Khuyến nghị cho ${tuoiThanhChu(thang)}: ${tu}–${den} giờ${thang < 72 ? ", tính cả ngủ trưa" : ""}.${gio === tu ? " Câu trả lời đang ở đầu thấp của khoảng này." : ""}`,
      trangThai: thieu ? "de-y" : gio <= den ? "tot" : "ghi-nhan",
      thanh: { dau: Math.min(5, tu - 2), cuoi: den + 2, cua: gio, tu, den, moc: null },
      nguon,
    });
    if (thieu) {
      chuY.push({
        diem: 60 + 10 * (tu - gio),
        d: {
          ma: "ngu-thieu",
          tieuDe: "Giờ ngủ đang dưới khoảng khuyến nghị",
          duaTren: `Khai ngủ ${chuCua("ngu", ma("ngu")!)}; khuyến nghị ${tu}–${den} giờ`,
          nhanXet: `Đây là ước chừng từ câu trả lời, ba mẹ ghi giờ ngủ vài hôm để biết chắc hơn.${mhNhieu ? ` Trong khi đó, màn hình giải trí đang chiếm ${chuCua("mh", mh!).toLowerCase()} mỗi ngày: có thể bắt đầu dời từ đó.` : ""}`,
          viec: [`Tuần này lên giường sớm hơn 15 phút. Giữ được ba đêm thì sớm thêm 15 phút nữa, tới khi vào khoảng ${tu}–${den} giờ.`, "Tắt và cất điện thoại, máy tính bảng ít nhất 30 phút trước giờ ngủ."],
          nguon,
        },
      });
    } else if (!lech && gio <= den) diemSang.push(`Ngủ ${chuCua("ngu", ma("ngu")!)}, nằm trong khoảng khuyến nghị ${tu}–${den} giờ.`);
    if (lech) {
      chuY.push({
        diem: 55,
        d: {
          ma: "ngu-lech",
          tieuDe: thieu ? "Giờ đi ngủ mỗi hôm một khác" : "Ngủ đủ giờ, nhưng giờ giấc chưa đều",
          duaTren: "Khai giờ đi ngủ lệch nhau hơn 1 giờ giữa các ngày",
          nhanXet: `Khi giờ ngủ đổi liên tục, cơ thể khó quen nhịp. Nhà mình có thể thấy rõ nhất vào tối Chủ nhật và sáng thứ Hai.`,
          viec: ["Chốt giờ thức dậy trước: cuối tuần dậy muộn hơn ngày thường nhiều nhất 1 giờ.", "Giữ ba việc cùng thứ tự mỗi tối: đánh răng, chuẩn bị cặp, đọc sách."],
          nguon: NGUON_BAO_CAO.nepNgu,
        },
      });
    }
  }

  if (tre) {
    const phut = PHUT_VAN_DONG[ma("vd") ?? ""];
    if (phut !== undefined && thang >= TUOI_CO_GOI_Y) {
      const thieu = 60 - phut;
      const nguon = thang < 60 ? NGUON_BAO_CAO.duoi5 : NGUON_BAO_CAO.vanDong;
      chiSo.push({
        ma: "vd",
        ten: "Vận động vừa đến mạnh",
        giaTri: phut === 15 ? "≤ 15" : phut === 90 ? "> 60" : String(phut),
        donVi: "phút mỗi ngày, ước chừng",
        moc: "Nên từ 60 phút",
        so: thang < 60 ? "Khuyến nghị 3–4 tuổi: 180 phút hoạt động mỗi ngày, trong đó ít nhất 60 phút vừa đến mạnh." : "Khuyến nghị 5–17 tuổi: trung bình 60 phút mỗi ngày.",
        trangThai: thieu > 0 ? "de-y" : "tot",
        thanh: { dau: 0, cuoi: 100, cua: phut, tu: 60, den: 100, moc: 60 },
        nguon,
      });
      if (thieu > 0)
        chuY.push({
          diem: 40 + thieu / 2,
          d: {
            ma: "van-dong-thieu",
            tieuDe: "Vận động mỗi ngày đang dưới mốc 60 phút",
            duaTren: `Khai vận động ${chuCua("vd", ma("vd")!)} mỗi ngày; khuyến nghị 60 phút`,
            nhanXet: `${thieu <= 15 ? "Theo câu trả lời thì đã gần tới mốc. Thêm một lượt chơi ở sân là đáng kể." : "Không cần liền một mạch: nhiều đợt ngắn trong ngày cộng lại vẫn tính."}${mhNhieu ? ` ${ten} đang có ${chuCua("mh", mh!).toLowerCase()} màn hình giải trí mỗi ngày, có thể đổi một phần sang chơi.` : ""}`,
            viec: thieu <= 15 ? ["Thêm một đợt chơi ngắn ngay sau giờ tan học, trước khi ngồi vào bàn."] : ["Thêm hai đợt chơi ngắn: sau giờ tan học và sau bữa tối.", "Cuối tuần chọn một buổi chơi dài hơn."],
            nguon,
          },
        });
      else diemSang.push("Vận động mỗi ngày từ 60 phút trở lên.");
    }
  } else {
    const v = ma("vdTuan");
    if (v) {
      const thieu = v === "duoi60" || v === "60-149";
      const cua = { duoi60: 30, "60-149": 105, "150-300": 225, tren300: 320 }[v] ?? 0;
      chiSo.push({ ma: "vd", ten: "Vận động", giaTri: chuCua("vdTuan", v).replace(" phút", ""), donVi: "phút mỗi tuần", so: "Khuyến nghị người lớn: 150–300 phút vận động vừa mỗi tuần.", moc: "Nên 150–300 phút", trangThai: thieu ? "de-y" : "tot", thanh: { dau: 0, cuoi: 360, cua, tu: 150, den: 300, moc: null }, nguon: NGUON_BAO_CAO.vanDong });
      if (thieu)
        chuY.push({
          diem: v === "duoi60" ? 65 : 50,
          d: {
            ma: "van-dong-thieu",
            tieuDe: "Vận động trong tuần chưa tới 150 phút",
            duaTren: `Khai ${chuCua("vdTuan", v).toLowerCase()} mỗi tuần; khuyến nghị 150–300 phút`,
            nhanXet: v === "duoi60" ? "Bắt đầu từ mức thấp thì tăng dần dễ giữ hơn đặt ngay mục tiêu 150 phút." : "Đã có nền sẵn. Thêm một đến hai buổi ngắn là chạm mốc.",
            viec: hs.canHoiBacSi !== false ? ["Hỏi bác sĩ mức vận động phù hợp trước khi tăng."] : v === "duoi60" ? ["Tuần này đi bộ nhanh ba lần, mỗi lần 10 phút, sau bữa tối."] : ["Thêm hai buổi đi bộ nhanh 20 phút trong tuần."],
            nguon: NGUON_BAO_CAO.vanDong,
          },
        });
      else diemSang.push("Vận động trong tuần đã qua mốc 150 phút.");
    }
  }

  if (mh) {
    chiSo.push({
      ma: "mh",
      ten: "Màn hình giải trí",
      giaTri: chuCua("mh", mh).replace(/ giờ$/, ""),
      donVi: "giờ mỗi ngày",
      so: thang < 24 ? "Dưới 2 tuổi: WHO khuyên không xem màn hình thụ động." : thang < 60 ? "Khuyến nghị 2–4 tuổi: nhiều nhất 1 giờ, càng ít càng tốt." : tre ? "Không có một con số chung cho mọi trẻ tuổi này; quan trọng là không lấn giờ ngủ và giờ chơi." : "",
      moc: thang < 24 ? "Chưa nên xem" : thang < 60 ? "Nhiều nhất 1 giờ" : "",
      trangThai: mhNhieu ? "de-y" : "ghi-nhan",
      thanh: null,
      nguon: thang < 60 ? NGUON_BAO_CAO.duoi5 : tre ? NGUON_BAO_CAO.manHinh : null,
    });
    if (mhNhieu)
      chuY.push({
        diem: 45,
        d: {
          ma: "man-hinh",
          tieuDe: `Màn hình giải trí ${chuCua("mh", mh).toLowerCase()} mỗi ngày`,
          duaTren: `Khai xem giải trí ${chuCua("mh", mh).toLowerCase()} mỗi ngày`,
          nhanXet: `Cắt hẳn thường gây cãi nhau. Dời giờ xem và đổi một phần sang việc ${ten} thích sẽ dễ giữ hơn.`,
          viec: ["Chốt với nhau hai khung không màn hình: trong bữa ăn và ít nhất 30 phút trước khi ngủ.", "Hẹn trước giờ tắt bằng đồng hồ, để đồng hồ nhắc thay cho ba mẹ."],
          nguon: thang < 60 ? NGUON_BAO_CAO.duoi5 : NGUON_BAO_CAO.manHinh,
        },
      });
  }

  const rau = ma("rau");
  if (rau) {
    const it = rau !== "6-7";
    chiSo.push({ ma: "rau", ten: "Bữa có rau", giaTri: rau.replace("-", "–"), donVi: "ngày trong tuần", so: "WHO khuyên ăn rau và trái cây mỗi ngày.", moc: "Nên có mỗi ngày", trangThai: it ? "de-y" : "tot", thanh: null, nguon: NGUON_BAO_CAO.anUong });
    if (it)
      chuY.push({
        diem: rau === "0-2" ? 52 : 35,
        d: {
          ma: "rau-it",
          tieuDe: rau === "0-2" ? "Rau mới có mặt trong 0–2 ngày mỗi tuần" : "Vài ngày trong tuần bữa ăn chưa có rau",
          duaTren: `Khai ăn rau ở bữa chính ${chuCua("rau", rau)} trong 7 ngày qua`,
          nhanXet: "Tăng số ngày có rau trước, chưa cần tăng lượng. Một bát canh cũng tính là một lần.",
          viec: [rau === "0-2" ? "Tuần này nhắm bốn bữa tối có một món rau hoặc canh rau." : "Chọn hai ngày hay thiếu rau nhất, nấu sẵn một nồi canh.", `Để ${ten} chọn một trong hai loại rau lúc đi chợ.`],
          nguon: NGUON_BAO_CAO.anUong,
        },
      });
    else diemSang.push("Hầu như ngày nào bữa ăn cũng có rau.");
  }
  return { chiSo, diemSang, chuY };
}

/** Người lớn mà chưa biết có bệnh nền / thai kỳ ⇒ chưa gợi ý, không coi như khỏe. */
const chuaRoTinhTrang = (hs: HoSoBaoCao, thang: number) => thang >= 216 && hs.canHoiBacSi === undefined;
const CAN_TINH_TRANG = (ten: string) => `Máy này chưa biết ${ten} có bệnh nền, đang dùng thuốc hay mang thai không. Bổ sung ở phần thông tin của ${ten} rồi mục này sẽ hiện.`;

/** Câu mở đầu theo lượng vận động đã khai: người ít vận động bắt đầu nhẹ, người đã quen thì đổi môn chứ không tăng dồn. */
function nhipBatDau(tl: TraLoiBaoCao, ten: string): string {
  const v = tl.vd?.[0] ?? tl.vdTuan?.[0];
  if (v === undefined) return "";
  if (["15", "30", "duoi60"].includes(v)) return `${ten} đang vận động ít: hai tuần đầu chọn một môn, mỗi lần 10–15 phút rồi tăng dần.`;
  if (["45", "60-149"].includes(v)) return `${ten} đã gần tới mốc khuyến nghị: thêm một đến hai buổi ngắn trong tuần là hợp.`;
  return `${ten} đã vận động đều: đổi qua lại giữa các môn và để một ngày nghỉ trong tuần.`;
}

function phanTheThao(hs: HoSoBaoCao, thang: number): PhanTheThao {
  const { tl, ten } = hs;
  const hc = tl.hanChe;
  if (thang < TUOI_CO_GOI_Y) return { trangThai: "chua-du", muc: [], ghiChu: "Dưới 3 tuổi, chơi tự do cùng người lớn nhiều lần trong ngày là đủ; phần gợi ý môn dành cho từ 3 tuổi.", thieu: [], nhip: "" };
  if (chuaRoTinhTrang(hs, thang)) return { trangThai: "chua-du", muc: [], ghiChu: CAN_TINH_TRANG(ten), thieu: [], nhip: "" };
  if (hs.canHoiBacSi || hc?.includes("bac-si") || hc?.includes("chan-thuong"))
    return { trangThai: "can-hoi", muc: [], ghiChu: `Theo thông tin đã khai, ${ten} nên hỏi bác sĩ trước khi chọn môn, nên phần này không gợi ý môn nào.`, thieu: [], nhip: "" };
  const thieu = (["thich", "hanChe"] as const).filter((k) => !tl[k]);
  if (thieu.length) return { trangThai: "chua-du", muc: [], ghiChu: "Trả lời thêm sở thích và điều cần tránh khi vận động để có gợi ý riêng.", thieu, nhip: "" };
  const thich = tl.thich!;
  const khongThich = tl.khongThich ?? [];
  const du = MON_VAN_DONG.filter(
    (m) =>
      thang >= m.tuTuoi * 12 &&
      giao(m.tranh, khongThich).length === 0 &&
      (m.can.length === 0 || giao(m.can, tl.dungCu ?? []).length > 0) &&
      (!tl.cho || giao(m.cho, tl.cho).length > 0) &&
      !(hc!.includes("khop") && m.nhay) &&
      !(hc!.includes("hen") && m.gangSuc),
  );
  /** Nhà chỉ rảnh buổi tối ⇒ môn làm được trong nhà lên trước; rảnh cuối tuần ⇒ môn ngoài trời lên trước. Chỉ là điểm cộng, không loại môn. */
  const hopLich = (m: MonVanDong) => (!!tl.ranh?.includes("cuoi-tuan") && m.cho.some((c) => c !== "trong")) || (!!tl.ranh?.includes("toi") && m.cho.includes("trong"));
  const hang = xepHang(
    du.map((m) => ({
      x: m,
      diem: 4 * Math.min(2, giao(m.thich, thich).length) + 2 * Math.min(1, giao(m.kieu, tl.kieu ?? []).length) + (hopLich(m) ? 1 : 0),
    })).filter((d) => giao(d.x.thich, thich).length > 0),
  );
  const muc = chonDaDang(hang, (m) => giao(m.thich, thich))
    .map((m): GoiY => {
      const cho = giao(m.cho, tl.cho ?? []);
      return {
        id: m.id,
        ten: m.ten,
        hinh: m.hinh,
        cach: m.batDau,
        anToan: m.anToan,
        lyDo: [
          `${ten} thích ${giao(m.thich, thich).map((x) => THICH[x]).join(" và ")}`,
          ...giao(m.kieu, tl.kieu ?? []).slice(0, 1).map((k) => (k === "mot-minh" ? "chơi một mình được" : k === "ban" ? "chơi cùng nhóm bạn" : "cả nhà chơi cùng được")),
          ...giao(m.can, tl.dungCu ?? []).map((k) => `nhà đã có ${chuCua("dungCu", k).toLowerCase()}`),
          ...(m.can.length === 0 && cho.includes("trong") ? ["làm ngay trong nhà, không cần dụng cụ"] : []),
        ],
      };
    });
  if (muc.length === 0) return { trangThai: "chua-du", muc: [], ghiChu: "Chưa có môn nào vừa khớp sở thích, chỗ chơi và đồ đang có. Ba mẹ thử chọn thêm chỗ chơi hoặc dụng cụ.", thieu: ["cho", "dungCu"], nhip: "" };
  const loai = [hc!.includes("khop") ? "các môn chạy nhảy, tiếp đất mạnh" : "", hc!.includes("hen") ? "các môn chạy gắng sức liên tục" : ""].filter(Boolean);
  const hen = hc!.includes("hen") ? ` Khi chơi, ${ten} mang theo thuốc bác sĩ đã kê; ho, khò khè hay khó thở thì dừng ngay.` : "";
  return { trangThai: "du", muc, nhip: nhipBatDau(tl, ten), ghiChu: loai.length ? `Đã bỏ ${loai.join(" và ")} theo thông tin đã khai. Hỏi bác sĩ mức vận động phù hợp trước khi bắt đầu.${hen}` : "", thieu: [] };
}

const TP_CHAY = ["heo", "bo", "ga", "ca", "tom-cua", "nuoc-mam"];
const CHU_NHOM: Readonly<Record<NhomChat, string>> = { bot: "tinh bột", dam: "chất đạm", rau: "rau", qua: "trái cây", sua: "sữa" };
const THU_TU_NHOM: readonly NhomChat[] = ["bot", "dam", "rau", "qua", "sua"];
const noi = (ds: readonly string[]) => (ds.length < 2 ? ds.join("") : `${ds.slice(0, -1).join(", ")} và ${ds.at(-1)}`);
/** Nguồn đạm chính, để ba bữa trong ngày không lặp. */
const damChinh = (m: MonAn | undefined): MaNguyenLieu | undefined => m?.nl.find((x) => nguyenLieu(x).nhom === "dam");

function phanBua(hs: HoSoBaoCao, thang: number): PhanBua {
  const { tl, ten } = hs;
  const rong = (trangThai: "chua-du" | "can-hoi", ghiChu: string, thieu: MaCau[] = []): PhanBua => ({ trangThai, muc: [], ghiChu, thieu, luuYDiUng: [] });
  if (thang < TUOI_CO_GOI_Y) return rong("chua-du", "Dưới 3 tuổi cần cách chế biến riêng theo tuổi; ba mẹ theo hướng dẫn của bác sĩ nhi.");
  if (chuaRoTinhTrang(hs, thang)) return rong("chua-du", CAN_TINH_TRANG(ten));
  if (hs.canHoiBacSi) return rong("can-hoi", `Theo thông tin đã khai, chế độ ăn của ${ten} nên theo bác sĩ, nên phần này không gợi ý món.`);
  if (!tl.diUng) return rong("chua-du", "Cần biết dị ứng thực phẩm trước khi gợi ý món.", ["diUng"]);
  if (tl.diUng.includes("khac")) return rong("can-hoi", `${ten} có dị ứng ngoài danh sách nên không lọc được. Ba mẹ theo danh sách món bác sĩ đã dặn.`);
  const diUng = tl.diUng.filter((x) => x !== "khong");
  const bo = new Set<string>(diUng);
  if (bo.has("ca")) bo.add("nuoc-mam");
  for (const k of tl.khongAn ?? []) (k === "chay" ? TP_CHAY : [k]).forEach((x) => bo.add(x));
  const hopNl = (nl: readonly MaNguyenLieu[]) => !thanhPhanCua(nl).some((t) => bo.has(t)) && !(diUng.length > 0 && coKhongRo(nl));
  const thich = tl.mon ?? [];
  const thieuRau = tl.rau?.[0] === "0-2" || tl.rau?.[0] === "3-5";
  // LOẠI trước, rồi mới xếp hạng: hợp kiểu ăn > quen thuộc > có rau hoặc trái cây ngay trong món.
  const lay = (loai: LoaiMon): MonAn[] =>
    xepHang(
      MON_AN.filter((m) => m.loai === loai && thang >= (m.tuTuoi ?? 3) * 12 && hopNl(m.nl)).map((m) => {
        const nhom = nhomCua(m.nl);
        const mot = loai === "sang" || loai === "to";
        return { x: m, diem: 3 * Math.min(1, giao(m.kieu, thich).length) + m.quen + (mot && (nhom.includes("rau") || nhom.includes("qua")) ? 1 : 0) + (mot && thieuRau && nhom.includes("rau") ? 1 : 0) };
      }),
    );
  const ra = (m: MonAn): MonGoiY => {
    const thay = m.thay?.bang.filter((x) => hopNl([x])).map((x) => nguyenLieu(x).ten) ?? [];
    return {
      id: m.id,
      ten: m.ten,
      nguyenLieu: chuNguyenLieu(m.nl),
      ...(thay.length ? { thay: `Không có ${nguyenLieu(m.thay!.bo).ten} thì dùng ${thay.join(" hoặc ")}` } : {}),
      ...(m.luuY && thang < (m.luuYDuoi ?? 12) * 12 ? { luuY: m.luuY } : {}),
    };
  };
  const [sang, man, rau, canh, to, phu] = (["sang", "man", "rau", "canh", "to", "phu"] as const).map(lay) as [MonAn[], MonAn[], MonAn[], MonAn[], MonAn[], MonAn[]];
  // Thích món nước mà không chọn cơm ⇒ bữa trưa là một tô; bữa tối vẫn là mâm cơm chung cả nhà.
  const truaTo = thich.includes("nuoc") && !thich.includes("com") && to.length > 0;
  /** Món đứng đầu có nguồn đạm chưa dùng trong ngày; hết thì lấy món chưa dùng. */
  const khacDam = (ds: readonly MonAn[], daCo: readonly (MonAn | undefined)[]) => {
    const dam = new Set(daCo.map(damChinh));
    return ds.find((m) => !dam.has(damChinh(m))) ?? ds.find((m) => !daCo.includes(m));
  };
  const s1 = sang[0];
  const t1 = khacDam(truaTo ? to : man, [s1]);
  const c1 = khacDam(man, [s1, t1]);
  // Món sáng chưa có rau hay trái cây ⇒ ăn kèm một phần trái cây.
  const thieuTuoi = s1 && !nhomCua(s1.nl).some((n) => n === "rau" || n === "qua");
  const kem = thieuTuoi ? phu.find((m) => m.id === "chuoi") : undefined;
  const p1 = phu.find((m) => m !== kem);
  const daDung = new Set([t1, c1]);
  const doiMan = man.filter((m) => !daDung.has(m));
  const dung = (bua: BuaAn["bua"], tenBua: string, mam: boolean, mon: (MonAn | undefined)[], doi: readonly MonAn[]): BuaAn => {
    const co = mon.filter((m): m is MonAn => !!m);
    const nhom = new Set(co.flatMap((m) => nhomCua(m.nl)));
    if (mam) nhom.add("bot");
    const hop = mam ? (thich.includes("com") ? "com" : undefined) : giao(co[0]?.kieu ?? [], thich)[0];
    return {
      bua,
      ten: tenBua,
      mon: co.map(ra),
      doi: doi.map(ra),
      coGi: co.length ? `Có ${noi(THU_TU_NHOM.filter((n) => nhom.has(n)).map((n) => CHU_NHOM[n]))}` : "",
      lyDo: [hop ? `${ten} thích ${THICH_MON[hop]}` : "", thieuRau && bua === "trua" && nhom.has("rau") ? "có rau ngay trong bữa vì tuần qua còn ngày thiếu rau" : ""].filter(Boolean).join("; "),
    };
  };
  const muc: BuaAn[] = [
    dung("sang", "Bữa sáng", false, [s1, kem], sang.filter((m) => m !== s1).slice(0, 2)),
    truaTo ? dung("trua", "Bữa trưa", false, [t1], to.filter((m) => m !== t1).slice(0, 2)) : dung("trua", "Bữa trưa, ăn với cơm", true, [t1, rau[0], canh[0]], doiMan.slice(0, 2)),
    dung("toi", "Bữa tối, ăn với cơm", true, [c1, rau[1], canh[1]], doiMan.slice(truaTo ? 0 : 2, truaTo ? 2 : 4)),
    dung("phu", "Bữa phụ", false, [p1], phu.filter((m) => m !== p1 && m !== kem).slice(0, 2)),
  ];
  const chuDiUng = diUng.map((x) => chuCua("diUng", x).toLowerCase()).join(", ");
  return {
    trangThai: "du",
    muc,
    thieu: [],
    ghiChu: diUng.length ? `Đã lọc các món có ${chuDiUng} theo công thức nấu ở nhà, nhưng không thể bảo đảm loại hết. Ba mẹ vẫn cần đọc nhãn gia vị và tránh lẫn khi nấu.` : "",
    luuYDiUng: diUng.length
      ? [
          `Danh sách này lọc theo nguyên liệu khai trong từng món${diUng.includes("ca") ? ", kể cả nước mắm" : ""}${diUng.includes("dau-nanh") || diUng.includes("lua-mi") ? ", kể cả nước tương" : ""}. Công thức mỗi nhà mỗi khác nên không thể bảo đảm loại hết.`,
          "Đọc nhãn nước mắm, nước tương, hạt nêm, dầu ăn, bánh và đồ chế biến sẵn mỗi lần mua, vì nhà sản xuất có thể đổi thành phần.",
          "Dùng thớt, dao, chảo, dầu chiên riêng: một ít thức ăn dính sang cũng có thể gây phản ứng. Món mua ngoài thì hỏi người bán.",
          `Nếu ${ten} từng phản ứng nặng, hỏi bác sĩ trước khi thử món mới.`,
        ]
      : [],
  };
}

function phanGiaDinh(hs: HoSoBaoCao, thang: number, monDaChon: readonly string[]): PhanGoiY<GoiY> {
  const { tl, ten } = hs;
  const thieu = (["cung", "ranh"] as const).filter((k) => !tl[k]);
  if (thieu.length) return { trangThai: "chua-du", muc: [], ghiChu: "Cho biết ai hay rảnh cùng và rảnh lúc nào để có gợi ý vừa lịch nhà mình.", thieu };
  // Chưa trả lời câu «cần tránh» cũng coi như có hạn chế: chỉ gợi ý việc nhẹ.
  const nhe = hs.canHoiBacSi === true || chuaRoTinhTrang(hs, thang) || !tl.hanChe || tl.hanChe.some((x) => x !== "khong") || thang < TUOI_CO_GOI_Y;
  const muc = xepHang(
    HOAT_DONG_GIA_DINH.filter(
      (h) =>
        giao(h.cung, tl.cung!).length > 0 &&
        giao(h.ranh, tl.ranh!).length > 0 &&
        (h.can.length === 0 || giao(h.can, tl.dungCu ?? []).length > 0) &&
        giao(h.tranh, tl.khongThich ?? []).length === 0 &&
        !(nhe && h.gangSuc) &&
        !(h.trungMon && monDaChon.includes(h.trungMon)),
    ).map((h) => ({ x: h, diem: 3 * giao(h.thich, tl.thich ?? []).length + (h.can.length ? 1 : 0) })),
  )
    .slice(0, 3)
    .map((h, i): GoiY => {
      // Xoay người đi cùng để việc không dồn vào một người.
      const ai = giao(h.cung, tl.cung!);
      const nguoi = chuCua("cung", ai[i % ai.length]!).toLowerCase();
      const hop = giao(h.thich, tl.thich ?? []);
      return {
        id: h.id,
        ten: h.ten.replace("{ai}", nguoi),
        hinh: h.hinh,
        cach: h.cach,
        lyDo: [`${nguoi} rảnh ${giao(h.ranh, tl.ranh!)[0] === "toi" ? "buổi tối" : "cuối tuần"}`, ...(hop.length ? [`${ten} thích ${THICH[hop[0]!]}`] : [])],
      };
    });
  return { trangThai: muc.length ? "du" : "chua-du", muc, ghiChu: muc.length ? "" : "Chưa có hoạt động nào vừa với các lựa chọn này. Ba mẹ thử chọn thêm người đi cùng.", thieu: muc.length ? [] : ["cung"] };
}

/** `homNay` yyyy-mm-dd. Ngày sinh không dùng được ⇒ null. */
export function taoBaoCao(hs: HoSoBaoCao, homNay: string): BaoCaoSucKhoe | null {
  const thang = thangTu(hs.ns, homNay);
  if (thang === null || thang < 0) return null;
  const tre = thang < 216;
  const { chiSo, diemSang, chuY } = phanChiSo(hs, thang, tre);
  const theThao = phanTheThao(hs, thang);
  return {
    phienBan: PHIEN_BAN_QUY_TAC,
    thang,
    tuoiChu: tuoiThanhChu(thang),
    tre,
    chiSo,
    diemSang,
    chuY: xepHang(chuY.map(({ d, diem }) => ({ x: d, diem }))).slice(0, 3),
    theThao,
    bua: phanBua(hs, thang),
    giaDinh: phanGiaDinh(hs, thang, theThao.muc.map((m) => m.id)),
    daTraLoi: Object.keys(hs.tl).length,
  };
}
