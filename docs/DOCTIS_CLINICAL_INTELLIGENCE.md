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
3. **Đã triển khai** Dashboard Patient/Doctor/Admin, auth, routing, profile và nhận diện AI. PatientOverview là shim tới màn hình mới; KPI/charts lấy dữ liệu hiện có. ClinicalRoleOverviews đang được dùng thực tế trong Doctor/Admin. Queue dùng bảng + detail inspector; xác nhận end-care giữ revision/reason/requestId, không thêm API.
4. **Đã tích hợp** shell/tokens cho mọi tab của ba vai trò, form/table/dialog/notification/chat. Profile gồm năm tab giữ input mounted để không mất draft; validation mở đúng tab, địa chỉ vẫn dùng endpoint riêng. Vòng QA cuối tiếp tục xác minh CSS chồng từ V1.
5. Visual QA đúng sáu viewport/two themes và các màn hình nghiệp vụ; sửa layout theo ảnh chụp.
6. Hồi quy/build/checksum/API scope; ghi kết quả thực tế, commit theo giai đoạn.

## Assets

`frontend/public/images/clinical-intelligence/`: ảnh nhân viên y tế hư cấu chất lượng photographic, mô hình giải phẫu giáo dục 3D tạo riêng bằng built-in image_gen; đã kiểm tra trực quan. Prompt cuối cùng và nguồn công cụ trong `assets.json`. Không gắn ảnh hư cấu làm ảnh hồ sơ bác sĩ thật. Mô hình giải phẫu chỉ minh họa, không phải hình chẩn đoán hoặc tài liệu giải phẫu đã thẩm định.

## Design System và đối chiếu

Nguồn triển khai: `frontend/src/CSS/clinical-intelligence.css`, `frontend/src/components/clinical/ClinicalShell.jsx`, `ClinicalCharts.jsx`. Các trang thật nhập shared shell; không tạo trang demo riêng thay cho hệ thống.

| Hạng mục | Quy ước mới |
| --- | --- |
| Typography | Be Vietnam Pro / Inter / Segoe UI / sans-serif; khi không tải font mạng dùng font hệ thống. Không phụ thuộc dịch vụ ảnh/font bên ngoài để vận hành. |
| Màu chính | Blue #2563eb, teal #0d9488, purple #8b5cf6; nhóm màu phụ rose/amber cho biểu đồ trạng thái. |
| Nền sáng / tối | #f4f7fc / #0b1220; card #ffffff / #162235; chữ #17243d / #f1f5f9. |
| Khung | Sidebar 224px, thu gọn 72px; header 68px; padding desktop 20×24px; gap chủ đạo 16–18px, radius card 15px. |
| Card | KPI theo loại chỉ số; card ảnh chào bác sĩ 190px; anatomy giáo dục; card AI có emblem riêng; bảng/audit/timeline giữ dữ liệu hiện có. |
| Biểu đồ | Recharts, tooltip và nền theo theme; line tuyến tính giữ khoảng thiếu dữ liệu, không tạo dao động giả; donut/bar chỉ từ số liệu API. |
| Tương tác | Focus ring rõ, skip navigation, keyboard trap/restore cho modal, xác nhận thao tác end-care, trạng thái busy/error/empty. |
| Motion | Reveal khoảng 220ms, hover nhẹ, tôn trọng reduced-motion và chế độ đơn giản; không thay scene 3D/thuật toán cũ. |

| Trước checkpoint | Sau nâng cấp |
| --- | --- |
| Dashboard bệnh nhân theo trục dọc, biểu đồ ở dưới fold | Lưới 3/6/3: anatomy, KPI/biểu đồ, lịch hẹn/AI/kế hoạch; mobile đưa KPI và biểu đồ lên trước. |
| Bác sĩ có banner lớn, thiếu lịch tháng trong overview | Ảnh bác sĩ hư cấu, lịch tháng tương tác, KPI, lịch hôm nay, shortcut, donut và danh sách bệnh nhân. |
| Admin chủ yếu các thẻ thống kê/đường dẫn | Operations Center gồm KPI, bar tải bệnh nhân, donut điều phối, intake gần đây và danh bạ bác sĩ. |
| Routing danh sách nút và banner cao | Queue dạng bảng/tìm trong trang đã tải, khung chi tiết, audit/timeline, roster giới hạn cấu hình, biểu đồ và xác nhận kết thúc. |
| Profile dài, masthead lặp và ảnh thẻ | Header/avatar gọn, năm tab; bản nháp vẫn giữ trong cùng state/input, validation chuyển đến phần cần sửa. |
| Font và màu chỉ sửa từng overview | Shared shell/tokens áp dụng mọi tab, auth và modal; lớp ưu tiên xử lý CSS V1 tải sau. |

## Cách dùng local

Mở `http://localhost:3002/`, đăng nhập bằng tài khoản giả lập V2 hiện có. Bệnh nhân đến `/dashboard`, bác sĩ `/doctor`, Admin `/admin`, quản trị bệnh viện `/routing`. Đổi sáng/tối từ nút theme trên header; trong Routing/Auth có thêm lựa chọn theo hệ thống. Chọn chỉ số trên KPI/anatomy để đổi biểu đồ, dùng bộ lọc ngày/trục; lịch tháng bác sĩ có nút tháng trước/sau và số cuộc hẹn đã lưu cho ngày được chọn. Profile chuyển tab không tự lưu; địa chỉ và hồ sơ lâm sàng vẫn có hành động lưu riêng.

Backend: `http://127.0.0.1:5002/health`; AI: `http://127.0.0.1:8000/health`. Các lệnh khởi động, cờ pilot và bảo vệ database giữ nguyên tại [runbook](DOCTIS_V2_RUNBOOK.md). Chạy React riêng: `$env:HOST='127.0.0.1'; $env:PORT='3002'; $env:REACT_APP_API_URL='http://127.0.0.1:5002/api'; npm.cmd --prefix frontend start`. Không chạy entry point backend V1 hoặc nạp `.env` production.

Ảnh chụp và log được giữ trong `.local-doctis-v2/clinical-intelligence/` (Git ignored, chỉ dữ liệu giả lập), không đưa thông tin đăng nhập/token vào báo cáo hoặc commit. Tệp kiểm tra Browser dùng Playwright cục bộ và Chrome đã cài; không thêm Playwright vào dependency ứng dụng.

## Kết quả kiểm chứng

Chưa đánh dấu hoàn tất trước khi triển khai và chạy kiểm thử. Các kết quả/giới hạn sẽ cập nhật tại đây sau từng giai đoạn.

- Kiểm thử foundation/auth/consent/profile draft/biểu đồ: 22/22 đạt, 5 suites. Chưa thay đổi bất cứ Backend/DB/AI nào trong đợt này.
- Visual QA vòng đầu phát hiện CSS grid cũ cộng thêm margin sidebar làm lãng phí thêm 224px; đã sửa nguyên nhân cấu trúc layout. Phát hiện font serif còn bị selector cũ ưu tiên; dùng reset font chung trong shell, không chỉ sửa từng tiêu đề.
- Chuyển hồ sơ sang tab làm một bài kiểm thử địa chỉ cũ tìm option trong phần đang ẩn. Đã cập nhật tương tác kiểm thử để mở tab địa chỉ và y tế tương ứng; giữ các assertion bảo toàn bản nháp và payload không chứa trường địa chỉ bảo vệ. Chờ kết quả chạy lại, không đánh dấu đạt trước.
- Vòng Chrome đầu: 153 trường hợp, sáu viewport chính xác trong yêu cầu, hai themes; không pageerror/API bất thường/tràn ngang toàn trang. Ảnh trong `.local-doctis-v2/clinical-intelligence/qa/`. Đã xem ảnh thực tế và phát hiện nền trắng bộ lọc ở dark mode, font nghiêng cũ, avatar placeholder và khoảng trống routing. Đã sửa CSS chung; cần dùng kết quả vòng cuối để nghiệm thu.
- Hồi quy có lượt đạt 224/225, bài còn lại timeout 5 giây ở chuỗi tương tác nhiều tab; một lượt khác timeout thêm bài hủy lịch khi máy bận (223/225). Không giảm assertion hoặc đổi nghiệp vụ để bỏ lỗi. Bài đối soát draft được cấp 15 giây riêng; lệnh nghiệm thu dùng `--runInBand --testTimeout=15000` cho môi trường Windows hiện tại. Kết quả cuối sẽ ghi sau khi chạy xong.
- API đọc thực tế: login bốn vai trò; bệnh nhân/bác sĩ/quản trị bệnh viện bị từ chối metrics (403), chỉ Admin đọc được; bệnh nhân không đọc queue; queue quản trị bệnh viện chỉ chứa cơ sở được cấp quyền. Profile, health history, care-team, lịch hẹn, đơn thuốc, reminders, notifications và AI history trả về 200. Health Backend/AI trả 200. Báo cáo `.local-doctis-v2/clinical-intelligence/api-read-check.json`, không ghi hồ sơ lâm sàng.
- Xác minh lại DB V2 thành công; đối soát 29 counter, 0 sai lệch, `writes: 0`. Model SHA-256 vẫn `105799d15706c395fa1b43347bc073ca7a2195edd7a89b16c066e19ab1615444`. Main/backup vẫn lần lượt `c6878206ce15117012c019b3649517baad53bf87` / `240f0e1c7eaf7628dd5f982c955df3449cc98447`.
- Hồi quy nghiệm thu: **225/225 tests, 45/45 suites đạt**, 122,018 giây với `CI=true`, `--watchAll=false --runInBand --testTimeout=15000`. Log `.local-doctis-v2/ci-acceptance-tests.log`. Bao gồm auth/register/consent, profile/upload/draft, health/model presentation, care plan/reminder, appointment/cancel, chat/AI/concurrency, notifications và routing/scope/confirmation. Đây là kiểm thử frontend mock API, khác với 19 kiểm tra API đọc và Chrome thực tế; không thay bằng tuyên bố backend đồng thời đã chạy lại.
