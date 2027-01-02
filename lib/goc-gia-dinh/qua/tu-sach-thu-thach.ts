/**
 * Quà A «30 thử thách tư duy» — TỰ BIÊN SOẠN (không lấy từ ebook cũ). Ba nhóm tuổi, mỗi nhóm 10 câu, ba mức khó.
 *
 * Mỗi câu = DỮ LIỆU có cấu trúc (`du`) + đáp án GÕ TAY (`dapAn`) + lời giải thích (`giai`). Đề in ra được dựng từ chính `du` (`deBai`),
 * còn `tu-sach-thu-thach.test.ts` có bộ giải RIÊNG đọc `du` (vét cạn / đếm lại / chạy engine) và đòi kết quả trùng `dapAn`.
 */
import type { ChuongTrinh } from "../tro-choi/engine";
import { vietChuongTrinh } from "./tu-sach-khong-may";

export type RangBuoc =
  | readonly ["truoc" | "ke" | "khong-ke" | "ngay-sau", string, string]
  | readonly ["dau" | "cuoi" | "khong-dau" | "khong-cuoi", string];

export type DuLieu =
  | { loai: "day-so"; day: readonly number[] }
  | { loai: "day-hinh"; day: string }
  | { loai: "xep-hang"; ban: readonly string[]; rangBuoc: readonly RangBuoc[]; hoiViTri: number }
  | { loai: "chia-do"; nguoi: readonly string[]; vat: readonly string[]; khong: readonly (readonly [string, string])[]; hoiVat: string }
  | { loai: "dem-o-vuong"; hang: number; cot: number }
  | { loai: "dem-chu-nhat"; o: number }
  | { loai: "dem-tam-giac"; duong: number }
  | { loai: "dem-khoi"; cao: readonly (readonly number[])[] }
  | { loai: "nhin-truoc"; cao: readonly (readonly number[])[] }
  | { loai: "xoay-phai"; luoi: readonly string[] }
  | { loai: "soi-guong"; luoi: readonly string[] }
  | { loai: "quay-huong"; dau: "Bắc" | "Đông" | "Nam" | "Tây"; quay: readonly ("phải" | "trái" | "phía sau")[] }
  | { loai: "gap-hop"; /** [cột, hàng, hình] của 6 ô trên tấm bìa. */ mat: readonly (readonly [number, number, string])[]; hoi: string }
  | { loai: "dau-chan"; dau: number; chan: number }
  | { loai: "tra-tien"; to: readonly number[]; tong: number }
  | { loai: "bat-tay"; nguoi: number }
  | { loai: "cua-go"; khuc: number; phutMoiLan: number }
  | { loai: "can-thang-bang"; can: readonly { trai: readonly [number, string]; phai: readonly [number, string] }[]; hoi: readonly [string, string] }
  | { loai: "sudoku-4"; luoi: readonly string[] }
  | { loai: "ma-phuong"; o: readonly (number | null)[] }
  | { loai: "duong-ngan"; ngang: number; doc: number }
  | { loai: "tuoi"; hon: number; gap: number }
  | { loai: "thu-trong-tuan"; homNay: number; sau: number }
  | { loai: "robot"; ban: readonly string[]; ct: ChuongTrinh }
  | { loai: "doi-cau"; /** số tờ giấy, mỗi lần gấp đôi */ lanGap: number };

export type NhomTuoi = "6-7" | "8-9" | "10-12";
export type ThuThach = { id: string; nhom: NhomTuoi; doKho: 1 | 2 | 3; kyNang: string; ten: string; du: DuLieu; dapAn: string; giai: string };

export const TEN_THU = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"] as const;

const veRangBuoc = (r: RangBuoc): string => {
  switch (r[0]) {
    case "truoc":
      return `${r[1]} đứng trước ${r[2]} (không cần sát nhau).`;
    case "ngay-sau":
      return `${r[1]} đứng ngay sau ${r[2]}.`;
    case "ke":
      return `${r[1]} đứng sát cạnh ${r[2]}.`;
    case "khong-ke":
      return `${r[1]} không đứng sát cạnh ${r[2]}.`;
    case "dau":
      return `${r[1]} đứng đầu hàng.`;
    case "cuoi":
      return `${r[1]} đứng cuối hàng.`;
    case "khong-dau":
      return `${r[1]} không đứng đầu hàng.`;
    case "khong-cuoi":
      return `${r[1]} không đứng cuối hàng.`;
  }
};

const liet = (a: readonly string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} và ${a[a.length - 1]}` : a.join(""));

/** Đề bài in ra — dựng từ dữ liệu. Hình đi kèm (nếu có) do renderer vẽ từ cùng dữ liệu. */
export function deBai(du: DuLieu): string {
  switch (du.loai) {
    case "day-so":
      return `Điền số tiếp theo: ${du.day.join(", ")}, …`;
    case "day-hinh":
      return `Hình tiếp theo là hình gì? ${[...du.day].join(" ")} …`;
    case "xep-hang":
      return `${liet(du.ban)} xếp thành một hàng dọc. ${du.rangBuoc.map(veRangBuoc).join(" ")} Ai đứng ở vị trí thứ ${du.hoiViTri} tính từ đầu hàng?`;
    case "chia-do":
      return `${liet(du.nguoi)}, mỗi bạn nhận một món khác nhau trong số: ${liet(du.vat)}. ${du.khong.map(([n, v]) => `${n} không nhận ${v}.`).join(" ")} Ai nhận ${du.hoiVat}?`;
    case "dem-o-vuong":
      return `Hình bên là lưới ${du.hang} hàng, ${du.cot} cột. Có tất cả bao nhiêu hình vuông (kể cả hình vuông to ghép từ nhiều ô nhỏ)?`;
    case "dem-chu-nhat":
      return `Một băng giấy chia thành ${du.o} ô liền nhau. Đếm được bao nhiêu hình chữ nhật (một ô hoặc nhiều ô liền nhau)?`;
    case "dem-tam-giac":
      return `Từ đỉnh của một hình tam giác, kẻ ${du.duong} đoạn thẳng xuống cạnh đáy. Có tất cả bao nhiêu hình tam giác?`;
    case "dem-khoi":
      return "Hình bên là tháp khối nhìn từ trên xuống, mỗi ô ghi số khối lập phương chồng lên nhau ở ô đó. Có tất cả bao nhiêu khối?";
    case "nhin-truoc":
      return "Hình bên là tháp khối nhìn từ trên xuống (số ghi trong ô là số khối chồng lên). Đứng ở mép DƯỚI của hình và nhìn thẳng vào, từ trái sang phải mỗi cột trông cao mấy khối?";
    case "xoay-phai":
      return "Xoay cả hình bên một góc vuông theo chiều kim đồng hồ. Con vẽ lại hình sau khi xoay (■ là ô tô đậm, □ là ô trắng).";
    case "soi-guong":
      return "Đặt một cái gương dọc theo cạnh PHẢI của hình bên. Con vẽ hình nhìn thấy trong gương (■ là ô tô đậm, □ là ô trắng).";
    case "quay-huong":
      return `Bạn Robot đang nhìn về hướng ${du.dau}. Robot lần lượt quay: ${du.quay.map((q) => (q === "phía sau" ? "ra phía sau" : `sang ${q}`)).join(", rồi ")}. Cuối cùng Robot nhìn về hướng nào? (Bắc ở trên, Đông bên phải.)`;
    case "gap-hop":
      return `Gấp tấm bìa bên thành hộp lập phương. Mặt nào nằm ĐỐI DIỆN với mặt có hình ${du.hoi}?`;
    case "dau-chan":
      return `Trong sân có cả gà và thỏ. Đếm được ${du.dau} cái đầu và ${du.chan} cái chân. Có mấy con gà, mấy con thỏ?`;
    case "tra-tien":
      return `Con có rất nhiều tờ ${liet(du.to.map((t) => `${t.toLocaleString("vi-VN")} đồng`))}. Có mấy cách chọn để được đúng ${du.tong.toLocaleString("vi-VN")} đồng? (Đổi thứ tự đưa tiền vẫn tính là một cách.)`;
    case "bat-tay":
      return `${du.nguoi} bạn gặp nhau, hai bạn bất kỳ bắt tay nhau đúng một lần. Có tất cả bao nhiêu cái bắt tay?`;
    case "cua-go":
      return `Cần cưa một thanh gỗ thành ${du.khuc} khúc. Mỗi lần cưa mất ${du.phutMoiLan} phút. Cưa xong mất bao nhiêu phút?`;
    case "can-thang-bang":
      return `Cân thăng bằng cho thấy: ${du.can.map((c) => `${c.trai[0]} ${c.trai[1]} nặng bằng ${c.phai[0]} ${c.phai[1]}`).join("; ")}. Vậy 1 ${du.hoi[0]} nặng bằng mấy ${du.hoi[1]}?`;
    case "sudoku-4":
      return "Điền các số 1, 2, 3, 4 vào ô trống sao cho mỗi hàng, mỗi cột và mỗi khung 2 × 2 đều có đủ bốn số.";
    case "ma-phuong":
      return "Điền các số từ 1 đến 9 (mỗi số dùng một lần) vào ô trống để tổng mỗi hàng, mỗi cột và hai đường chéo bằng nhau.";
    case "duong-ngan":
      return `Kiến đi trên lưới đường: phải đi ${du.ngang} đoạn sang phải và ${du.doc} đoạn lên trên, chỉ được đi sang phải hoặc lên trên. Có bao nhiêu đường đi khác nhau?`;
    case "tuoi":
      return `Mẹ hơn con ${du.hon} tuổi. Năm nay tuổi mẹ gấp ${du.gap} lần tuổi con. Năm nay con mấy tuổi, mẹ mấy tuổi?`;
    case "thu-trong-tuan":
      return `Hôm nay là ${TEN_THU[du.homNay]}. ${du.sau} ngày nữa là thứ mấy?`;
    case "robot":
      return `Trên lưới bên, Robot ▲ ▶ ▼ ◀ nhìn theo mũi tam giác. Chương trình: ${vietChuongTrinh(du.ct)}. Robot dừng ở cột nào (đếm từ trái), hàng nào (đếm từ trên)?`;
    case "doi-cau":
      return `Gấp đôi một tờ giấy ${du.lanGap} lần liên tiếp rồi mở ra. Các nếp gấp chia tờ giấy thành bao nhiêu phần bằng nhau?`;
  }
}

const t = (id: string, nhom: NhomTuoi, doKho: 1 | 2 | 3, kyNang: string, ten: string, du: DuLieu, dapAn: string, giai: string): ThuThach => ({ id, nhom, doKho, kyNang, ten, du, dapAn, giai });

export const THU_THACH: readonly ThuThach[] = [
  // ── 6–7 tuổi ──
  t("a01", "6-7", 1, "Quy luật", "Đoàn tàu hình", { loai: "day-hinh", day: "●▲●▲●▲" }, "●", "Hai hình ● ▲ lặp đi lặp lại. Sau ▲ lại đến ●."),
  t("a02", "6-7", 1, "Quy luật", "Bước nhảy của ếch", { loai: "day-so", day: [2, 4, 6, 8] }, "10", "Mỗi lần ếch nhảy thêm 2: 8 + 2 = 10."),
  t("a03", "6-7", 1, "Không gian", "Robot đổi hướng", { loai: "quay-huong", dau: "Bắc", quay: ["phải"] }, "Đông", "Đang nhìn lên trên (Bắc), quay sang phải thì nhìn về bên phải (Đông). Con đứng dậy quay thử."),
  t("a04", "6-7", 1, "Đếm", "Tháp khối", { loai: "dem-khoi", cao: [[2, 1], [1, 3]] }, "7", "Cộng số khối ở từng ô: 2 + 1 + 1 + 3 = 7."),
  t("a05", "6-7", 2, "Quy luật", "Chuỗi hạt vuông tròn", { loai: "day-hinh", day: "■■●■■●■" }, "■", "Cụm lặp lại là ■ ■ ●. Chuỗi đang dừng ở ■ đầu của một cụm, nên tiếp theo vẫn là ■."),
  t("a06", "6-7", 2, "Suy luận", "Ai đứng giữa?", { loai: "xep-hang", ban: ["Na", "Bi", "Tôm"], rangBuoc: [["dau", "Bi"], ["truoc", "Tôm", "Na"]], hoiViTri: 2 }, "Tôm", "Bi đứng đầu. Còn Na và Tôm, Tôm đứng trước Na nên Tôm ở giữa."),
  t("a07", "6-7", 2, "Suy luận", "Chia quà", { loai: "chia-do", nguoi: ["Mai", "Lan"], vat: ["bóng", "diều"], khong: [["Mai", "diều"]], hoiVat: "diều" }, "Lan", "Mai không nhận diều nên Mai nhận bóng. Diều là của Lan."),
  t("a08", "6-7", 2, "Đếm hình", "Cửa sổ bốn ô", { loai: "dem-o-vuong", hang: 2, cot: 2 }, "5", "4 hình vuông nhỏ và 1 hình vuông to ghép từ cả bốn ô: 5 hình."),
  t("a09", "6-7", 3, "Lập trình giấy", "Robot đi đâu?", { loai: "robot", ban: ["...", "...", ">.T"], ct: ["tien", "trai", "tien", "tien"] }, "cột 2, hàng 1", "Tiến một ô sang phải, quay trái để nhìn lên, tiến hai ô lên trên: cột 2, hàng 1."),
  t("a10", "6-7", 3, "Sắp xếp số", "Ô số nhỏ", { loai: "sudoku-4", luoi: [".2.4", "3..2", "2.4.", ".3.1"] }, "1234 / 3412 / 2143 / 4321", "Tìm ô chỉ còn một số điền được. Ô đầu hàng trên không thể là 2 hay 4 (hàng đã có), cũng không thể là 3 (cột và khung đã có), nên là 1; hàng trên còn lại số 3. Điền xong một ô lại mở ra ô tiếp theo."),
  // ── 8–9 tuổi ──
  t("b01", "8-9", 1, "Quy luật", "Số lớn nhanh", { loai: "day-so", day: [1, 2, 4, 7, 11] }, "16", "Khoảng cách tăng dần: +1, +2, +3, +4, tiếp theo +5. 11 + 5 = 16."),
  t("b02", "8-9", 1, "Thời gian", "Lịch hẹn", { loai: "thu-trong-tuan", homNay: 1, sau: 10 }, "Thứ Sáu", "7 ngày nữa vẫn là Thứ Ba. Thêm 3 ngày: Thứ Tư, Thứ Năm, Thứ Sáu."),
  t("b03", "8-9", 1, "Suy luận", "Cưa gỗ", { loai: "cua-go", khuc: 6, phutMoiLan: 3 }, "15 phút", "Muốn có 6 khúc chỉ cần cưa 5 lần (lần cưa cuối cho ra 2 khúc). 5 × 3 = 15 phút."),
  t("b04", "8-9", 2, "Suy luận", "Hàng chờ xe buýt", { loai: "xep-hang", ban: ["An", "Bảo", "Chi", "Dũng"], rangBuoc: [["ngay-sau", "Bảo", "Dũng"], ["cuoi", "An"], ["khong-dau", "Dũng"]], hoiViTri: 1 }, "Chi", "An đứng cuối. Bảo đứng ngay sau Dũng nên hai bạn đi liền nhau. Dũng không đứng đầu, nên đôi Dũng, Bảo ở vị trí 2 và 3. Vị trí đầu là Chi."),
  t("b05", "8-9", 2, "Đếm hình", "Chiếc thang chữ nhật", { loai: "dem-chu-nhat", o: 4 }, "10", "Đếm theo số ô: 4 hình một ô, 3 hình hai ô, 2 hình ba ô, 1 hình bốn ô. 4 + 3 + 2 + 1 = 10."),
  t("b06", "8-9", 2, "Không gian", "Nhìn tháp từ phía trước", { loai: "nhin-truoc", cao: [[1, 3, 0], [2, 1, 1], [1, 0, 2]] }, "2, 3, 2", "Nhìn từ phía trước, mỗi cột chỉ thấy chồng CAO NHẤT trong cột đó: cột trái cao 2, cột giữa cao 3, cột phải cao 2."),
  t("b07", "8-9", 2, "Không gian", "Xoay hình", { loai: "xoay-phai", luoi: ["■□□", "■□□", "■■□"] }, "■■■ / ■□□ / □□□", "Xoay theo chiều kim đồng hồ: cột bên trái trở thành hàng trên cùng, đọc từ dưới lên. Xoay tờ giấy để kiểm tra."),
  t("b08", "8-9", 2, "Số học khéo", "Gà và thỏ", { loai: "dau-chan", dau: 8, chan: 22 }, "5 gà, 3 thỏ", "Giả sử cả 8 con đều là gà thì có 16 chân, còn thiếu 6 chân. Mỗi con thỏ hơn gà 2 chân nên có 3 thỏ, còn lại 5 gà."),
  t("b09", "8-9", 3, "Suy luận", "Bốn món bốn bạn", { loai: "chia-do", nguoi: ["Hà", "Khang", "Linh", "Minh"], vat: ["sách", "bút", "thước", "kéo"], khong: [["Hà", "sách"], ["Hà", "bút"], ["Hà", "kéo"], ["Khang", "sách"], ["Khang", "kéo"], ["Linh", "kéo"]], hoiVat: "sách" }, "Linh", "Hà chỉ còn thước. Khang không nhận sách, kéo, thước đã có chủ, nên Khang nhận bút. Linh không nhận kéo nên nhận sách, Minh nhận kéo."),
  t("b10", "8-9", 3, "Quy luật", "Bảng vuông kỳ diệu", { loai: "ma-phuong", o: [2, null, 6, null, 5, null, 4, null, 8] }, "2 7 6 / 9 5 1 / 4 3 8", "Đường chéo 2 + 5 + 8 = 15 nên mọi hàng, cột đều bằng 15. Từ đó tính từng ô trống: ô giữa hàng trên là 15 − 2 − 6 = 7."),
  // ── 10–12 tuổi ──
  t("c01", "10-12", 1, "Quy luật", "Dãy hai bước", { loai: "day-so", day: [3, 6, 12, 24] }, "48", "Mỗi số gấp đôi số đứng trước: 24 × 2 = 48."),
  t("c02", "10-12", 1, "Tổ hợp", "Bắt tay cả nhóm", { loai: "bat-tay", nguoi: 7 }, "21", "Người thứ nhất bắt tay 6 người, người thứ hai thêm 5 cái mới, rồi 4, 3, 2, 1. Tổng 21."),
  t("c03", "10-12", 2, "Quy luật", "Hai dãy đan nhau", { loai: "day-so", day: [5, 20, 8, 18, 11, 16] }, "14", "Hai dãy xen kẽ: 5, 8, 11, … tăng 3; còn 20, 18, 16 giảm 2. Số tiếp theo thuộc dãy tăng: 11 + 3 = 14."),
  t("c04", "10-12", 2, "Đếm hình", "Tam giác trong tam giác", { loai: "dem-tam-giac", duong: 3 }, "10", "3 đoạn kẻ cùng hai cạnh bên tạo thành 5 đoạn đi từ đỉnh. Chọn 2 trong 5 đoạn đó là được một tam giác: 10 cách."),
  t("c05", "10-12", 2, "Đếm hình", "Lưới ba nhân ba", { loai: "dem-o-vuong", hang: 3, cot: 3 }, "14", "Cạnh 1: 9 hình. Cạnh 2: 4 hình. Cạnh 3: 1 hình. 9 + 4 + 1 = 14."),
  t("c06", "10-12", 2, "Không gian", "Gấp hộp", { loai: "gap-hop", mat: [[1, 0, "★"], [0, 1, "▲"], [1, 1, "●"], [2, 1, "■"], [3, 1, "◆"], [1, 2, "♥"]], hoi: "★" }, "♥", "Trên bìa chữ thập, hai ô nằm ngay trên và ngay dưới ô giữa của cột dọc sẽ thành hai mặt đối nhau khi gấp. ★ đối diện ♥."),
  t("c07", "10-12", 2, "Đại số sớm", "Tuổi mẹ tuổi con", { loai: "tuoi", hon: 27, gap: 4 }, "con 9, mẹ 36", "Tuổi con là 1 phần, tuổi mẹ 4 phần, chênh nhau 3 phần = 27 tuổi. Một phần là 9: con 9 tuổi, mẹ 36 tuổi."),
  t("c08", "10-12", 3, "Cân bằng", "Cân hoa quả", { loai: "can-thang-bang", can: [{ trai: [1, "dưa"], phai: [3, "xoài"] }, { trai: [2, "xoài"], phai: [8, "quýt"] }], hoi: ["dưa", "quýt"] }, "12", "2 xoài bằng 8 quýt nên 1 xoài bằng 4 quýt. 1 dưa bằng 3 xoài, tức 3 × 4 = 12 quýt."),
  t("c09", "10-12", 3, "Liệt kê có hệ thống", "Trả đúng tiền", { loai: "tra-tien", to: [1000, 2000, 5000], tong: 10000 }, "10", "Liệt kê theo số tờ 5.000: dùng 2 tờ có 1 cách; dùng 1 tờ còn 5.000 có 3 cách (0, 1, 2 tờ 2.000); không dùng còn 10.000 có 6 cách (0 đến 5 tờ 2.000). 1 + 3 + 6 = 10."),
  t("c10", "10-12", 3, "Tổ hợp", "Đường đi của kiến", { loai: "duong-ngan", ngang: 3, doc: 2 }, "10", "Ghi vào mỗi ngã rẽ số cách đi tới đó: bằng số cách của ngã bên trái cộng ngã bên dưới. Ngã cuối cùng được 10."),
];
