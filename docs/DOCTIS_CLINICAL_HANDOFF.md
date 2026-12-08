# Bàn giao giao diện DOCTIS Clinical Intelligence

Ngày 07/12/2026, nhánh `doctis-v2`, nền trước nâng cấp `8b04296`. Chỉ thay frontend và tài liệu/tài sản đồ họa. Không push, merge, deploy; không sửa main/backup, Backend, API/RBAC/JWT, worker, database hoặc model AI.

**Tiếp tục ngày 08/12/2026:** đã khôi phục dịch vụ từ dữ liệu hiện có và tạo checkpoint `e54c01f`, hoàn thiện mã ở `5e7c79b` (227/227 tests/build đạt); kết quả ngày 07 bên dưới là lịch sử, không tự coi là kiểm chứng sau reboot. Xem [báo cáo phục hồi, ảnh mới và kiểm thử mới](clinical-intelligence/RECOVERY_2026-12-08.md). Backend health đúng là `/api/health`.

## Trải nghiệm ngay

- Web: <http://localhost:3002/>. Đăng nhập tài khoản giả lập V2 đã cấp; không ghi lại mật khẩu trong tài liệu/Git.
- Bệnh nhân: `/dashboard`; bác sĩ: `/doctor`; Admin: `/admin`; quản trị bệnh viện: `/routing`. Tài khoản quản trị bệnh viện vẫn dựa trên membership, không tự biến thành role mới hoặc mở quyền dữ liệu toàn hệ thống.
- Backend health: <http://127.0.0.1:5002/api/health>; AI health: <http://127.0.0.1:8000/health>. Mongo riêng 127.0.0.1:27029, `doctis_v2_dev`, replica set `doctis-v2-dev`. Worker không có trang web riêng.
- Các tiến trình local được giữ chạy. Khi cần khởi động lại, dùng [runbook V2](DOCTIS_V2_RUNBOOK.md); không dùng backend/server.js hoặc .env V1/production.

## Mã và kết quả bàn giao

Design system gồm shared shell/topbar/card/empty/confirm/calendar, tokens sáng/tối, biểu đồ Recharts. Ba dashboard có cấu trúc theo vai trò; routing dùng bảng + inspector + audit/công suất; profile có năm tab giữ bản nháp; Auth và trợ lý AI dùng ảnh/emblem mới. Các tab còn lại giữ handler nghiệp vụ và dùng cùng hệ thống hiển thị.

| Kiểm chứng | Kết quả thực tế |
| --- | --- |
| Hồi quy frontend toàn bộ | 225/225 bài, 45 suites, timeout 15 giây; log `ci-acceptance-tests.log` |
| Sau bổ sung chart công suất/giữ đầy đủ insight | 8/8 bài liên quan, 3 suites; log `ci-final-related.log` |
| Visual QA | 157 trường hợp + 12 trường hợp công suất Admin, sáu viewport, hai themes |
| Giao diện trực tiếp | 17 bước Chrome đạt; không có JS error hoặc request ghi ngoài login bị phát sinh |
| API đọc / quyền | 19 kiểm tra đạt, gồm 403 đúng phạm vi, health Backend/AI 200 |
| Build React cuối | CI build đạt, exit 0; API URL chỉ cổng 5002; chưa deploy |
| DB / counter | Xác minh môi trường cô lập; 29 counter, 0 sai lệch, đối soát writes=0 |
| Model | SHA-256 `105799d15706c395fa1b43347bc073ca7a2195edd7a89b16c066e19ab1615444`, giữ nguyên |

Log chi tiết trong `.local-doctis-v2/`; [QA.json](clinical-intelligence/QA.json) có ma trận và danh sách file; [gallery](clinical-intelligence/README.md) có 18 ảnh đại diện trước/sau và theo vai trò được lưu cùng Git. [Manifest assets](../frontend/public/images/clinical-intelligence/assets.json) lưu nguồn built-in image_gen và prompt cuối cho hai ảnh gốc, chế độ generate/transparent. Ảnh bác sĩ là nhân vật hư cấu.

## Lệnh kiểm chứng lại

```powershell
git branch --show-current
git status --short
node backend/scripts/verify-v2-db.js
node backend/scripts/reconcile-v2-routing.js
$env:CI='true'
npm.cmd --prefix frontend test -- --watchAll=false --runInBand --testTimeout=15000
$env:REACT_APP_API_URL='http://127.0.0.1:5002/api'
npm.cmd --prefix frontend run build
```

Không chạy migration, seed hoặc chỉnh counter để xử lý lỗi hiển thị. Bản nháp Chrome không được lưu; login có thể ghi telemetry/session V2 theo cơ chế có sẵn. Bốn mục untracked trước phiên được giữ nguyên: `DOCTIS_GitHub.txt`, `DOCTIS_MaNguon_2026-11-25.zip`, `Tai_lieu_bao_ve_DOCTIS/`, `docs/DOCTIS_V2_LOCAL_CHECK.md`.

## Giới hạn còn mở

Thư mục đính kèm chỉ có văn bản nên chưa đối chiếu được 8 ảnh tham khảo. Chưa nghiệm thu UX với người dùng cao tuổi, WCAG chính thức, Safari/Firefox hoặc native Android/iOS. Các micro-label đã được nâng lên 12px trong đợt phục hồi; lịch sáu tuần, tương phản nút chính và reduced-motion có kiểm chứng riêng. QA ảnh dùng reduced-motion; không thay bằng tuyên bố hiệu năng 3D trên thiết bị thật. OTP/email thật và mọi thao tác ghi không được thử lại end-to-end trong đợt chỉ frontend này. Cảnh báo Browserslist cũ 8 tháng còn tồn tại; chưa tự cập nhật dependency. Các giới hạn hiệu năng/backend và xác thực lâm sàng cũ trong báo cáo Pha 4 vẫn giữ nguyên.

Nếu tiếp tục chỉnh thiết kế: đọc [báo cáo chi tiết](DOCTIS_CLINICAL_INTELLIGENCE.md), kiểm tra Git trước, sửa đúng phần còn thiếu; không tái seed hoặc viết lại các luồng đã được xác nhận.
