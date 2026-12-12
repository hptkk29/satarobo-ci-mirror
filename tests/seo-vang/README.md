# Lưới SEO vàng (PS-v3 N-5b) — cách dùng ĐÚNG

Mục đích: khi một route chuyển sang thân trang V3, các tín hiệu SEO (mã trạng thái, title, description, canonical, robots meta, og:url, loại JSON-LD, số h1,
tập URL sitemap, thân robots.txt, redirect slug cũ) phải KHÔNG đổi, ngoài các lệch đã được duyệt (`lech-da-duyet.json`).

## Cách so: TRƯỚC / SAU trên CÙNG MỘT môi trường

1. Dựng một môi trường (một bản dựng, một DB, một bộ cờ nền). Chụp **TRƯỚC**: `node tests/seo-vang/chup.mjs tests/seo-vang/vang-v2.json truoc.json <base>`.
2. Bật cờ V3 (hoặc đổi mã) trên **cùng môi trường đó**, chụp **SAU** ra `sau.json`.
3. So: `pnpm exec tsx tests/seo-vang/so.ts truoc.json sau.json --che-do=tat|bat [--duyet=tests/seo-vang/lech-da-duyet.json]`.
   `tat` = khớp tuyệt đối (cờ TẮT phải y hệt trước). `bat` = chỉ lệch có trong tệp duyệt (mỗi mục có lý do ≥ 10 ký tự; mục duyệt không còn xảy ra cũng báo lỗi).

## `vang-v2.json` KHÔNG phải chuẩn tuyệt đối

Đó là bản chụp V2 từ máy TEST ngày 30/11/2026 (bản dựng và dữ liệu của lúc đó), chỉ dùng làm:
- **danh sách route/URL cần chụp** (`chup.mjs` lấy khoá `routes` và `legacySlugRedirectsMeasured` từ đó để hai lượt chụp cùng tập);
- **tham chiếu** cho các test thuần (`lib/seo/seo-vang.test.ts`, `app/sitemap.test.ts`, `app/robots.test.ts`).

Không so thẳng một máy khác với tệp này rồi coi lệch là lỗi của V3: dữ liệu tin tức/tuyển dụng/khoá học, giờ và cờ của máy đó khác nên sẽ lệch dù không ai đổi mã
(đo local không DB: 98/156 route trả 404 vì thiếu dữ liệu). Muốn đối chiếu với TEST thật thì chụp lại TEST ngay trước khi bật cờ, rồi so với lượt sau.

## Chụp trên máy local không DB

`--chiu-5xx --gap=30` ghi nhận 5xx và đi tiếp; cả hai lượt TRƯỚC/SAU cùng 404/5xx vẫn so được, nhưng độ phủ chỉ là các route không cần DB.
KHÔNG dùng `chup.mjs` với TEST/PROD ngoài lượt chụp có chủ đích (chỉ GET/HEAD, tuần tự, dừng khi gặp 5xx/429).
