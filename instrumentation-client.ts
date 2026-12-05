// Mã chạy trên trình duyệt khi tải trang. Sentry đã TẮT HOÀN TOÀN (P0 30/11, Owner chốt 03/12):
// không Sentry.init, không Replay, không tracing, không tunnel, không DSN trong bundle.
//
// Chỉ còn việc không liên quan Sentry: trên `/disc/xem#<token>` cất token vào bộ nhớ rồi xoá fragment khỏi URL
// (không để token nằm trên thanh địa chỉ/lịch sử). Xem `lib/disc/xem-token-som.ts`.
import { giuTokenXemSom } from "./lib/disc/xem-token-som";

giuTokenXemSom();
