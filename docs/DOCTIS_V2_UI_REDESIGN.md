# DOCTIS V2 — dữ liệu trải nghiệm và bản mẫu giao diện

## Phạm vi đã thống nhất

Nhánh `doctis-v2`, nền `1ced65b`. Chỉ DB local đã xác minh `doctis_v2_dev`, Mongo loopback 27029/replset `doctis-v2-dev`. Giữ mã AI, engine điều phối, hợp đồng API, quyền Backend và Mobile. Không push/merge/deploy. Các tệp cá nhân và `DOCTIS_V2_LOCAL_CHECK.md` chưa theo dõi được bảo toàn.

Yêu cầu trực tiếp: bệnh nhân demo có phường/địa chỉ; quản lý cơ sở vào đúng không gian; danh mục phường Đà Nẵng và bệnh viện đái tháo đường từ V1; thiết kế lại Web. Tài liệu đính kèm là đặc tả thiết kế. Đề xuất nhánh mới trong tài liệu không áp dụng vì yêu cầu trực tiếp giữ `doctis-v2`. Chưa nhận được 5 ảnh tham khảo; chỉ có mô tả bằng chữ, không tuyên bố đã phân tích ảnh.

Mốc duyệt tại phần XVI/XIX của tài liệu: thực hiện audit và bản mẫu đăng nhập, tổng quan bệnh nhân/bác sĩ/Admin, điều phối; kiểm thử và chụp ảnh trước/sau để chủ dự án duyệt trước khi áp dụng toàn bộ trang nghiệp vụ.

## Audit

- React 19 / CRA 5 / Router 7; sẵn Framer Motion, react-icons và Recharts. Không cần cài thư viện giao diện mới.
- Route `/`: Login; `/register`: đăng ký/consent; `/forgot`: khôi phục. Login hiện chỉ xét role nên membership quản lý cơ sở (role user) bị đưa vào `/dashboard`.
- `/dashboard`: tổng quan, hồ sơ, chỉ số, phân tích, dự đoán, kế hoạch, lịch hẹn, chăm sóc, chat bác sĩ/AI. Các mục nghiệp vụ được giữ.
- `/doctor`: tổng quan, bệnh nhân/hồ sơ/đơn thuốc/kế hoạch, lịch hẹn, tin nhắn, cảnh báo. Giữ phạm vi bệnh nhân hiện hành.
- `/admin`: tổng quan, điều phối V1, danh mục, phân công, người dùng/quyền. Giữ chức năng hiện hành.
- `/routing`: API V2 dùng quyền đọc lại từ DB; hàng chờ, tiếp nhận, phân công/xác nhận, chuyển giao, chính sách, lịch/công suất, giám sát. Manager có membership đúng nhưng trang hiện còn hiển thị panel bệnh nhân và link về trang bệnh nhân.
- Đã có theme sáng/tối, sidebar thu gọn, giảm chuyển động, biểu đồ số đo thật và artwork. Tái sử dụng thay vì dựng lại ứng dụng.

## Dữ liệu và nguồn

- Danh mục V1 `backend/data/danang-wards.verified.json` gồm 23 phường, mã nội bộ DOCTIS. Không hiểu nhầm thành toàn bộ 94 đơn vị cấp xã (70 xã, 23 phường, 1 đặc khu).
- Đối chiếu nguồn chính thức: <https://danangportal.gov.vn/web/dng/don-vi-hanh-chinh> (tra cứu 06/12/2026).
- 12 cơ sở từ `danang-diabetes-hospitals.selection.json` / `danang-hospitals.source.json` là danh sách chủ dự án chọn trong V1; không đồng nghĩa tất cả đã xác minh hiện hành hoặc tham gia mạng lưới DOCTIS. Cơ sở thai sản không được tự coi là cơ sở nội tiết người lớn nói chung.
- Nguồn chuyên khoa công khai để tham khảo: <https://trungtamnoitiet.familyhospital.vn/gioi-thieu/>. Không dùng số liệu công suất thực tế của website bệnh viện làm công suất demo.
- Chỉ tạo dữ liệu tài khoản giả lập `.test`, cơ sở mô phỏng ghi rõ nhãn, lịch/công suất giả lập. Không sửa hồ sơ/quan hệ chăm sóc không rõ nguồn, không xóa dữ liệu.

## Kế hoạch thực hiện

1. Chụp hiện trạng; sửa điều hướng manager bằng `GET /v2/routing/me`, không đổi enum role/API.
2. Script seed V2 an toàn, dry-run mặc định, chèn danh mục thiếu và hồ sơ demo có địa chỉ; không ghi đè tài khoản/bệnh viện lạ.
3. Design tokens teal/blue/violet; theme sáng/tối/hệ thống; đăng nhập hai vùng, SVG gốc; tổng quan phân vai và trung tâm điều phối có hướng dẫn rõ.
4. Test logic đăng nhập/quyền, kiểm thử seed lặp lại, build, hồi quy liên quan, ảnh Chrome các kích thước và theme; đối soát counter chỉ đọc; checksum AI.
5. Cập nhật kết quả thực tế, danh sách file và giới hạn. Chờ duyệt bản mẫu trước khi nhân rộng giao diện.

## Tiến độ 07/12/2026

### Đã triển khai và kiểm chứng

- Login gọi API quyền hiện tại trước khi điều hướng role user. Manager vào `/routing`; nếu đọc quyền thất bại, không đưa nhầm sang bệnh nhân và không giữ phiên đăng nhập dở dang. Bỏ alert gây gián đoạn, thêm hiện/ẩn mật khẩu.
- Manager không còn biểu mẫu yêu cầu chăm sóc của bệnh nhân hoặc link về dashboard bệnh nhân. Backend vẫn kiểm tra membership/cơ sở như trước.
- Bản mẫu login hai vùng, SVG gốc đội ngũ chăm sóc/cơ thể minh họa; tokens teal/blue/violet, theme sáng/tối/hệ thống, hiệu ứng có giảm chuyển động. Tái sử dụng layout/sidebar và các thư viện sẵn có.
- Tổng quan bệnh nhân có địa chỉ/phường/cơ sở/bác sĩ và timeline từ API; giữ biểu đồ số đo, dự đoán, lịch hẹn, kế hoạch và các mục V1. Tổng quan bác sĩ/Admin có banner mới, số liệu và phân bố trạng thái thật. Có nhãn phân biệt số toàn hệ thống với một trang hàng việc, không suy công suất còn lại từ giới hạn cấu hình.
- Trung tâm điều phối có sidebar, hướng dẫn tiếp nhận → worker phân công, thẻ trạng thái, timeline, theme và menu mobile hỗ trợ Escape/Tab. Giữ các API action và optimistic revision/idempotency cũ.
- Sửa tiêu đề bác sĩ bị co về 0px ở 360/390px và độ tương phản một số mục điều hướng. Không nhân rộng CSS mới vào toàn bộ form nghiệp vụ trước duyệt.

### Dữ liệu local đã chuẩn bị

- `seed-v2-danang-demo.js`: dry-run mặc định, xác minh DB trước mọi ghi, transaction danh mục, chèn 23 phường thiếu và 12 cơ sở tham chiếu V1. Giữ phường giả lập cũ vì còn tham chiếu; không xóa để ép tổng collection bằng 23.
- Ba cơ sở có nhãn `MÔ PHỎNG`: C Đà Nẵng (giữ ID fixture cũ và 10 bác sĩ A–J), Gia Đình (hai bác sĩ demo mới), Hoàn Mỹ (hai bác sĩ demo mới). Chỉ các cơ sở mô phỏng này có chính sách tiếp nhận demo. Chín cơ sở còn lại giữ `verified:false`, `acceptingPatients:false`; địa chỉ V1 cần đối chiếu hiện hành.
- `prepare-v2-demo-patients.js`: đăng ký 23 tài khoản `.test` qua API hiện có, mỗi phường một hồ sơ. Sáu hồ sơ mới được tiếp nhận bằng API của manager rồi worker phân công; một hồ sơ để chờ bệnh viện; 16 hồ sơ chưa xác nhận nhu cầu/consent để thử bổ sung thông tin. Không tự cấp consent cho người dùng có sẵn.
- Đã bổ sung địa chỉ cho hai tài khoản giả lập cũ qua `PATCH /care-team/address`, bảo toàn phân công. `patient@doctis-v2.test` là fixture cũ, intake địa chỉ dùng trạng thái thủ công V1; dùng tài khoản `demo-dn-*` để trải nghiệm tự động V2 đầy đủ, không ép chuyển schema/trạng thái legacy.
- Hiện có 43 tài khoản: 1 Admin, 14 bác sĩ, 3 manager, 25 bệnh nhân giả lập. Mật khẩu demo giữ nguyên trong tệp local đã có; không lưu vào Git/tài liệu.
- Chạy lại seed đã xác minh không tăng số bản ghi và không thay assignment, reservation, panel/capacity counter. Phân công bệnh nhân UI cũ vẫn là bác sĩ J tại cơ sở C mô phỏng.
- Đối soát sau chuẩn bị: `scanned:29`, `issueCount:0`, `truncated:false`, `writes:0`. Không phải phép thử tải hay nghiệm thu khả năng tiếp nhận thật.

### Tài khoản để trải nghiệm

Đăng nhập <http://localhost:3002>, dùng mật khẩu thử nghiệm đã cung cấp trước đó. Không dùng tài khoản thật.

| Bệnh nhân demo | Phường | Cơ sở mô phỏng | Bác sĩ hiện phụ trách |
| --- | --- | --- | --- |
| `demo-dn-hai-chau@doctis-v2.test` | Hải Châu | C Đà Nẵng | `doctor-f@doctis-v2.test` |
| `demo-dn-hoa-cuong@doctis-v2.test` | Hòa Cường | Gia Đình | `doctor-family-b@doctis-v2.test` |
| `demo-dn-thanh-khe@doctis-v2.test` | Thanh Khê | Hoàn Mỹ | `doctor-hoanmy-b@doctis-v2.test` |
| `demo-dn-an-khe@doctis-v2.test` | An Khê | C Đà Nẵng | `doctor-a@doctis-v2.test` |
| `demo-dn-an-hai@doctis-v2.test` | An Hải | Gia Đình | `doctor-family-a@doctis-v2.test` |
| `demo-dn-son-tra@doctis-v2.test` | Sơn Trà | Hoàn Mỹ | `doctor-hoanmy-a@doctis-v2.test` |
| `demo-dn-ngu-hanh-son@doctis-v2.test` | Ngũ Hành Sơn | Chờ C Đà Nẵng tiếp nhận | Chưa phân công |
| `demo-dn-hoa-khanh@doctis-v2.test` | Hòa Khánh | Chưa yêu cầu điều phối | Chưa phân công |

Các phường còn lại dùng mẫu email `demo-<code viết thường>@doctis-v2.test`, ví dụ `demo-dn-hoi-an@doctis-v2.test`. Danh sách đầy đủ trong `.local-doctis-v2/danang-demo-scenarios.json`.

| Quản lý | Phạm vi |
| --- | --- |
| `hospital@doctis-v2.test` | C Đà Nẵng mô phỏng, bác sĩ A–J |
| `hospital-family@doctis-v2.test` | Gia Đình mô phỏng, `doctor-family-a/b` |
| `hospital-hoanmy@doctis-v2.test` | Hoàn Mỹ mô phỏng, `doctor-hoanmy-a/b` |

Thử quy trình:

1. Đăng nhập `hospital@doctis-v2.test` → `/routing`; chọn trạng thái **Chờ bệnh viện xác nhận** và hồ sơ Ngũ Hành Sơn.
2. **Xác nhận tiếp nhận** chỉ khi thử kịch bản demo. Worker tìm bác sĩ còn công suất, cùng cơ sở; bấm **Tải lại** để xem kết quả. Khi hết hạn giữ chỗ, đọc trạng thái mới thay vì gửi quyết định cũ.
3. Đăng nhập bệnh nhân tương ứng → tổng quan/đội ngũ chăm sóc để xem bác sĩ thật trong kết quả phân công; đăng nhập đúng email bác sĩ đó để xem hồ sơ.
4. Tab **Chính sách và công suất** dùng để xem lịch/giới hạn. Giới hạn đang là giả lập, không lấy công suất thật của bệnh viện. Không cần tăng giới hạn để ép thuật toán.
5. Với hồ sơ Hòa Khánh/chưa chọn nhu cầu: mở Điều phối, đọc và chọn rõ nhu cầu/chia sẻ/khoảng cách chưa xác định, rồi gửi yêu cầu. Không có tọa độ xác minh nên hệ thống không tuyên bố bệnh viện gần nhất.

### Kiểm thử thực tế

- Frontend: lượt cuối chạy riêng đạt **222/222, 44 suites**, 53,809 giây. Lượt đầy đủ khi chạy cùng build/Chrome có 1 ca AI quá hạn 5 giây (221/222); lượt chạy riêng đã đạt, không sửa AI hay tăng timeout để che lỗi. Giữ log cả lượt lỗi và lượt đạt.
- Backend unit: **186 đạt, 26 bỏ qua có điều kiện, 0 lỗi** (212 bài). Lượt chạy sandbox bị `spawn EPERM`; chạy lại được phép ngoài sandbox đã đạt. Không bật suite Mongo ghi fixture vì đang giữ bộ demo cho trải nghiệm.
- React build với `CI=true`, `REACT_APP_API_URL=http://127.0.0.1:5002/api`: đạt, không cảnh báo ESLint. Có thông báo Browserslist cũ; chưa cập nhật dependency không liên quan.
- Chrome: **60 tổ hợp** (5 màn hình × 2 theme × 6 độ rộng: 360/390/768/1024/1440/1920). Không tràn ngang, không tiêu đề bị ẩn/co 0px, không lỗi JavaScript. Các request 404 kế hoạch chưa tồn tại là empty-state hiện có (`NO_CURRENT_PLAN`), được ghi riêng, không che lỗi API khác.
- Kiểm tra bổ sung riêng login sau chỉnh chiều cao và manager sau chỉnh menu: mỗi màn hình 12 tổ hợp đều đạt. Menu mobile nhận focus, giữ Tab trong menu, Escape đóng và trả focus về nút mở đã kiểm chứng trên Chrome.
- API local: **9/9 kiểm tra** đúng status/quyền, gồm manager đúng cơ sở, từ chối cơ sở khác/metrics, bệnh nhân không xem queue/metrics, đọc đội ngũ và địa chỉ, hàng việc bác sĩ, health.
- Health React 3002, Backend 5002, AI 8000 đều HTTP 200. Worker đang chạy cùng allowlist ba cơ sở; API/worker được khởi động lại đúng tiến trình V2 đã xác minh, không dừng Mongo/V1/AI.
- SHA-256 `AI/health_model.pkl`: `105799d15706c395fa1b43347bc073ca7a2195edd7a89b16c066e19ab1615444`, không đổi.

Log/ảnh chỉ lưu local trong `.local-doctis-v2/ui-redesign/`: `before-login.png`, `before-patient.png`, `before-doctor.png`, `before-admin.png`, `before-routing.png`, `after-<role>-<theme>-<width>.png`, `after-hospital-policy.png`, `after-routing-detail.png`, `browser-check.json`, `live-api-check.json`. Lượt chụp trước manager bị gián đoạn khi sửa mã nên không có ảnh before-manager hoàn chỉnh. Công cụ Windows UI không khởi tạo được do Node 22.19 thấp hơn yêu cầu công cụ; dùng Chrome cài sẵn qua Playwright local, không nâng Node/dependency ứng dụng.

### Chạy lại local

Đọc runbook cách khởi động Mongo riêng, xác minh DB trước. Sau đó:

```powershell
node backend/scripts/verify-v2-db.js
node backend/scripts/seed-v2-danang-demo.js
# Chỉ cần áp dụng khi muốn chuẩn bị bộ demo và đã kiểm tra dry-run:
node backend/scripts/seed-v2-danang-demo.js --apply
```

Đặt biến ở **cả terminal Backend và worker**:

```powershell
$env:AUTO_ROUTING_ENABLED='true'
$env:AUTO_ROUTING_HOSPITAL_IDS='cb13072126a8e4cbcc7d5242,31e454ca57b49cc072eb59e1,9292d966970d7a10b0d686ef'
# Terminal Backend: node backend/scripts/dev-v2-server.js
# Terminal worker:  node backend/workers/routingWorker.js
```

Sau khi các runner đã chạy đúng cấu hình có thể chuẩn bị bệnh nhân qua API (không cần chạy lại khi đã có demo):

```powershell
node backend/scripts/prepare-v2-demo-patients.js
node backend/scripts/prepare-v2-demo-patients.js --apply
```

React: giữ `REACT_APP_API_URL=http://127.0.0.1:5002/api`, `PORT=3002`, chạy `npm.cmd --prefix frontend start`. Backend <http://127.0.0.1:5002/api/health>; AI <http://127.0.0.1:8000/health>. Không dùng entry point/ENV V1 để chạy demo.

### File thay đổi

- Backend: hai script demo nêu trên; không sửa route/controller/engine/schema/model AI.
- Frontend: `App.js`, `CSS/premium-preview.css`; mới `components/premium/{PremiumPrimitives,OperationsPreview,OperationsPreview.test}.jsx`; sửa `PatientOverview.jsx`, `studio/StudioPreferences.jsx`; `pages/Auth/{Login.jsx,Login.welcome.test.jsx}`; `pages/Dashboard/{Dashboard.jsx,Dashboard.presentation.test.jsx,DoctorDashboard.jsx}`; `pages/admin/AdminDashboard.jsx`; `pages/{RoutingWorkspace.jsx,RoutingWorkspace.test.jsx}`.
- Tài liệu: báo cáo này. Asset SVG viết trực tiếp trong component, không dùng ảnh bên thứ ba, không cài thêm thư viện ứng dụng.

Commit dữ liệu demo local: `e1a8f2c`. Bản mẫu Web và báo cáo được lưu thành commit riêng tiếp theo trên `doctis-v2`; xem `git log -2 --oneline`. Các tệp cá nhân chưa theo dõi và `DOCTIS_V2_LOCAL_CHECK.md` không được đưa vào commit.

### Chưa nghiệm thu / chờ duyệt

- Chưa có 5 ảnh tham khảo để đối chiếu. Đồ họa hiện là SVG gốc; chưa bổ sung ảnh chụp bác sĩ thương mại/3D giải phẫu chuyên sâu.
- Chưa nhân rộng bản mẫu sang mọi trang đăng ký, chat, dự đoán và form quản lý; các trang nghiệp vụ cũ vẫn hoạt động và giữ giao diện hiện hữu. Đây là mốc duyệt Giai đoạn 2, không phải tuyên bố hoàn thành toàn bộ đặc tả.
- Chưa kiểm định WCAG toàn ứng dụng, Lighthouse, thiết bị thật hoặc tải production. Kiểm tra responsive không thay thế kiểm thử assistive technology/native Mobile; Mobile không đổi.
- Không xác minh lại năng lực chuyên khoa/địa chỉ hiện hành của toàn bộ 12 bệnh viện; không coi catalogue V1 là hợp đồng nhận bệnh DOCTIS.
- Giữ các giới hạn hiệu năng/SMTP/native trong báo cáo Pha 4 và local check trước. Không có push/merge/deploy hoặc thay đổi main/backup.
