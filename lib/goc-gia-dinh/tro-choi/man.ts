/**
 * 12 màn công khai của «Đưa Robot về trạm năng lượng», khó dần: đi thẳng → rẽ → vòng tránh → khối lặp.
 * Mỗi màn có lời giải mẫu; `man.test.ts` chạy nó qua engine thật và dùng bộ giải để chắc chắn giải được trong giới hạn khối.
 * Màn nâng cao (quà) nằm RIÊNG ở `man-nang-cao.ts`.
 */
import type { ChuongTrinh, ManChoi, Lenh } from "./engine";

const T: Lenh = "tien";
const L: Lenh = "trai";
const P: Lenh = "phai";
const lap = (n: number, ...than: Lenh[]) => ({ lap: n, than });
const man = (so: number, ten: string, goiY: string, ban: string[], gioiHan: number, mau: ChuongTrinh, choLap = false): ManChoi => ({ so, ten, goiY, ban, gioiHan, mau, choLap });

export const MAN_CHOI: readonly ManChoi[] = [
  man(1, "Bước đầu tiên", "Bấm «Tiến» cho đến khi Robot tới trạm.", [".....", ".....", ">..T.", ".....", "....."], 5, [T, T, T]),
  man(2, "Rẽ một lần", "Robot chỉ đi theo hướng đang nhìn. Muốn đổi hướng, hãy quay trước.", [".....", "...T.", ".....", ">....", "....."], 8, [T, T, T, L, T, T]),
  man(3, "Chướng ngại đầu tiên", "Thùng gỗ chắn đường. Đi vòng qua nhé.", [".....", ".....", ">.#.T", ".....", "....."], 12, [T, L, T, P, T, T, P, T, L, T]),
  man(4, "Nhặt pin trên đường", "Pin không bắt buộc, nhưng thử gom hết xem.", [".....", ".P.T.", ".....", ".#...", "^P..."], 15, [T, T, T, P, T, T, T]),
  man(5, "Đường chữ chi", "Đếm số ô trước mỗi lần quay.", [">....#", "###..#", ".....#", "..####", "..T###"], 16, [T, T, T, P, T, T, P, T, T, L, T, T, L, T]),
  man(6, "Hành lang dài", "Sáu bước tiến giống hệt nhau mà chỉ có bốn khối. Dùng khối «Lặp».", ["#######", ">.....T", "#######"], 4, [lap(5, T), T], true),
  man(7, "Cầu thang", "Một bậc thang gồm mấy lệnh? Hãy lặp lại cả cụm.", ["####T", "###..", "##..#", "#..##", ">.###"], 8, [lap(4, T, L, T, P)], true),
  man(8, "Vòng quanh hồ", "Ba cạnh đường dài bằng nhau: mỗi cạnh một khối lặp.", [">.....", "#####.", "#####.", "#####.", "#####.", "T....."], 9, [lap(5, T), P, lap(5, T), P, lap(5, T)], true),
  man(9, "Đếm nhịp lặp", "Tách đường đi thành các đoạn giống nhau rồi chọn số lần lặp.", ["######T", "######.", "######.", ">......"], 8, [lap(3, T, T), L, lap(3, T)], true),
  man(10, "Rừng cột", "Tìm một đoạn đường lặp lại được giữa các cột.", [">.###", "#..##", "##..#", "###..", "####T"], 8, [lap(4, T, P, T, L)], true),
  man(11, "Mê cung nhỏ", "Đi từng đoạn một. Sai thì sửa, không sao cả.", [">..#..", ".#.###", ".....#", "####.#", "#T...#"], 18, [T, T, P, T, T, L, T, T, P, T, T, P, T, T, T], false),
  man(12, "Trạm trên đỉnh núi", "Màn tổng hợp: lặp, quay và chọn đường.", ["###...T", "##..###", "#..####", ">.#####"], 10, [lap(3, T, L, T, P), lap(3, T)], true),
];
