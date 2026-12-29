/** Renderer của từng món trong bộ «Nhà phát minh nhí»: khoá = `MonQua.id`. */
import type { RendererMonQua } from "../kieu";
import { QuaKhongMayTinh } from "./khong-may-tinh";
import { QuaRobotGiay } from "./robot-giay";
import { QuaStem } from "./stem";
import { QuaThuThach } from "./thu-thach";
import { QuaTroChoiMoRong } from "./tro-choi-mo-rong";

export const MON_QUA_TU_SACH: Readonly<Record<string, RendererMonQua>> = {
  "30-thu-thach": QuaThuThach,
  "21-stem": QuaStem,
  "robot-giay": QuaRobotGiay,
  "khong-may-tinh": QuaKhongMayTinh,
  "tro-choi-mo-rong": QuaTroChoiMoRong,
};
