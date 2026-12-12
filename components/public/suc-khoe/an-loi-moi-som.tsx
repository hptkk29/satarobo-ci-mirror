"use client";
/**
 * Thẻ nạp `public/ggd/an-loi-moi-som.js` + việc gỡ thuộc tính ẩn sớm khi rời «Sức khỏe cả nhà» bằng chuyển trang phía trình duyệt.
 * Layout công khai CHỈ dựng thành phần này khi cờ V2 và cờ Sức khỏe cùng bật, đặt TRƯỚC header.
 */
import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { goAnSom } from "./an-loi-moi";

export const TEP_AN_SOM = "/ggd/an-loi-moi-som.js";
const khongDoi = () => () => {};

export function AnLoiMoiSom() {
  // `true` ở máy chủ và lượt hydrate (HTML khớp nhau); `false` khi dựng thuần ở trình duyệt: ở đó thẻ script không chạy và React 19
  // cảnh báo, nên không tạo. Thẻ đã chạy xong rồi thì gỡ khỏi cây cũng không sao.
  const tuHtmlMayChu = useSyncExternalStore(khongDoi, () => false, () => true);
  const duong = usePathname();
  useEffect(() => {
    if (duong !== "/suc-khoe") goAnSom();
  }, [duong]);
  // Thẻ THƯỜNG (không async/defer) có chủ ý: phải chạy xong trước khi trình duyệt đọc tới header.
  return tuHtmlMayChu ? <script src={TEP_AN_SOM} /> : null;
}
