// Script chẩn đoán chèn thẳng vào HTML của /login. Phải đọc được trên trình duyệt CŨ: không arrow function, không optional chaining.
// Không dùng dấu bé hơn, lớn hơn, "và", nháy đơn, nháy kép (cùng quy ước với `PUB_THEME_SCRIPT` trong components/public/pub-theme.ts).
// Nó chỉ đặt MỘT thuộc tính lên thẻ html (đã `suppressHydrationWarning`) rồi để CSS hiện đúng câu — không đụng cây DOM của React.

/** `login-form.tsx` đặt thuộc tính này khi đã khởi động xong ⇒ CSS ẩn mọi lời nhắn. */
export const THUOC_TINH_SAN_SANG = "data-dn-san-sang";
export const THUOC_TINH_LOAI_LOI = "data-dn-loi";

/** Chờ trước khi kết luận: ngắn khi đã biết trình duyệt cũ, dài khi có thể chỉ là mạng chậm. */
export const CHO_MAY_CU_MS = 3000;
export const CHO_CHUNG_MS = 12000;

export const SCRIPT_CHAN_DOAN =
  "(function(){try{var d=document.documentElement;" +
  // Dò TÍNH NĂNG, không đọc User-Agent: khối static của class là cú pháp Safari dưới 16.4 không đọc được.
  "var cu=false;try{new Function(`class A{static{}}`)}catch(e){cu=e.name===`SyntaxError`}" +
  "setTimeout(function(){if(d.hasAttribute(`" +
  THUOC_TINH_SAN_SANG +
  "`))return;d.setAttribute(`" +
  THUOC_TINH_LOAI_LOI +
  "`,navigator.onLine===false?`mang`:cu?`cu`:`tai`)},cu?" +
  CHO_MAY_CU_MS +
  ":" +
  CHO_CHUNG_MS +
  ")}catch(e){}})()";
