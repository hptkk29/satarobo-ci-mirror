import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { HoSoRobotView } from "./ho-so-robot-view";
import "@/app/(public)/pub-design/disc.css";
import "@/app/(public)/pub-design/disc-v2.css";

export function HoSoRobot() {
  return <HoSoRobotView chung={hoSoRobotChung()} />;
}
