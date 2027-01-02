import "server-only";
/**
 * CHỮ CỦA PHẦN «HIỂU NHAU» (DISC V3, thiết kế đã duyệt 30/12/2026). Bê nguyên từ bản mẫu `docs/goc-gia-dinh/redesign-3012/prototype-disc-v3`.
 *
 * 🔴 CHƯA có chữ ký chuyên gia tâm lý ⇒ mọi màn dùng tệp này nằm sau cờ `DISC_GIA_DINH_V3_ENABLED` (mặc định TẮT).
 *  · L / R là hai phía của một khía cạnh, không phía nào tốt hơn.
 *  · Câu nói về suy nghĩ của người khác luôn hiện dưới nhãn «có thể nghĩ».
 *  · Chỗ điền: {a}/{A} người lớn · {b}/{B} con · {ac} «mẹ con» · {L}/{R} người đứng phía đó · {l}/{r} như trên, giữa câu · {xl}/{yl} xưng – gọi.
 */
import type { MaKhia, Phia } from "./kieu";

export type CapPhia = "LR" | "RL" | "LL" | "RR";
export type CapPhiaHai = "LR" | "LL" | "RR";
/** a = câu hỏi thứ nhất của khía cạnh, b = câu hỏi thứ hai (xem `khia-canh.ts`). */
export type O = "a" | "b";
export type Bo4 = readonly [viDu: string, nghiA: string, nghiB: string, thuongNoi: string];
export type Bo5 = readonly [viDu: string, nghiL: string, nghiR: string, thuongNoi: string, thuNoi: string];

export const THU_TU_KHIA: readonly MaKhia[] = ["quyet", "doi", "noi", "lam", "ban"];

export const KHIA: Readonly<Record<MaKhia, { khi: string; L: string; R: string; khac: string; cL: string; cR: string; cau: readonly [string, string] }>> = {
  quyet: {
    khi: "Khi cần chọn",
    L: "Tự quyết",
    R: "Hay nhường",
    khac: "Khác cách quyết",
    cL: "Cùng muốn quyết",
    cR: "Cùng nhường nhau",
    cau: ["muốn tự quyết", "hay nhường"],
  },
  doi: {
    khi: "Khi lịch thay đổi",
    L: "Thích đổi mới",
    R: "Thích nếp quen",
    khac: "Khác khi đổi lịch",
    cL: "Cùng thích đổi mới",
    cR: "Cùng thích nếp quen",
    cau: ["thích đổi mới", "thích nếp quen"],
  },
  noi: {
    khi: "Khi có ý khác",
    L: "Nói ra ngay",
    R: "Ít nói ra",
    khac: "Khác cách nói ra",
    cL: "Cùng nói thẳng",
    cR: "Cùng ít nói ra",
    cau: ["nói ra ngay", "ít nói ra"],
  },
  lam: {
    khi: "Khi làm một việc",
    L: "Làm nhanh",
    R: "Làm kỹ",
    khac: "Khác nhịp làm",
    cL: "Cùng làm nhanh",
    cR: "Cùng làm kỹ",
    cau: ["làm nhanh", "làm kỹ"],
  },
  ban: {
    khi: "Khi ở chỗ đông",
    L: "Dễ bắt chuyện",
    R: "Thích ít người",
    khac: "Khác khi ở chỗ đông",
    cL: "Cùng thích đông vui",
    cR: "Cùng thích ít người",
    cau: ["thích đông vui", "thích ít người"],
  },
};

/** Ba mẹ làm gì với con và nói gì: [dưới 9 tuổi, từ 9 tuổi]. */
export const VOI_CON: Readonly<Record<MaKhia, Readonly<Record<Phia, Readonly<Record<O, { viec: string; noi: readonly [string, string] }>>>>>> = {
  quyet: {
    L: {
      a: {
        viec: "Giữ một điều bắt buộc, còn lại để {b} chọn.",
        noi: ["Tám giờ rưỡi tắt máy. Con xem nốt tập này hay để mai?", "Chín giờ đi ngủ. Từ giờ tới đó con tự sắp nhé."],
      },
      b: {
        viec: "Giao hẳn cho {b} một việc nhỏ.",
        noi: ["Việc này con nghĩ cách làm nhé.", "Việc này con nghĩ cách làm nhé."],
      },
    },
    R: {
      a: {
        viec: "Hỏi ý {b} trước khi nói ý mình.",
        noi: ["Con chọn cái này hay cái này?", "Con thích cách nào hơn? {A} chưa quyết đâu."],
      },
      b: {
        viec: "Đưa hai cách cụ thể để {b} chọn.",
        noi: ["Mình chơi trò này hay trò kia?", "Có hai cách. Con nghiêng về cách nào?"],
      },
    },
  },
  doi: {
    L: {
      b: {
        viec: "Rủ {b} cùng nghĩ kế hoạch mới.",
        noi: ["Trời mưa rồi. Con nghĩ mình làm gì thay?", "Kế hoạch đổi rồi. Con nghĩ mình làm gì thay?"],
      },
      a: {
        viec: "Để {b} đổi thứ tự một việc quen.",
        noi: ["Hôm nay con muốn đổi việc nào lên trước?", "Hôm nay con muốn đổi việc nào lên trước?"],
      },
    },
    R: {
      a: {
        viec: "Nói rõ điều gì vẫn giữ nguyên.",
        noi: ["Mai học phòng khác. Cô và các bạn vẫn như cũ.", "Mai đổi giờ học. Lớp và cô vẫn như cũ."],
      },
      b: {
        viec: "Báo trước một buổi.",
        noi: ["Ăn cơm xong, {a} kể con nghe mai có gì khác nhé.", "Mai mình đổi giờ học. Con nghĩ rồi sáng nói {a} nhé."],
      },
    },
  },
  noi: {
    L: {
      b: {
        viec: "Nghe {b} nói hết rồi mới trả lời.",
        noi: ["Con nói tiếp đi, {a} đang nghe.", "Con nói tiếp đi, {a} đang nghe."],
      },
      a: {
        viec: "Để {b} nói trước.",
        noi: ["Con nói trước nhé.", "Con nói trước nhé."],
      },
    },
    R: {
      a: {
        viec: "Hỏi riêng, lúc chỉ có hai người.",
        noi: ["Con nói nhỏ với {a} thôi nhé?", "Chỉ có hai {ac} mình thôi. Con thấy sao?"],
      },
      b: {
        viec: "Hỏi về một chỗ cụ thể, rồi đợi.",
        noi: ["Có chỗ nào con chưa thích không?", "Có chỗ nào con thấy chưa ổn không?"],
      },
    },
  },
  lam: {
    L: {
      b: {
        viec: "Chỉ soát đúng một chỗ.",
        noi: ["Con soát giúp {a} riêng đáp số thôi.", "Con soát giúp {a} riêng đáp số thôi."],
      },
      a: {
        viec: "Ghi hai bước cuối ra giấy.",
        noi: ["Còn hai việc trên tờ giấy là xong.", "Còn hai việc trên tờ giấy là xong."],
      },
    },
    R: {
      a: {
        viec: "Nói trước thế nào là đủ.",
        noi: ["Soát một lượt là xong rồi con nhé.", "Soát một lượt là đủ rồi con nhé."],
      },
      b: {
        viec: "Cho {b} bắt đầu sớm hơn mười phút.",
        noi: ["Con cứ làm. Kim dài đến số 12 mình xem nhé.", "Con cứ làm. Bảy giờ mình xem cùng nhau."],
      },
    },
  },
  ban: {
    L: {
      b: {
        viec: "Hỏi về bạn mới trước.",
        noi: ["Bạn mới của con thích chơi gì?", "Bạn mới của con thích chơi gì?"],
      },
      a: {
        viec: "Để {b} kể cho cả nhà nghe.",
        noi: ["Con làm cô giáo, giảng cho cả nhà nhé?", "Con giảng lại cho cả nhà nghe nhé?"],
      },
    },
    R: {
      a: {
        viec: "Rủ một bạn, chưa cần cả nhóm.",
        noi: ["Con muốn rủ bạn nào sang chơi?", "Cuối tuần con muốn rủ bạn nào sang?"],
      },
      b: {
        viec: "Đến sớm vài phút.",
        noi: ["Mình đến sớm, con xem chỗ trước nhé.", "Mình đến sớm, con xem chỗ trước nhé."],
      },
    },
  },
};

/** Người lớn tự thử gì. */
export const LON_THU: Readonly<Record<MaKhia, Readonly<Record<Phia, string>>>> = {
  quyet: { L: "Nói «chưa chốt» trước khi hỏi ý.", R: "Nói ý mình trước một lần." },
  doi: { L: "Báo trước một buổi khi muốn đổi.", R: "Giữ một giờ cố định, còn lại linh hoạt." },
  noi: { L: "Ghi nhận một điều rồi mới góp ý.", R: "Nói ra khi chuyện còn nhỏ." },
  lam: { L: "Hỏi người kia cần bao lâu.", R: "Nói trước thế nào là đủ." },
  ban: { L: "Hỏi trước khi rủ thêm người.", R: "Báo trước mình ở lại bao lâu." },
};

/** Con tự thử gì. */
export const CON_THU: Readonly<Record<MaKhia, Readonly<Record<Phia, string>>>> = {
  quyet: { L: "Xin thử cách của mình một lần.", R: "Chọn một việc rồi nói ra." },
  doi: { L: "Báo trước khi muốn đổi.", R: "Nói mình cần bao lâu." },
  noi: { L: "Chờ người kia nói hết.", R: "Khó nói thì viết ra giấy." },
  lam: { L: "Soát một chỗ rồi hẵng cất.", R: "Nói còn mấy phút nữa." },
  ban: { L: "Hỏi người kia có muốn chơi cùng không.", R: "Nói mình cần yên một lúc." },
};

/** Người lớn với con: phía của người lớn + phía của con. */
export const LON_CON: Readonly<Record<MaKhia, Readonly<Record<CapPhia, Bo4>>>> = {
  quyet: {
    LR: ["{A} hỏi ý, {b} im lặng.", "Con không quan tâm.", "{A} quyết rồi còn hỏi.", "Không nói thì {a} chọn luôn nhé."],
    RL: ["{B} tự chọn, {a} biết sau.", "Con chẳng hỏi ai.", "{A} không có ý kiến gì.", "Sao con tự ý thế?"],
    LL: ["{A} và {b} đều muốn chọn.", "Con đang cãi lời.", "Mình chẳng được chọn gì.", "{A} nói rồi, không bàn nữa."],
    RR: ["Hỏi ăn gì, ai cũng bảo «sao cũng được».", "Con sao cũng ổn.", "{A} không có ý kiến.", "Sao cũng được, tùy con."],
  },
  doi: {
    LR: ["Lịch vừa đổi, {b} chưa chịu đi.", "Con không hợp tác.", "Chẳng ai báo trước.", "Đổi giờ rồi, đi luôn con."],
    RL: ["{B} lại muốn đổi giờ.", "Con không giữ lời.", "{A} lúc nào cũng theo giờ.", "Đã bảo bảy giờ là bảy giờ."],
    LL: ["Kế hoạch đổi hoài, chẳng ai nhớ.", "Con phải tự nhớ chứ.", "{A} sẽ nhắc mình.", "Thôi, đổi tiếp đi."],
    RR: ["Có việc đột xuất, hai {ac} đều khó chịu.", "Con đang làm khó.", "{A} đang bực mình.", "Đang yên lại phải đổi."],
  },
  noi: {
    LR: ["{A} góp ý, {b} không đáp.", "Con không nghe.", "{A} đang chê mình.", "Sao hỏi mà không nói?"],
    RL: ["{B} nói thẳng giữa bữa cơm.", "Con thiếu lễ phép.", "{A} không muốn nghe.", "Thôi, ăn đi đã."],
    LL: ["Hai {ac} cùng nói, chưa ai nghe.", "Con cứ ngắt lời.", "{A} không nghe mình.", "Để {a} nói hết đã!"],
    RR: ["Có chuyện chưa vui, chưa ai mở lời.", "{B} vẫn ổn.", "{A} không để ý.", "Không có gì đâu."],
  },
  lam: {
    LR: ["{B} còn soát bài, {a} đã giục.", "Con làm chậm quá.", "Mình chưa xong mà.", "Nhanh lên, xong rồi mà."],
    RL: ["Mười phút, {b} đã cất vở.", "Con làm ẩu.", "Xong rồi mà vẫn bị nhắc.", "Đưa đây {a} xem lại từ đầu."],
    LL: ["Xong rất nhanh, quên một bước.", "Con quên rồi.", "{A} cũng quên mà.", "Thôi kệ, xong là được."],
    RR: ["Bài xong rồi vẫn soát thêm.", "Con còn lo.", "Chắc là chưa đủ tốt.", "Xem lại lần nữa cho chắc."],
  },
  ban: {
    LR: ["Đến chỗ lạ, {b} đứng sát {a}.", "Con nhút nhát.", "{A} bắt mình ra chơi.", "Ra chơi với các bạn đi!"],
    RL: ["Tan học, {b} còn mải nói chuyện.", "Con quên giờ về.", "{A} không thích bạn mình.", "Về thôi, nói mãi."],
    LL: ["Nhà có khách, ai cũng muốn kể.", "Con nói leo.", "Chưa đến lượt mình.", "Để người lớn nói chuyện."],
    RR: ["Có tiệc đông, hai {ac} đều muốn về.", "Con không chịu chơi.", "Mình phải ở lại.", "Chào mọi người đi con."],
  },
};

/** Câu «thử nói» riêng khi hai người cùng phía, vì chỗ khó không nằm ở riêng con. */
export const LON_CON_THU: Readonly<Partial<Record<MaKhia, Partial<Record<CapPhia, string>>>>> = {
  quyet: { RL: "Lần sau con nói {a} trước một câu nhé.", RR: "{A} thích đi bộ hơn. Còn con?" },
  doi: { RL: "Đổi được. Con báo {a} trước mười phút nhé.", LL: "Đổi gì cũng được, trừ chín giờ đi ngủ nhé.", RR: "Việc này mới với cả {a}. Mình xem trước cùng nhau nhé." },
  noi: { RR: "Hôm nay {a} có một chuyện chưa vui. Con có không?" },
  lam: { RR: "Đến đây là đủ rồi. Mình cất vở nhé." },
  ban: { RL: "Con kể nốt chuyện này rồi mình về nhé.", LL: "Con kể trước, xong đến lượt {a}.", RR: "Mình chào một người thôi rồi về nhé." },
};

export const HAI_CON: Readonly<Record<MaKhia, Readonly<Record<CapPhiaHai, Bo5>>>> = {
  quyet: {
    LR: ["{L} chọn trò, {R} chơi theo.", "{R} cũng thích trò này.", "Chẳng ai hỏi mình.", "Chơi trò này đi!", "Lượt này đổi người chọn nhé."],
    LL: ["Cả hai cùng muốn chọn trước.", "Phải đến lượt mình chứ.", "Phải đến lượt mình chứ.", "Của mình mà!", "Oẳn tù tì, ai thắng chọn trước."],
    RR: ["Chẳng ai chọn trò trước.", "Sao không ai rủ mình.", "Sao không ai rủ mình.", "Gì cũng được.", "Mỗi người viết một trò, bốc một tờ."],
  },
  doi: {
    LR: ["{L} đổi luật giữa chừng.", "Đổi thế này vui hơn.", "{L} chơi ăn gian.", "Luật mới nhé!", "Hết ván này rồi mình đổi."],
    LL: ["Đang chơi dở lại đổi trò.", "Trò cũ chán rồi.", "Trò cũ chán rồi.", "Bỏ, chơi cái khác!", "Cất đồ cũ rồi mình đổi trò."],
    RR: ["Có bạn mới, cả hai đều ngại.", "Người khác thấy lạ.", "Người khác thấy lạ.", "Không chơi đâu.", "Mình rủ bạn chơi trò mình quen."],
  },
  noi: {
    LR: ["{L} chê, {R} bỏ đi.", "Mình nói đúng mà.", "{L} không thích mình.", "Sai rồi, làm lại đi.", "Chỗ này hay. Chỗ kia mình sửa nhé?"],
    LL: ["Hai người cãi qua cãi lại.", "Mình nói đúng mà.", "Mình nói đúng mà.", "Không phải!", "Nói trước đi, mình nghe."],
    RR: ["Cùng giận mà không ai nói.", "Người kia không biết.", "Người kia không biết.", "Kệ.", "Lúc nãy mình chưa vui."],
  },
  lam: {
    LR: ["{L} xong rồi, {R} chưa.", "{R} cố tình kéo dài.", "{L} làm ẩu.", "Nhanh lên!", "Cần mấy phút nữa?"],
    LL: ["Dọn đồ chơi, mỗi người một nửa.", "Phần kia không phải của mình.", "Phần kia không phải của mình.", "Xong rồi!", "Đếm đủ mười món rồi mình đi."],
    RR: ["Xếp mãi chưa xong một mô hình.", "Chưa đẹp.", "Chưa đẹp.", "Tháo ra làm lại.", "Để vậy trưng một hôm nhé."],
  },
  ban: {
    LR: ["Bạn sang chơi, {R} về phòng.", "{R} không quý bạn mình.", "Ồn quá, chẳng ai hỏi mình.", "Ra đây chơi đi!", "Muốn chơi cùng lúc nào thì ra nhé."],
    LL: ["Ai cũng muốn kể chuyện trước.", "Sao không nghe mình.", "Sao không nghe mình.", "Nghe này!", "Kể xong rồi đến lượt mình nhé."],
    RR: ["Mỗi người chơi một góc.", "Người kia không muốn chơi.", "Người kia không muốn chơi.", "Đừng vào đây.", "Ngồi cạnh nhau, mỗi người một việc nhé."],
  },
};

export const HAI_LON: Readonly<Record<MaKhia, Readonly<Record<CapPhiaHai, Bo5>>>> = {
  quyet: {
    LR: ["{L} chốt, {r} gật.", "{R} không quan tâm.", "{L} quyết xong rồi.", "{Xl} quyết rồi nhé.", "{Xl} nghiêng về cách này, chưa chốt. {Yl} thấy sao?"],
    LL: ["Cả hai cùng chốt một việc.", "Mình phải lo thì hơn.", "Mình phải lo thì hơn.", "{Xl} đăng ký rồi.", "Việc này ai lo thì người đó chốt nhé."],
    RR: ["Việc của con, chưa ai chốt.", "Người kia sẽ quyết.", "Người kia sẽ quyết.", "Tùy {yl}.", "{Xl} chọn trước, {yl} góp ý nhé."],
  },
  doi: {
    LR: ["Cuối tuần, {l} muốn đổi, {r} muốn như cũ.", "{R} ngại thay đổi.", "{L} lại đổi nữa rồi.", "Đổi đi cho mới.", "Đổi một buổi, giữ một buổi nhé."],
    LL: ["Lịch nhà đổi liên tục.", "Người kia nắm rồi.", "Người kia nắm rồi.", "Đổi tiếp vậy.", "Đổi thì ghi lên lịch chung nhé."],
    RR: ["Việc đột xuất làm cả hai mệt.", "Người kia đang cáu.", "Người kia đang cáu.", "Sao giờ mới nói?", "Việc gì có thể đổi, mình báo từ tối trước nhé."],
  },
  noi: {
    LR: ["{L} nói thẳng, {r} im lặng.", "{R} đang tránh chuyện.", "{L} đang trách mình.", "{Yl} nói gì đi chứ.", "{Yl} cứ nghĩ. Tối mình nói tiếp nhé."],
    LL: ["Hai người cùng nói thẳng trước mặt con.", "Người kia không nhường.", "Người kia không nhường.", "{Yl} nghe {xl} đã.", "Để con ngủ rồi mình bàn tiếp."],
    RR: ["Có chuyện, cả hai đều cho qua.", "Chắc không sao.", "Chắc không sao.", "Không có gì.", "Có một chuyện nhỏ {xl} muốn nói."],
  },
  lam: {
    LR: ["{L} làm xong, {r} làm lại.", "{R} không tin mình.", "{L} làm chưa kỹ.", "Thế là được rồi.", "Phần nào cần kỹ, {yl} giữ nhé."],
    LL: ["Việc nhà xong nhanh, sót một phần.", "Người kia làm rồi.", "Người kia làm rồi.", "Xong rồi mà.", "Mình chia hai phần cho rõ nhé."],
    RR: ["Chọn lớp cho con, tìm hiểu mãi.", "Vẫn chưa đủ chắc.", "Vẫn chưa đủ chắc.", "Xem thêm đã.", "Xem đến Chủ nhật rồi mình chọn nhé."],
  },
  ban: {
    LR: ["Họp mặt, {l} ở lại, {r} muốn về.", "{R} không vui.", "{L} quên mình.", "Ngồi thêm chút nữa.", "Chín giờ mình về nhé."],
    LL: ["Cuối tuần nào cũng có hẹn.", "Người kia thích thế.", "Người kia thích thế.", "Đi tiếp nhé.", "Tuần này giữ một buổi ở nhà nhé."],
    RR: ["Cả hai đều ngại gọi cho cô giáo.", "Người kia sẽ gọi.", "Người kia sẽ gọi.", "{Yl} gọi đi.", "Tuần này {xl} gọi, tuần sau {yl} nhé."],
  },
};

/** Điểm mạnh: chỉ nói lại hành vi đã trả lời. */
export const DIEM_MANH: Readonly<Record<MaKhia, Readonly<Record<Phia, string>>>> = {
  quyet: { L: "Nói rõ mình muốn gì", R: "Biết để phần cho người khác chọn" },
  doi: { L: "Theo kịp khi kế hoạch đổi", R: "Giữ được nếp mỗi ngày" },
  noi: { L: "Có ý là nói ra", R: "Không chen lời người khác" },
  lam: { L: "Bắt tay vào việc nhanh", R: "Để ý phần chi tiết" },
  ban: { L: "Dễ mở đầu câu chuyện", R: "Tự chơi một mình được" },
};

/** Hoạt động chung: [tên, cách làm]. */
export const HOAT_DONG: Readonly<Record<MaKhia, Readonly<Record<"khac" | Phia, readonly [string, string]>>>> = {
  quyet: {
    khac: ["Nấu một bữa, mỗi người chọn một món", "Món ai chọn thì người kia làm phụ."],
    L: ["Chơi một ván, thay nhau chọn trò", "Oẳn tù tì xem ai chọn trước."],
    R: ["Bốc thăm việc chơi cuối tuần", "Mỗi người viết hai tờ, bốc một tờ."],
  },
  doi: {
    khac: ["Đi đường mới tới chỗ quen", "Nơi đến giữ nguyên, chỉ đổi đường đi."],
    L: ["Thử một món chưa ai từng ăn", "Ăn xong mỗi người chấm điểm."],
    R: ["Giữ một buổi tối đọc cùng nhau", "Cùng giờ, cùng chỗ, mười lăm phút."],
  },
  noi: {
    khac: ["Viết cho nhau một mẩu giấy", "Mỗi người viết một chuyện vui trong ngày."],
    L: ["Kể chuyện trong ngày, có lượt", "Ai cầm chiếc thìa thì người đó nói."],
    R: ["Đi dạo mười lăm phút", "Mỗi người kể một chuyện trong ngày."],
  },
  lam: {
    khac: ["Lắp chung một mô hình", "Một người lắp, một người soát."],
    L: ["Dọn một góc nhà trong mười phút", "Hẹn giờ, xong thì cùng nghỉ."],
    R: ["Làm chung một tấm thiệp", "Hẹn trước lúc nào dừng."],
  },
  ban: {
    khac: ["Mời một người bạn tới nhà", "Chỉ một bạn, trong một tiếng."],
    L: ["Rủ một nhà bạn đi công viên", "Mỗi người rủ một người."],
    R: ["Làm bánh ở nhà với nhau", "Không hẹn thêm ai."],
  },
};
