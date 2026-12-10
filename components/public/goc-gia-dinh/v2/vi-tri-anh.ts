/**
 * Khoá VỊ TRÍ ảnh (`vt`) cho bốn Robot DISC ở khối Góc gia đình — một nguồn cho chỗ vẽ ảnh (`BonRobot`, `ORobot`, `XemTruocKetQua`) VÀ sổ vị trí
 * (`lib/pub-anh/vi-tri.ts`, khối «GGD»). Tệp thuần (không import server-only / DB), dùng được ở server lẫn client.
 *
 * Vì sao tách khoá: bốn mã ảnh Robot (D `3d425f2a`, I `21be53ca`, S `2e4a9309`, C `7e643cba`) hiện ở nhiều chỗ khác nhau. Có `vt` riêng thì admin thay
 * ảnh ĐÚNG một chỗ (vd Robot D ở đầu trang DISC) mà không đổi chỗ khác dùng cùng mã; chưa thay thì vẫn là ảnh gốc theo mã (hành vi cũ giữ nguyên).
 *
 * Chỗ KHÔNG có `vt` (cố ý, vẫn theo mã): menu Góc gia đình ở đầu trang (`menu-goc.tsx`), màn làm bài / kết quả thật / cổng quà của DISC.
 */
import { ANH_ROBOT, THU_TU_NHOM } from "@/components/public/disc/v2/robot";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";

/** `<trang>/<khu>` của từng khối bốn Robot; ô = `robot-<d|i|s|c>`. */
export type KhuRobotGgd = "trang-chu/goc-gia-dinh" | "goc-gia-dinh/the-disc" | "disc/dau-trang" | "disc/bon-robot";

export function vtRobotGgd(khu: KhuRobotGgd, nhom: MaNhom): string {
  return `${khu}/robot-${nhom.toLowerCase()}`;
}

/** Ảnh Robot ở khối «Minh hoạ màn kết quả» của `/disc`. Mã phụ thuộc nhóm nổi bật của kết quả minh hoạ (test canh khớp `ketQuaMinhHoa`). */
export const VT_KET_QUA_MAU = "disc/ket-qua-mau/robot-noi-bat";
export const MA_KET_QUA_MAU = ANH_ROBOT.I;

const KHU_ROBOT_GGD: readonly { khu: KhuRobotGgd; nhanO: (nhom: MaNhom) => string }[] = [
  { khu: "trang-chu/goc-gia-dinh", nhanO: (m) => `Robot nhóm ${m} ở thẻ «Khám phá DISC» trên trang chủ` },
  { khu: "goc-gia-dinh/the-disc", nhanO: (m) => `Robot nhóm ${m} ở hàng «Khám phá DISC»` },
  { khu: "disc/dau-trang", nhanO: (m) => `Robot nhóm ${m} ở sân khấu đầu trang` },
  { khu: "disc/bon-robot", nhanO: (m) => `Robot nhóm ${m} ở thẻ «Bốn Robot»` },
];

/** Dòng cho sổ vị trí: 4 khối × 4 Robot + 1 ảnh minh hoạ kết quả = 17 vị trí (16 hiện ở màn ≥ 861px: Robot C của sân khấu bị CSS ẩn). */
export const VI_TRI_GGD: readonly { vt: string; ma: string; nhanO: string }[] = [
  ...KHU_ROBOT_GGD.flatMap(({ khu, nhanO }) => THU_TU_NHOM.map((m) => ({ vt: vtRobotGgd(khu, m), ma: ANH_ROBOT[m], nhanO: nhanO(m) }))),
  { vt: VT_KET_QUA_MAU, ma: MA_KET_QUA_MAU, nhanO: "Robot nổi bật trong màn kết quả minh hoạ" },
];
