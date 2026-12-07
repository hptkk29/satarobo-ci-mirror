// Bản CHỤP body `POST /api/leads` của popup «Đặt buổi học thử 1-1» V2 trước khi nới `dungPayloadLienHe` (PS-v3 B2). DỮ LIỆU GIẢ; không sửa tay.
// Dùng bởi `dang-ky-hoc-thu.v2.test.tsx` (popup V2 thật) và `components/public/v3/ui/dang-ky-hoc-thu.test.tsx` (popup V3).
export const GOLDEN_POPUP_KHOA_HOC_V2: Record<string, Record<string, unknown>> = {
  "sata3": {
    "parentName": "Pham Hoa",
    "childName": "Tran An",
    "phone": "84905123456",
    "centerCode": "CS1",
    "source": "sata3",
    "note": "[ĐĂNG KÝ HỌC THỬ TỪ TRANG /khoa-hoc/sata3]\nKhóa quan tâm: Sata3 – Ươm mầm tài năng",
    "consentMarketing": true,
    "dongYChinhSachBaoMat": true,
    "eventId": "hoc-thu-sata3-1700000042000-4fzzzx",
    "landingPage": "http://localhost:3000/",
    "referrer": "",
    "timeOnPage": 42,
    "website": ""
  },
  "danh-sach": {
    "parentName": "Pham Hoa",
    "childName": "Tran An",
    "phone": "84905123456",
    "centerCode": "CS1",
    "source": "lien-he",
    "note": "[ĐĂNG KÝ HỌC THỬ TỪ TRANG /khoa-hoc]",
    "consentMarketing": true,
    "dongYChinhSachBaoMat": true,
    "eventId": "hoc-thu-lien-he-1700000042000-4fzzzx",
    "landingPage": "http://localhost:3000/",
    "referrer": "",
    "timeOnPage": 42,
    "website": ""
  },
  "attribution": {
    "parentName": "Pham Hoa",
    "childName": "Tran An",
    "phone": "84905123456",
    "centerCode": "CS1",
    "source": "luyenthirobosim",
    "note": "[ĐĂNG KÝ HỌC THỬ TỪ TRANG /khoa-hoc/luyenthirobosim]\nKhóa quan tâm: Online · SataWorld – Luyện thi RoboSim Bảng R1 & R2",
    "consentMarketing": true,
    "dongYChinhSachBaoMat": true,
    "eventId": "hoc-thu-luyenthirobosim-1700000042000-4fzzzx",
    "landingPage": "http://localhost:3000/",
    "referrer": "",
    "utmSource": "fb",
    "utmCampaign": "c1",
    "ref": "R1",
    "aff": "A1",
    "clk": "K1",
    "timeOnPage": 42,
    "website": ""
  }
};
