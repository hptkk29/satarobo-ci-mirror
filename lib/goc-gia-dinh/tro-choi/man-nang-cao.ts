/**
 * MÀN NÂNG CAO — phần quà «mở khoá thêm màn». Tách khỏi 12 màn công khai; chỉ renderer món `tro-choi-mo-rong` dùng.
 * `man-nang-cao.test.ts` chạy lời giải mẫu và bộ giải trên từng màn.
 */
import type { ManChoi, Lenh } from "./engine";

const T: Lenh = "tien";
const L: Lenh = "trai";
const P: Lenh = "phai";
const lap = (n: number, ...than: Lenh[]) => ({ lap: n, than });

export const MAN_NANG_CAO: readonly ManChoi[] = [
  { so: 1, ten: "Đường pin", goiY: "Tới trạm là đủ. Muốn giỏi hơn, gom cả hai viên pin.", ban: ['######T#', '####...#', '####P###', '##P..###', '##.#####', '>..#####'], gioiHan: 18, choLap: false, mau: [T, T, L, T, T, P, T, T, L, T, T, P, T, T, L, T] },
  { so: 2, ten: "Xoáy ốc", goiY: "Ba cạnh dài bằng nhau, cạnh cuối ngắn hơn.", ban: ['>.....', '#####.', 'T####.', '.####.', '.####.', '......'], gioiHan: 11, choLap: true, mau: [lap(5, T), P, lap(5, T), P, lap(5, T), P, lap(3, T)] },
  { so: 3, ten: "Leo thang rồi chạy", goiY: "Một khối lặp cho cầu thang, một khối lặp cho đoạn thẳng.", ban: ['####...T', '###..###', '##..####', '#..#####', '>.######'], gioiHan: 8, choLap: true, mau: [lap(4, T, L, T, P), lap(3, T)] },
  { so: 4, ten: "Rắn lượn", goiY: "Hai kiểu quay khác nhau. Đừng nhầm trái với phải.", ban: ['>....', '####.', '..P..', '.####', '....T'], gioiHan: 15, choLap: true, mau: [lap(4, T), P, lap(2, T), P, lap(4, T), L, lap(2, T), L, lap(4, T)] },
  { so: 5, ten: "Xuống đồi, lên dốc", goiY: "Nửa đầu đi xuống, nửa sau đi lên: mỗi nửa là một khối lặp.", ban: ['>.####T', '#..##..', '##....#', '###..##'], gioiHan: 10, choLap: true, mau: [lap(3, T, P, T, L), lap(3, T, L, T, P)] },
];
