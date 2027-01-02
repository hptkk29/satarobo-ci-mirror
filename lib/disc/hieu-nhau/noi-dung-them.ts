import "server-only";
/**
 * CHỮ VIẾT THÊM khi đưa thiết kế DISC V3 vào sản phẩm: bản cho mầm non và tuổi teen, việc thử thứ hai khi hai người cùng phía, năm mục của báo cáo cá
 * nhân, trợ lý tình huống. Cùng trạng thái với `noi-dung.ts`: CHỜ chuyên gia duyệt, nằm sau cờ `DISC_GIA_DINH_V3_ENABLED`.
 */
import type { LoiTinhHuong, MaKhia, MaTinhHuong, Phia } from "./kieu";
import type { Bo4, CapPhia, O } from "./noi-dung";

type TheoPhia<T> = Readonly<Record<Phia, T>>;

/** Bé mầm non: không có bài vở để soát. */
export const VOI_BE: Partial<Record<MaKhia, Partial<Record<Phia, Partial<Record<O, { viec: string; noi: string }>>>>>> = {
  doi: { R: { a: { viec: "Nói rõ điều gì vẫn giữ nguyên.", noi: "Mai mình sang nhà bà. Con vẫn mang gấu theo nhé." }, b: { viec: "Báo trước một buổi.", noi: "Ăn cơm xong, {a} kể con nghe mai có gì khác nhé." } } },
  noi: { R: { b: { viec: "Hỏi về một chỗ cụ thể, rồi đợi.", noi: "Con muốn chơi tiếp hay nghỉ?" } } },
  lam: {
    L: { a: { viec: "Chỉ nhắc đúng một việc.", noi: "Mình cất nốt ba món này rồi chơi tiếp nhé." }, b: { viec: "Cất đồ cùng {b}, mỗi người vài món.", noi: "Con cất xe, {a} cất gạch nhé." } },
    R: { a: { viec: "Nói trước thế nào là đủ.", noi: "Xếp xong hàng này là đủ rồi con nhé." }, b: { viec: "Cho {b} thêm vài phút.", noi: "Con cứ làm. Kim dài đến số 12 mình xem nhé." } },
  },
};
export const LON_BE: Partial<Record<MaKhia, Partial<Record<CapPhia, Bo4>>>> = {
  lam: {
    LR: ["{B} còn xếp dở, {a} đã giục.", "Con làm chậm quá.", "Mình chưa xong mà.", "Nhanh lên, xong rồi mà."],
    RL: ["{B} chơi xong, đồ để nguyên đó.", "Con bừa bộn.", "Xong rồi mà vẫn bị nhắc.", "Đưa đây {a} làm cho nhanh."],
    RR: ["Xếp xong rồi vẫn sửa thêm.", "Con còn lo.", "Chắc là chưa đẹp.", "Xem lại lần nữa cho chắc."],
  },
};
export const LON_BE_THU: Partial<Record<MaKhia, Partial<Record<CapPhia, string>>>> = {
  quyet: { RL: "Lần sau con gọi {a} một tiếng trước nhé.", RR: "{A} thích ra sân hơn. Còn con?" },
  lam: { RR: "Đến đây là đẹp rồi. Mình cất đồ nhé." },
};

/** Con từ 12 tuổi. */
export const VOI_TEEN: Partial<Record<MaKhia, Partial<Record<Phia, Partial<Record<O, string>>>>>> = {
  ban: { L: { b: "Bạn mới của con là người thế nào?", a: "Nhóm con dạo này có gì vui không?" }, R: { a: "Con muốn rủ một bạn sang nhà không?" } },
  lam: { L: { a: "Còn hai việc nữa là xong. Con làm việc nào trước?" }, R: { a: "Đến đây là đủ rồi con. Nghỉ thôi." } },
};
export const LON_TEEN: Partial<Record<MaKhia, Partial<Record<CapPhia, Bo4>>>> = {
  ban: { LR: ["Đến chỗ đông, {b} ngồi một góc.", "Con không muốn hòa nhập.", "{A} bắt mình ra chào hỏi.", "Ra nói chuyện với mọi người đi!"] },
};

/** Hai người CÙNG phía: người thứ hai thử một việc khác, để lời khuyên hai chiều không giống nhau. */
export const LON_THU_2: Readonly<Record<MaKhia, TheoPhia<string>>> = {
  quyet: { L: "Để người kia chốt việc này.", R: "Hỏi người kia nghiêng về cách nào." },
  doi: { L: "Ghi thay đổi lên lịch chung.", R: "Nghĩ sẵn một phương án dự phòng." },
  noi: { L: "Nghe hết rồi mới nói ý mình.", R: "Hỏi người kia hôm nay thế nào." },
  lam: { L: "Xem lại phần người kia vừa làm.", R: "Hẹn trước lúc nào thì dừng." },
  ban: { L: "Giữ một buổi chỉ có nhà mình.", R: "Nhận gọi thay người kia một lần." },
};
export const CON_THU_2: Readonly<Record<MaKhia, TheoPhia<string>>> = {
  quyet: { L: "Để người kia chọn trước một lần.", R: "Hỏi người kia thích gì." },
  doi: { L: "Làm xong việc này rồi hẵng đổi.", R: "Rủ người kia thử cùng." },
  noi: { L: "Đếm đến ba rồi mới nói.", R: "Hỏi người kia có chuyện gì không." },
  lam: { L: "Đếm lại đồ trước khi cất.", R: "Chọn chỗ dừng rồi cùng nghỉ." },
  ban: { L: "Để người kia kể trước.", R: "Ngồi gần, chưa cần nói gì." },
};

/** Báo cáo cá nhân: mỗi mục đọc một khía cạnh. {b} = người được nói tới. */
export type MucCaNhan = { readonly ten: string; readonly khia: MaKhia; readonly L: string; readonly R: string };
export const MUC_CON: readonly MucCaNhan[] = [
  { ten: "Giao tiếp", khia: "ban", L: "Dễ mở lời. Hỏi chuyện bạn bè trước là {b} kể tiếp.", R: "Nói nhiều hơn khi ít người. Chọn lúc chỉ có hai người." },
  { ten: "Động lực", khia: "quyet", L: "Vào việc nhanh hơn khi được tự chọn một phần.", R: "Dễ bắt đầu hơn khi có sẵn hai cách để chọn." },
  { ten: "Học tập", khia: "lam", L: "Chia việc thành hai phần, mỗi phần xem lại một chỗ.", R: "Nói trước làm đến đâu là đủ." },
  { ten: "Khi góp ý", khia: "noi", L: "Nghe {b} nói hết lý do rồi mới góp ý.", R: "Góp ý riêng, mỗi lần một chuyện, rồi chờ." },
  { ten: "Khi thay đổi", khia: "doi", L: "Rủ {b} cùng nghĩ kế hoạch mới.", R: "Báo trước một buổi, nói rõ điều gì giữ nguyên." },
];
export const MUC_LON: readonly MucCaNhan[] = [
  { ten: "Giao tiếp", khia: "ban", L: "Dễ mở lời. Nhớ để người ít nói có lượt.", R: "Nói thoải mái hơn khi ít người." },
  { ten: "Động lực", khia: "quyet", L: "Vào việc nhanh khi được chốt một phần.", R: "Dễ bắt đầu hơn khi có người cùng quyết." },
  { ten: "Khi làm việc nhà", khia: "lam", L: "Hợp việc ngắn, xong gọn trong một lần.", R: "Hợp việc cần tìm hiểu trước." },
  { ten: "Khi góp ý", khia: "noi", L: "Nói thẳng được. Ghi nhận một điều trước đã.", R: "Hay cho qua. Chuyện nhỏ thì nói sớm." },
  { ten: "Khi thay đổi", khia: "doi", L: "Thích cái mới. Cả nhà cần được báo trước.", R: "Cần thời gian để quen. Nói rõ mình cần bao lâu." },
];
export const CHUA_RO = "Câu trả lời chưa nghiêng về phía nào. Cần quan sát thêm.";

/** «Có thể cần hỗ trợ»: việc cụ thể, không phải khiếm khuyết. */
export const HO_TRO_CON: Readonly<Record<MaKhia, TheoPhia<string>>> = {
  quyet: { L: "Tập chờ khi đến lượt người khác chọn.", R: "Tập nói ra mình muốn gì." },
  doi: { L: "Giữ một giờ cố định trong ngày.", R: "Được báo trước khi có thay đổi." },
  noi: { L: "Tập nghe hết câu rồi mới nói.", R: "Được hỏi riêng, không hỏi trước đông người." },
  lam: { L: "Xem lại một chỗ trước khi cất.", R: "Biết trước làm đến đâu là đủ." },
  ban: { L: "Tập nhường lượt kể.", R: "Có vài phút làm quen trước khi vào chỗ đông." },
};
export const HO_TRO_LON: Readonly<Record<MaKhia, TheoPhia<string>>> = {
  quyet: { L: "Hỏi ý trước khi chốt.", R: "Nói ý mình trước một lần." },
  doi: { L: "Báo trước một buổi khi muốn đổi.", R: "Được báo sớm khi lịch đổi." },
  noi: { L: "Ghi nhận một điều rồi mới góp ý.", R: "Nói ra khi chuyện còn nhỏ." },
  lam: { L: "Hỏi người kia cần bao lâu.", R: "Chốt trước lúc nào thì dừng." },
  ban: { L: "Hỏi trước khi rủ thêm người.", R: "Báo trước mình ở lại bao lâu." },
};

/* ── Trợ lý tình huống ───────────────────────────────────────────────────── */

export const TINH_HUONG: Readonly<Record<MaTinhHuong, string>> = {
  "khong-muon-hoc": "Con không muốn học",
  "ngai-chia-se": "Con ngại chia sẻ",
  "hai-con": "Hai con bất đồng",
  "kho-gop-y": "Con khó tiếp nhận góp ý",
};

/** Tình huống một con: đọc hai khía cạnh theo thứ tự, lấy khía cạnh nghiêng rõ hơn. */
export const LOI_TINH_HUONG: Readonly<Record<Exclude<MaTinhHuong, "hai-con">, { readonly khia: readonly [MaKhia, MaKhia]; readonly loi: Readonly<Partial<Record<MaKhia, TheoPhia<LoiTinhHuong>>>>; readonly chung: LoiTinhHuong }>> = {
  "khong-muon-hoc": {
    khia: ["lam", "quyet"],
    loi: {
      lam: {
        L: { dang: "{B} có thể thấy bài dài quá.", thu: "Chia bài thành hai phần ngắn, nghỉ năm phút ở giữa.", noi: "Con làm ba câu này thôi, rồi nghỉ năm phút nhé.", tranh: "Ngồi đó tới khi xong hết." },
        R: { dang: "{B} có thể chưa biết làm đến đâu là đủ.", thu: "Nói trước điểm dừng rồi hãy bắt đầu.", noi: "Hôm nay làm đến câu 5 là đủ rồi con nhé.", tranh: "Làm lại cho cẩn thận vào." },
      },
      quyet: {
        L: { dang: "{B} có thể muốn tự chọn lúc bắt đầu.", thu: "Giữ giờ xong, để {b} chọn giờ bắt đầu.", noi: "Tám giờ rưỡi là xong. Con bắt đầu lúc nào?", tranh: "Ngồi vào bàn ngay." },
        R: { dang: "{B} có thể chưa biết bắt đầu từ đâu.", thu: "Đưa hai việc để {b} chọn một.", noi: "Con làm Toán trước hay Tiếng Việt trước?", tranh: "Tự biết đường mà học chứ." },
      },
    },
    chung: { dang: "Câu trả lời của {b} chưa cho thấy lý do rõ. Có thể chỉ là {b} đang mệt.", thu: "Hỏi {b} thấy khó ở chỗ nào trước khi nhắc.", noi: "Bài hôm nay có chỗ nào con thấy khó?", tranh: "Lười thế thì học sao được." },
  },
  "ngai-chia-se": {
    khia: ["noi", "ban"],
    loi: {
      noi: {
        L: { dang: "{B} vốn hay nói ra. Lần này có thể chưa sẵn sàng.", thu: "Nói mình sẵn lòng nghe, để {b} chọn lúc.", noi: "Khi nào con muốn kể thì {a} nghe nhé.", tranh: "Có chuyện gì, nói ngay xem nào." },
        R: { dang: "{B} có thể cần lúc chỉ có hai người.", thu: "Hỏi riêng một chuyện nhỏ, rồi chờ.", noi: "Hôm nay có chuyện gì làm con cười không?", tranh: "Sao hỏi mà không nói?" },
      },
      ban: {
        L: { dang: "{B} có thể dễ kể hơn khi nói về bạn bè.", thu: "Hỏi chuyện bạn bè trước, chuyện của {b} sau.", noi: "Hôm nay con chơi với bạn nào?", tranh: "Điểm hôm nay thế nào, nói {a} nghe." },
        R: { dang: "{B} có thể đang mệt sau một ngày đông người.", thu: "Để {b} nghỉ một lúc rồi mới hỏi.", noi: "Con nghỉ đi. Ăn cơm xong mình nói chuyện.", tranh: "Vừa về đã ngồi im thế?" },
      },
    },
    chung: { dang: "Câu trả lời của {b} chưa cho thấy lý do rõ. Có thể {b} chưa biết kể từ đâu.", thu: "Kể một chuyện của mình trước.", noi: "Hôm nay {a} có chuyện này vui. Còn con?", tranh: "Có gì mà phải giấu?" },
  },
  "kho-gop-y": {
    khia: ["noi", "lam"],
    loi: {
      noi: {
        L: { dang: "{B} có thể muốn nói lý do trước.", thu: "Nghe hết lý do rồi mới góp ý.", noi: "Con nói trước đi, {a} nghe xong rồi nói.", tranh: "Đừng cãi nữa." },
        R: { dang: "{B} có thể nghe thấy, chỉ là chưa nói ra.", thu: "Góp ý riêng, mỗi lần đúng một chuyện.", noi: "{A} chỉ nói một chuyện thôi, con nghe nhé.", tranh: "Nói bao nhiêu lần rồi?" },
      },
      lam: {
        L: { dang: "{B} có thể nghĩ là mình đã xong việc.", thu: "Chỉ đúng một chỗ cần sửa.", noi: "Con sửa giúp {a} đúng chỗ này thôi.", tranh: "Làm lại từ đầu đi." },
        R: { dang: "{B} có thể đã tự thấy chỗ chưa ổn.", thu: "Hỏi {b} tự thấy chỗ nào trước.", noi: "Con thấy chỗ nào muốn sửa?", tranh: "Sai chỗ này rồi." },
      },
    },
    chung: { dang: "Câu trả lời của {b} chưa cho thấy lý do rõ. Có thể lúc đó {b} đang bực.", thu: "Đợi {b} dịu lại rồi mới nói.", noi: "Lát nữa mình nói chuyện này nhé.", tranh: "Nói là phải nghe." },
  },
};

/** Người lớn làm gì khi hai con bất đồng, theo khía cạnh rõ nhất của hai con. */
export const HOA_GIAI: Readonly<Record<MaKhia, { readonly thu: string; readonly noi: string }>> = {
  quyet: { thu: "Đổi lượt chọn, ghi ra giấy.", noi: "Hôm nay ai chọn trước, mai đến lượt người kia nhé." },
  doi: { thu: "Thống nhất luật trước khi chơi.", noi: "Hai con chốt luật rồi mình bắt đầu nhé." },
  noi: { thu: "Cho từng con nói một lượt, không ngắt lời.", noi: "Mỗi con nói một câu. {A} nghe cả hai." },
  lam: { thu: "Chia phần rõ trước khi làm.", noi: "Phần này của con, phần kia của em. Xong mình ghép lại nhé." },
  ban: { thu: "Cho mỗi con một chỗ riêng một lúc.", noi: "Mỗi con chơi riêng mười phút rồi mình chơi chung nhé." },
};
export const HOA_GIAI_TRANH = "Lớn thì phải nhường chứ.";
export const HOA_GIAI_CHUNG: LoiTinhHuong = {
  dang: "Câu trả lời của hai con chưa cho thấy khác nhau rõ ở đâu.",
  thu: "Tách hai con ra một lúc rồi hỏi từng con.",
  noi: "Mỗi con kể {a} nghe một lượt nhé.",
  tranh: HOA_GIAI_TRANH,
};
