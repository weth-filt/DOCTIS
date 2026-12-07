# DOCTIS 2.0 — Clinical Intelligence

## Phạm vi và checkpoint — 07/12/2026

Thực hiện toàn bộ đặc tả mới trong tệp đính kèm `5b15a8e6-1f79-4786-96bf-26e468a3d7b5/Pasted text.txt`. Yêu cầu này thay thế mốc chờ duyệt bản mẫu trước. Chỉ nhánh `doctis-v2`, checkpoint tag `checkpoint/clinical-intelligence-2026-12-07` tại `8b04296`. Không reset/xóa file cá nhân, không sửa Backend, database, AI, API/RBAC, worker hoặc Mobile, không push/merge/deploy.

DB local đã xác minh đúng `doctis_v2_dev`, loopback 27029, replica set `doctis-v2-dev`, marker syntheticOnly. Đợt thiết kế này không đổi/seed database. Kiểm thử hiển thị dùng bộ giả lập V2 đã có; không hardcode số liệu vào giao diện.

Thư mục đính kèm chỉ có tệp văn bản, không có 8 ảnh. Không tuyên bố đã xem hoặc đối chiếu những ảnh đó. Chuẩn triển khai là thông số rõ ràng trong tài liệu: sidebar 216–240px, header 60–72px, KPI 100–135px, banner bác sĩ 150–190px, biểu đồ ở vùng nhìn đầu, sans-serif, màu nhấn phân vai.

## Visual audit

- Bản `8b04296` còn banner 250–350px, chỉ số 185px, card điều phối dài nằm trước biểu đồ bệnh nhân. Bố cục một chiều khiến dữ liệu chính bị đẩy xuống dưới 900px.
- CSS cũ chồng nhiều lớp `clinical-theme`, `studio-experience`, `patient-redesign`, `role-studio`; token heading còn serif. Chỉ scope `premium-preview` trên overview làm form, chat và các tab khác thiếu đồng bộ.
- PatientOverview còn hình người SVG đơn giản. Login/Doctor dùng cùng minh họa vector. Cần tài sản ảnh mới và cấu trúc dashboard theo vai trò.
- Profile có ảnh thẻ lớn dạng trang trí, masthead/thông tin lặp; cần profile header gọn và điều hướng tab nhưng giữ cùng input, validation và upload handler.
- Routing có sidebar tốt hơn trước nhưng vẫn banner và hai panel lớn; cần data table, biểu đồ trạng thái/công suất, detail có thứ tự quyết định và xác nhận thao tác quan trọng.

## Kiểm kê màn hình thực có

| Route / vai trò | Các màn hình và nghiệp vụ cần giữ |
| --- | --- |
| `/`, `/register`, `/forgot`, `/reset/:token` | Login, đăng ký/phường/consent, OTP/reset; reset route chuyển quy trình cũ |
| `/dashboard` — bệnh nhân | Tổng quan, hồ sơ cá nhân/người thân/địa chỉ/y tế/khẩn cấp/upload, nhập chỉ số, lịch sử & biểu đồ/3D, AI/dự đoán, chăm sóc/kế hoạch/lịch nhắc, đội ngũ/bệnh viện, lịch hẹn/hủy, đơn thuốc, chat bác sĩ & AI/tệp/lịch sử, lời khuyên, thông báo |
| `/doctor` — bác sĩ | Tổng quan, bệnh nhân & drawer hồ sơ, chỉ số/lịch sử, kế hoạch/đơn thuốc/lịch hẹn, thông báo, chat/tệp, cảnh báo; không mở rộng phạm vi dữ liệu |
| `/admin` — quản trị | Tổng quan, điều phối V1, danh mục/phường/bệnh viện, phân công, tài khoản/quyền, sửa bác sĩ, modal/đối chiếu legacy |
| `/routing` — theo quyền | Queue, chi tiết/timeline/audit, tiếp nhận/xác nhận/phân công/chuyển giao/kết thúc, chính sách/lịch/công suất, membership, metrics/đối soát/worker chỉ Admin, lựa chọn riêng bệnh nhân |

Các tab nội bộ trên dashboard không tự tạo route giả. Bảng/hộp thoại và loading/empty/error của mỗi nhóm cũng phải dùng cùng tokens.

## Thực hiện theo giai đoạn

1. Audit, checkpoint và assets gốc; chụp baseline local. **Đã thực hiện**: ảnh Login/Patient/Doctor/Admin/Routing/Profile 1440×900 trong `.local-doctis-v2/clinical-intelligence/before/`.
2. Foundation: **đã tích hợp** shared shell/topbar, tokens sáng/tối, card/empty/confirmation/calendar, biểu đồ Recharts, skip navigation, motion/reduced motion. Không thêm dependency.
3. Dashboard Patient/Doctor/Admin và auth, routing, profile, AI có cấu trúc mới và dữ liệu hiện có.
4. Đồng bộ form/table/dialog/notification/chat và mọi màn hình thực có; giữ handlers và API.
5. Visual QA đúng sáu viewport/two themes và các màn hình nghiệp vụ; sửa layout theo ảnh chụp.
6. Hồi quy/build/checksum/API scope; ghi kết quả thực tế, commit theo giai đoạn.

## Assets

`frontend/public/images/clinical-intelligence/`: ảnh nhân viên y tế hư cấu chất lượng photographic, mô hình giải phẫu giáo dục 3D tạo riêng bằng built-in image_gen; đã kiểm tra trực quan. Prompt cuối cùng và nguồn công cụ trong `assets.json`. Không gắn ảnh hư cấu làm ảnh hồ sơ bác sĩ thật. Mô hình giải phẫu chỉ minh họa, không phải hình chẩn đoán hoặc tài liệu giải phẫu đã thẩm định.

## Kết quả kiểm chứng

Chưa đánh dấu hoàn tất trước khi triển khai và chạy kiểm thử. Các kết quả/giới hạn sẽ cập nhật tại đây sau từng giai đoạn.

- Kiểm thử foundation/auth/consent/profile draft/biểu đồ: 22/22 đạt, 5 suites. Chưa thay đổi bất cứ Backend/DB/AI nào trong đợt này.
- Visual QA vòng đầu phát hiện CSS grid cũ cộng thêm margin sidebar làm lãng phí thêm 224px; đã sửa nguyên nhân cấu trúc layout. Phát hiện font serif còn bị selector cũ ưu tiên; dùng reset font chung trong shell, không chỉ sửa từng tiêu đề.
- Chuyển hồ sơ sang tab làm một bài kiểm thử địa chỉ cũ tìm option trong phần đang ẩn. Đã cập nhật tương tác kiểm thử để mở tab địa chỉ và y tế tương ứng; giữ các assertion bảo toàn bản nháp và payload không chứa trường địa chỉ bảo vệ. Chờ kết quả chạy lại, không đánh dấu đạt trước.
