/** Renderer của từng món trong bộ «Thế giới riêng của con»: khoá = `MonQua.id`. */
import type { RendererMonQua } from "../kieu";
import { CamNang } from "./cam-nang";
import { HoSoRobot } from "./ho-so-robot";
import { HinhNen, TheSuuTam } from "./robot-qua";
import { ThuThach14 } from "./thu-thach";

export const MON_QUA_DISC: Readonly<Record<string, RendererMonQua>> = {
  "ho-so-robot": HoSoRobot,
  "cam-nang": CamNang,
  "the-suu-tam": TheSuuTam,
  "hinh-nen": HinhNen,
  "14-thu-thach": ThuThach14,
};
