/*
 * Ẩn lời mời NGAY KHUNG HÌNH ĐẦU trên máy còn mốc «đã hiện cảnh báo» (QA L7-04). Nạp bằng thẻ script thường, đứng trước header.
 * Chỉ chạy trên /suc-khoe, chỉ ĐỌC một mốc thời gian ở máy này; không ghi, không gửi gì, không cookie. Lỗi bất kỳ ⇒ trang chạy như
 * khi không có tệp này. Khoá, hạn và tên thuộc tính phải khớp components/public/suc-khoe/an-loi-moi.ts (ca [SK-SOM-01] canh).
 */
/* global window, document */
(function () {
  try {
    if (window.location.pathname !== "/suc-khoe") return;
    var conLai = Number(window.localStorage.getItem("sata.an-loi-moi.v1")) - Date.now();
    if (conLai > 0 && conLai <= 25 * 3600000) document.documentElement.setAttribute("data-ggd-an-loi-moi", "");
  } catch {
    /* trình duyệt chặn localStorage: giữ hành vi cũ */
  }
})();
