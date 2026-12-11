# Báo Cáo Bàn Giao Hiệu Chỉnh Giao Diện — DOCTIS Clinical Intelligence 5.0

- **Dự án:** DOCTIS 2.0 (`d:\HeThongChamSocSucKhoeThogMinh`)
- **Nhánh phát triển:** `doctis-v2` (xuất phát từ commit `61281d5`)
- **Phạm vi thực hiện:** Frontend React (`frontend/src/`), Design System CSS, kiểm thử Jest/Production Build, Visual QA trên trình duyệt Chrome thật ở mức zoom `100%` kết nối môi trường cô lập `doctis_v2_dev`.
- **Ràng buộc an toàn đã bảo toàn tuyệt đối:**
  - Không thay đổi Backend, hợp đồng REST API, JWT/RBAC, thuật toán điều phối tự động, routing worker, cấu trúc/dữ liệu MongoDB, hoặc ứng dụng Mobile.
  - Không thay đổi model AI (`AI/health_model.pkl` giữ nguyên SHA-256 `105799D15706C395FA1B43347BC073CA7A2195EDD7A89B16C066E19AB1615444`).
  - Không chạm tới nhánh `main` (`c687820`), `backup-doctis-v1` (`240f0e1`), database V1 hay production.
  - Không tạo dữ liệu sức khỏe giả, phần trăm tăng trưởng giả, sparkline giả hoặc trạng thái Online/Offline giả trên UI.

> **Ghi chú trung thực về 10 ảnh tham khảo (Mục 3 Master Prompt):** Trong phiên làm việc này, tin nhắn văn bản không có tệp đính kèm hình ảnh ngoài (`01`–`10`). Tuân thủ đúng quy định tại Mục 3 (*"Nếu không thể truy cập ảnh đính kèm, phải báo rõ ảnh nào chưa thể kiểm tra và tiếp tục dựa trên mô tả cụ thể trong prompt này; không được tuyên bố đã đối chiếu trực quan khi chưa thực hiện"*), nhóm phát triển ghi nhận rõ cả 10 ảnh đính kèm ngoài chưa được truy cập trực tiếp, đồng thời thực hiện đối chiếu trực quan 100% trên bộ ảnh chụp Chrome thực tế Before/After ở mức zoom `100%` tại `.local-doctis-v2/ui5-20261210/before/` và `.local-doctis-v2/ui5-20261210/after/` kết hợp bảng đặc tả chi tiết của 10 ảnh trong Master Prompt.

---

## 1. Các vấn đề ban đầu

Qua kiểm tra trực tiếp mã nguồn và đo đạc DOM thực tế bằng Chrome ở mức zoom `100%` (`.local-doctis-v2/ui5-20261210/before/`), giao diện trước khi sửa tồn tại các vấn đề chính:

1. **Tỷ lệ khung hình phóng đại, mật độ thông tin thấp:** Topbar cao `68px`, tiêu đề trang `29px`–`36px`, padding và khoảng cách card `18px`–`24px`. Tại `1440×900`, khối giải phẫu trên Dashboard bệnh nhân cao tới `555px`, đẩy đáy biểu đồ chính xuống `y = 911px` (bị cắt khỏi màn hình đầu tiên ở `1440×900`, `1920×870` và `1366×768`).
2. **Màn hình Xin chào (Welcome Screen) mất tương phản nghiêm trọng ở Light Mode:** Nền trang sáng (`#f4f7fc`) nhưng vẫn kế thừa chữ xanh mint nhạt (`rgb(182, 244, 223)`) và trắng mờ từ stylesheet cũ khiến tên thương hiệu, lời chào và thông điệp gần như không đọc được.
3. **Chat Bác sĩ – Bệnh nhân bị bó hẹp ở giữa màn hình:** Trên desktop `1440×900`, toàn bộ khung chat Bác sĩ – Bệnh nhân chỉ rộng `702.8px` (nằm tại `x = 480.6px`), vùng tin nhắn chỉ còn `410.8px`, để trống gần `500px` hai bên.
4. **DOCTIS AI chiếm dụng diện tích bởi khối chào lớn và thiếu cơ chế thu gọn lịch sử trên desktop:** Khối welcome icon `110×112px` và textarea cao làm thu hẹp vùng hội thoại; thanh lịch sử cố định chưa thể đóng/mở linh hoạt trên màn hình vừa.
5. **Xung đột màu sắc và cắt mục ở Sidebar (đặc biệt Admin & Bác sĩ):** Khi hover mục Admin, nền chuyển sang xanh cổ vịt đậm (`#164644`) kèm hiệu ứng dịch ngang `translateX(2px)`; khi active, dòng mô tả phụ `.admin-menu-copy small` biến thành chữ trắng mờ (`rgba(255,255,255,0.68)`) trên nền xanh nhạt `#eaf2ff`. Ngoài ra, khi danh sách điều hướng dài, các mục cuối (`Trò chuyện với bác sĩ`, `Lời khuyên bác sĩ`) bị che khuất bởi đáy sidebar.
6. **Trung tâm Điều phối bệnh nhân (Routing Workspace) ngược tỷ lệ Master–Detail:** Phần header + thẻ KPI + mô tả chiếm hơn `450px` chiều cao đầu trang; lưới chia `1.55fr : 1fr` kèm bảng `min-width: 530px` khiến cột hàng chờ rộng hơn cột chi tiết hồ sơ và danh sách dài làm tăng chiều cao toàn trang.
7. **Trang Nhập dữ liệu sức khỏe & Form Dark Mode chưa đồng bộ hoàn toàn:** Phần đầu trang nhập dữ liệu chiếm nhiều chiều cao; thẻ `<select>` trong Dark Mode còn bị nền trắng do quy tắc legacy `!important` từ CSS cũ.

---

## 2. Nguyên nhân kỹ thuật

1. **Xung đột CSS Specificity & thứ tự cascade:** `frontend/src/workspaceStyles.js` nạp đồng thời các stylesheet thế hệ cũ (`Dashboard.css`, `DoctorDashboard.css`, `admin.css`, `role-studio.css`, `studio-experience.css`, `ai-workspace.css`, `routing-workspace.css`) trước `clinical-intelligence.css`. Các selector có độ đặc hiệu cao như `.role-studio .admin-menu-item:hover` (`(0,3,0)`), `.admin-menu-item.is-active .admin-menu-copy small` (`(0,3,1)`) hoặc rule `!important` trên `select` đã ghi đè token màu mới.
2. **Lỗi co chiều rộng Flex Column (`shrink-to-fit`):** `.doctor-main.studio-doctor-messages` dùng `display: flex; flex-direction: column` kết hợp `.role-workspace-content { margin-inline: auto }` nhưng thiếu `width: 100%`, khiến trình duyệt co khung chat theo nội dung ngắn nhất (`702.8px`) thay vì lấp đầy `1180px` của `AppShell`.
3. **Thiếu ranh giới cuộn Flex (`min-height: 0` & `overflow-y: auto`) ở Sidebar:** `.studio-sidebar`, `.doctor-sidebar`, `.admin-sidebar` và `.premium-routing-side` chưa khóa `height: 100vh; overflow: hidden` kèm vùng `nav { flex: 1; min-height: 0; overflow-y: auto; align-content: start }`.
4. **Cấu trúc Grid Routing và Patient Overview chưa tối ưu cho viewport `870px`–`900px`:**
   - `ClinicalPatientOverview` chưa giới hạn chiều cao khung mô hình giải phẫu (`244px`) và chiều cao card KPI (`~86px`–`92px`), đồng thời header biểu đồ tách nhiều dòng.
   - `RoutingWorkspace` dùng bảng rộng `min-width: 530px` bên trong cột trái `1.55fr` thay vì danh sách thẻ gọn có vùng cuộn độc lập.
5. **Biểu đồ cột dọc cắt nhãn khi danh sách bác sĩ dài:** `ClinicalBars` luôn vẽ cột dọc với `slice(0, 6)` khiến khi hệ thống có 8 bác sĩ và tên dài, nhãn trục X dễ chật hoặc ẩn bớt bác sĩ.

---

## 3. Phương án khắc phục

1. **Chuẩn hóa Design System Clinical Intelligence 5.0 (`clinical-intelligence.css`):**
   - Áp dụng chính xác bảng token Light Mode (`#F1F5F9`, `#FFFFFF`, `#2563EB`, `#0F172A`, `#334155`, `#64748B`, `#E2E8F0`, `#0D9488`, `#7C3AED`) và Dark Mode (`#0B1120`, `#111827`, `#162032`, `#1E293B`, `#F1F5F9`, `#CBD5E1`, `#94A3B8`, `#334155`, `#60A5FA`, `#2DD4BF`), đồng thời cầu nối (`alias`) sang toàn bộ biến CSS cũ (`--Doctor-*`, `--Admin-*`, `--Routing-*`, `--Studio-*`) để triệt tiêu màu xanh teal V1 còn sót.
   - Thiết lập tỷ lệ **Compact Clinical Workspace**: Sidebar `220px` (`208px` ở laptop `1366px`, `64px` khi thu gọn), Topbar `58px`, padding vùng chính `14px 20px`, gap `12px`, card radius `14px`, tabular numerals (`font-variant-numeric: tabular-nums`) cho mọi số liệu y tế/KPI.
2. **Thiết kế lại Welcome Screen (`PatientWelcomeGate.jsx`):**
   - Xây dựng khung `ci-welcome-v5` với lưới y tế mờ, radial glow, vòng quỹ đạo, `HeartScene`, đường sóng SVG ECG có kiểm soát và tôn trọng `prefers-reduced-motion`.
   - Khắc phục triệt để tương phản: Light Mode dùng chữ `#0F172A` trên bề mặt `rgba(255, 255, 255, 0.94)`; Dark Mode dùng chữ `#F1F5F9` trên bề mặt `rgba(22, 32, 50, 0.92)`; nút `Bỏ qua →` rõ ràng, giữ nguyên logic phiên hiển thị.
3. **Tối ưu Dashboard Bệnh nhân 12 cột (`3 / 6 / 3`) (`ClinicalPatientOverview.jsx`):**
   - Thu gọn header lời chào trên một hàng; đưa mô hình giải phẫu 3D hiện có về khung `244px` cân đối, giữ nguyên marker chỉ số thực tế không chồng lấn.
   - Sắp xếp 4 Vital Signs (Đường huyết, Huyết áp, Nhịp tim, BMI) dạng lưới `2 × 2` gọn (`192px` tổng chiều cao 2 hàng), bổ sung `ClinicalSparkline` thuần SVG **chỉ khi có từ 2 điểm đo hợp lệ trở lên**.
   - Đặt biểu đồ sức khỏe ngay dưới Vital Signs với vùng plot `212px`, gộp tab chỉ số + bộ lọc thời gian + chuyển đổi 2D/3D gọn gàng để toàn bộ biểu đồ nằm trọn trong khung nhìn đầu tiên ở `1440×900` (`bottom = 777px`), `1920×870` (`bottom = 739px`) và `1366×768` (`bottom = 759px`).
   - Thu gọn cột phải (Lịch hẹn sắp tới với Empty State inline gọn, thẻ DOCTIS AI, Kế hoạch chăm sóc).
4. **Nâng cấp DOCTIS AI & Chat Bác sĩ – Bệnh nhân (`AIWorkspace.jsx`, `DoctorDashboard.jsx`):**
   - Mở rộng cả hai hệ thống chat ra toàn bộ chiều rộng workspace (`1180px` tại `1440×900`), khóa cuộn ngoài (`pageScrollHeight = 900px`), chỉ cuộn vùng tin nhắn (`min-height: 0; overflow-y: auto`).
   - DOCTIS AI hỗ trợ thu gọn/mở rộng sidebar lịch sử trên desktop, giới hạn luồng đọc tin nhắn ở `820px` để đọc thoải mái, thu gọn welcome state dạng pill badge + prompt gợi ý thật, composer tự giãn từ 1 dòng (`38px` → `136px`).
   - Chat Bác sĩ – Bệnh nhân đồng bộ cấu trúc `.conversation-composer`, bổ sung nút xóa nhanh ô tìm kiếm và chốt chặn race-condition `isChatActive(patientId)` cho cả nhánh thành công lẫn nhánh lỗi mạng khi đổi bệnh nhân.
5. **Tái cấu trúc Admin Dashboard, Doctor Overview & Trung tâm Điều phối (`ClinicalRoleOverviews.jsx`, `ClinicalCharts.jsx`, `ClinicalRoutingQueue.jsx`, `RoutingWorkspace.jsx`):**
   - Sửa dứt điểm CSS hover/active của Sidebar Admin & Bác sĩ, bổ sung vùng cuộn dọc cho nav và chế độ thu gọn `64px` đồng nhất cả 4 vai trò (kể cả `/routing`).
   - Nâng cấp `ClinicalBars` tự động chuyển sang biểu đồ cột ngang (`layout="vertical"`) khi có trên 5 mục hoặc tên bác sĩ dài, hiển thị đầy đủ cả 8 bác sĩ không cắt chữ.
   - Đảo tỷ lệ Master–Detail của Điều phối chuẩn xác sang **`34.4%` Hàng chờ (`401px`) / `65.6%` Chi tiết hồ sơ (`765px`)** tại `1440×900`; thay bảng `530px` bằng danh sách thẻ compact cuộn độc lập (`max-height: 500px`), bổ sung Empty State có tóm tắt số lượng hàng chờ khi chưa chọn hồ sơ.
6. **Đồng bộ Trang Nhập dữ liệu sức khỏe & toàn bộ trang chức năng (`Dashboard.jsx`, `clinical-intelligence.css`):**
   - Thu gọn phần mở đầu trang Nhập dữ liệu sức khỏe kèm pill tiến độ `{enteredCount}/5 chỉ số đã nhập` (vừa gọn trong một màn hình `1440×900`, vừa bảo toàn selector `.health-entry-progress strong` và toàn bộ cảnh báo nghiên cứu của `ModelPrediction`).
   - Chuẩn hóa style `<select>`, `<input>`, `<textarea>`, bảng lịch sử, hồ sơ, lịch hẹn, thông báo, modal và màn hình đăng nhập/đăng ký trên cả Light Mode và Dark Mode.

---

## 4. Danh sách file đã sửa

| STT | Đường dẫn file | Mục đích chỉnh sửa |
|---|---|---|
| 1 | `frontend/src/CSS/clinical-intelligence.css` | Hệ thống Design Token 5.0 (Light/Dark), cầu nối biến legacy, tỷ lệ AppShell `220px`/`64px` + Topbar `58px`, sửa lỗi Sidebar Admin, bố cục Patient 3/6/3, Chat full-width, Routing 34%/66%, Data Entry, Responsive 7 viewports & `prefers-reduced-motion`. |
| 2 | `frontend/src/components/clinical/ClinicalShell.jsx` | Gắn định danh `ci-v5` (`data-ci-version="5.0"`) và bổ sung component `ClinicalSparkline` thuần SVG cho dữ liệu chuỗi thời gian thật (`>= 2` điểm). |
| 3 | `frontend/src/components/studio/PatientWelcomeGate.jsx` | Thiết kế lại `PatientWelcomeScreen` (`ci-welcome-v5`) tương phản cao cho cả Light Mode và Dark Mode, hiệu ứng ECG/orbital tinh tế, giữ nguyên hành vi phiên và nút `Bỏ qua`. |
| 4 | `frontend/src/components/clinical/ClinicalPatientOverview.jsx` | Tối ưu Dashboard bệnh nhân 12 cột (`3/6/3`), khung giải phẫu `244px`, Vital Signs `2×2` kèm sparkline thật, biểu đồ chính nằm trọn trên fold đầu tiên, cột phải gọn. |
| 5 | `frontend/src/components/clinical/ClinicalCharts.jsx` | Đồng bộ bảng màu 5.0, tinh gọn `ClinicalDonut`, tự động xoay ngang `ClinicalBars` khi nhiều mục hoặc nhãn tên bác sĩ dài. |
| 6 | `frontend/src/components/clinical/ClinicalRoleOverviews.jsx` | Tinh gọn `ClinicianOverview` (Bác sĩ) và `OperationsDashboard` (Admin) theo chuẩn KPI `~95px`, hàng phân tích cân đối và bảng điều hành gọn. |
| 7 | `frontend/src/components/clinical/ClinicalRoutingQueue.jsx` | Chuyển bảng hàng chờ rộng `530px` sang danh sách thẻ hồ sơ compact không tràn ngang, cuộn độc lập trong khung cố định. |
| 8 | `frontend/src/pages/RoutingWorkspace.jsx` | Gộp header vận hành gọn, hỗ trợ thu gọn sidebar `64px`, bố cục Master–Detail `34% / 66%`, cải thiện Empty State chưa chọn hồ sơ và khung chi tiết hồ sơ. |
| 9 | `frontend/src/components/studio/AIWorkspace.jsx` | Bố cục Modern Conversational Workspace 3 vùng, nút đóng/mở sidebar lịch sử trên desktop, luồng đọc `820px`, welcome state tinh gọn và composer 1 dòng tự giãn. |
| 10 | `frontend/src/pages/Dashboard/DoctorDashboard.jsx` | Đồng bộ khung `.conversation-composer` full-width cho Chat Bác sĩ – Bệnh nhân, thêm nút xóa tìm kiếm và khóa `isChatActive(patientId)` chống rò rỉ/ghi đè hội thoại khi mạng trễ. |
| 11 | `frontend/src/pages/Dashboard/Dashboard.jsx` | Tinh gọn header trang Nhập dữ liệu sức khỏe (`ci-health-entry`) với pill tiến độ `0/5 chỉ số đã nhập`, giữ nguyên logic form và `ModelPrediction`. |
| 12 | `frontend/src/components/clinical/ClinicalShell.test.jsx` | Bổ sung unit test kiểm chứng `ClinicalSparkline` (không vẽ khi `< 2` điểm, vẽ đúng khi `>= 2` điểm) và `ClinicalBars` chế độ ngang với danh sách tên bác sĩ dài. |
| 13 | `docs/DOCTIS_UI_5_REFINEMENT_REPORT.md` | Tài liệu báo cáo bàn giao và bảng nghiệm thu chi tiết đợt hiệu chỉnh Clinical Intelligence 5.0. |

---

## 5. Thành phần mới hoặc tái sử dụng

- **Thành phần bổ sung mới (nhẹ, không thêm thư viện ngoài):**
  - `ClinicalSparkline` (`frontend/src/components/clinical/ClinicalShell.jsx`): SVG sparkline nhẹ cho thẻ chỉ số sinh hiệu, chỉ kích hoạt khi mảng dữ liệu thực có từ 2 giá trị hữu hạn trở lên.
- **Thành phần chuẩn hóa và tái sử dụng:**
  - `ClinicalShell`, `ClinicalPageHeader`, `StatCard`, `ChartCard`, `StatusBadge`, `SegmentedControl`, `ClinicalEmpty` (`ClinicalShell.jsx`).
  - `ClinicalPatientOverview` (`ClinicalPatientOverview.jsx`).
  - `ClinicalAreaTrend`, `ClinicalBars` (nâng cấp auto-horizontal), `ClinicalDonut` (`ClinicalCharts.jsx`).
  - `ClinicianOverview`, `OperationsDashboard` (`ClinicalRoleOverviews.jsx`).
  - `ClinicalRoutingQueue` (`ClinicalRoutingQueue.jsx`) & `RoutingWorkspace` (`RoutingWorkspace.jsx`).
  - `PatientWelcomeScreen` (`PatientWelcomeGate.jsx`).
  - `AIWorkspace` (`AIWorkspace.jsx`) & khối chat Bác sĩ – Bệnh nhân trong `Dashboard.jsx` / `DoctorDashboard.jsx`.

---

## 6. Design Token & Hệ Tỷ Lệ 5.0

### Bảng màu ngữ nghĩa (Light Mode & Dark Mode)

| Token / Vai trò | Light Mode | Dark Mode | Ghi chú áp dụng |
|---|---|---|---|
| `--ci-bg` (Background) | `#F1F5F9` | `#0B1120` | Nền workspace tổng thể |
| `--ci-sidebar-bg` (Sidebar) | `#FFFFFF` | `#111827` | Thanh điều hướng trái 4 vai trò |
| `--ci-surface` (Card surface) | `#FFFFFF` | `#162032` | Bề mặt thẻ y khoa, bảng, panel |
| `--ci-surface-elevated` | `#F8FAFC` | `#1E293B` | Khối nổi, filter bar, hover nhẹ |
| `--ci-heading` (Heading) | `#0F172A` | `#F1F5F9` | Tiêu đề trang, thẻ và chỉ số KPI |
| `--ci-body` (Body text) | `#334155` | `#CBD5E1` | Nội dung văn bản chính (tương phản > 7:1) |
| `--ci-muted` (Secondary text) | `#64748B` | `#94A3B8` | Nhãn phụ, thời gian cập nhật, chú thích |
| `--ci-border` (Border) | `#E2E8F0` | `#334155` | Viền phân tách thẻ và input |
| `--ci-primary` / Hover | `#2563EB` / `#1D4ED8` | `#60A5FA` / `#3B82F6` | Hành động chính, trạng thái đang chọn |
| `--ci-medical` (Medical accent) | `#0D9488` | `#2DD4BF` | Nhấn y khoa, sóng ECG, chỉ số ổn định |
| `--ci-ai` (AI accent) | `#7C3AED` | `#A78BFA` | Thành phần định danh và thẻ DOCTIS AI |
| Semantic Status | Xanh lá / Cam / Đỏ / Xanh dương | Đồng bộ độ sáng Dark Mode | Bảo toàn nguyên vẹn ý nghĩa cảnh báo lâm sàng |

### Hệ kích thước thực tế đạt được trên Desktop (`1440×900`, zoom `100%`)

| Thành phần | Mục tiêu Master Prompt | Đo thực tế trên Chrome (`100%`) |
|---|---|---|
| Sidebar mở rộng | `208–232px` | `220px` (`208px` ở laptop `1366×768`) |
| Sidebar thu gọn | `60–72px` | `64px` |
| Topbar | `56–64px` | `58px` |
| Padding nội dung chính | `16–20px` | `14px 20px` |
| Khoảng cách giữa card | `12–16px` | `12px` |
| Padding bên trong card | `14–18px` | `14px–16px` |
| Card KPI | `82–110px` | `90px–98px` |
| Chiều cao nút & input desktop | `36–44px` | `36px–38px` (select lọc biểu đồ `30px`) |
| Tiêu đề trang / card / nội dung | `22–26px` / `15–18px` / `14–16px` | `22px` (`line-height: 24px–28px`) / `15.5px` / `14px` |
| Border radius card | `12–16px` | `14px` |

---

## 7. Kết quả so sánh Before / After (Đo DOM trực tiếp trên Chrome `100%`)

Số liệu đối chiếu trực tiếp giữa `.local-doctis-v2/ui5-20261210/before/` và `.local-doctis-v2/ui5-20261210/after/` tại `1440 × 900`:

| Hạng mục đo | Before (`61281d5`) | After (`Clinical Intelligence 5.0`) | Ý nghĩa cải thiện |
|---|---|---|---|
| Chiều rộng Sidebar / Topbar | `224px` / `68px` | `220px` (`64px` thu gọn) / `58px` | Mở rộng vùng làm việc, đúng chuẩn SaaS gọn |
| Welcome Card (Light Mode) | Chữ `rgb(182, 244, 223)` mờ trên nền sáng `#f4f7fc` | Chữ `#0F172A` (`rgb(15, 23, 42)`) trên thẻ `rgba(255,255,255,0.94)` | Khắc phục hoàn toàn lỗi mù chữ ở Light Mode |
| Card Giải phẫu cơ thể (Patient) | Cao `555px` | Cao `402.4px` (vùng mô hình `244px`) | Không kéo giãn chiều cao toàn dashboard |
| Đáy Biểu đồ chính (Patient `1440×900`) | `bottom = 911px` (tràn khỏi màn hình `900px`) | `bottom = 776.7px` (dư `123px` trên fold) | Nhìn trọn Vital Signs + Biểu đồ ngay khung đầu |
| Đáy Biểu đồ chính (`1920×870` & `1366×768`) | Bị khuất nửa dưới biểu đồ | `739px / 870px` và `759px / 768px` | Hiển thị trọn biểu đồ ngay cả trên màn laptop `768px` |
| Chat Bác sĩ – Bệnh nhân (`1440×900`) | Khung chat `702.8px`, vùng tin nhắn `410.8px` | Khung chat `1180px`, vùng tin nhắn `906px`, composer `63.6px` | Tận dụng 100% chiều rộng AppShell, bỏ khoảng trắng thừa |
| Trung tâm Điều phối (`1440×900`) | Queue rộng hơn Detail (`1.55fr : 1fr`), bảng `530px` | Queue `401px` (`34.4%`) : Detail `765px` (`65.6%`) | Đúng chuẩn Master–Detail `30–35% / 65–70%`, cuộn độc lập |
| Biểu đồ Bác sĩ tại Admin Dashboard | Cột dọc giới hạn 6 mục, dễ chật nhãn | Cột ngang tự động hiển thị đủ 8 bác sĩ | Đọc rõ họ tên đầy đủ và số bệnh nhân phụ trách |

---

## 8. Kết quả kiểm thử

1. **Xác minh an toàn cơ sở dữ liệu V2 (`backend/scripts/verify-v2-db.js`):**
   - Đạt (`ok: true`, `dbName: "doctis_v2_dev"`, `host: "127.0.0.1:27029"`, `replicaSet: "doctis-v2-dev"`, `isolated: true`, `syntheticOnly: true`).
2. **Unit & Component Tests (`Jest` / React Testing Library):**
   - Chạy toàn bộ bộ test frontend: **`45 / 45` test suites đạt, `229 / 229` tests đạt** (bao gồm 2 bài test mới trong `ClinicalShell.test.jsx` cho `ClinicalSparkline` và `ClinicalBars` ngang).
3. **Production Build (`npm.cmd --prefix frontend run build`):**
   - Biên dịch thành công (`exit code 0`), không có lỗi hay cảnh báo ESLint.
4. **Visual QA & Regression trên trình duyệt Chrome thật (`zoom 100%`):**
   - **Bộ 19 ảnh nghiệm thu bắt buộc** (`.local-doctis-v2/ui5-20261210/after/acceptance/acceptance-report.json`): `19` màn hình, `errors: []`, `apiFailures: []`, `overflowX: false` trên 100% màn hình.
   - **Ma trận đa thiết bị & giao diện** (`.local-doctis-v2/ui5-20261210/after/qa/report-all.json`): **`175` lượt kiểm tra** trên 7 kích thước viewport (`1920×1080`, `1920×870`, `1440×900`, `1366×768`, `1024×768`, `768×1024`, `390×844`) × 2 chế độ (`Light Mode`, `Dark Mode`) × tất cả vai trò: **`0` lỗi tràn ngang (`overflow`), `0` lỗi console/runtime, `0` lỗi API**.
5. **Đối soát dữ liệu điều phối chế độ chỉ đọc (`backend/scripts/reconcile-v2-routing.js`):**
   - Đạt (`mode: "check"`, `scanned: 35`, `issueCount: 0`, `writes: 0`).
6. **Kiểm chứng tính toàn vẹn Model AI & Nhánh bảo vệ:**
   - `AI/health_model.pkl` SHA-256 = `105799D15706C395FA1B43347BC073CA7A2195EDD7A89B16C066E19AB1615444` (không đổi).
   - Nhánh `main` (`c687820`) và `backup-doctis-v1` (`240f0e1`) giữ nguyên tuyệt đối.

---

## 9. Các commit đã tạo

- **Commit nền trước đợt 5.0:** `61281d5` (`docs: checkpoint recovered clinical QA screenshots and local runbook`).
- **Commit bàn giao đợt Clinical Intelligence 5.0 trên nhánh `doctis-v2`:** Được tạo ngay cùng báo cáo này với thông điệp chuẩn Conventional Commits `feat(ui): refine Clinical Intelligence 5.0 compact design system and workspaces` (chỉ bao gồm 12 tệp mã nguồn/test frontend và tài liệu báo cáo này; tuyệt đối không stage tệp cá nhân chưa theo dõi, không push, không merge, không deploy). Xem hash chính xác bằng lệnh `git log -2 --oneline`.

---

## 10. Những điểm còn hạn chế

1. **10 ảnh tham khảo đính kèm ngoài:** Như đã báo cáo trung thực ở phần mở đầu, tin nhắn yêu cầu không đính kèm tệp ảnh ngoài nên việc đối chiếu dựa trên đặc tả chi tiết của từng ảnh trong Master Prompt và ảnh chụp Chrome thực tế Before/After của hệ thống.
2. **Dịch vụ ngoại vi ở môi trường dev cô lập:** Trong `doctis_v2_dev`, gửi email SMTP và geocoder bên ngoài được tắt chủ đích để đảm bảo cô lập mạng local; mô hình AI chat local chỉ xử lý hội thoại văn bản y tế tham khảo (giao diện DOCTIS AI đã ghi rõ giới hạn này, không tuyên bố đọc tệp vượt khả năng thực tế).
3. **Cảnh báo phụ thuộc build cũ không chặn:** `caniuse-lite` phát thông báo dữ liệu trình duyệt cũ khi chạy `react-scripts build`, nhưng không ảnh hưởng kết quả build (`exit 0`) và không tự ý nâng cấp gói ngoài phạm vi để tránh rủi ro lệch lockfile.
4. **Thiết bị vật lý:** Kiểm thử mobile (`390×844`) và tablet (`768×1024`, `1024×768`) được xác minh trên viewport thực của trình duyệt Chrome desktop; chưa chạy trên thiết bị iOS/Android vật lý.

---

## 11. Các vấn đề nghiệp vụ không thuộc phạm vi sửa

Tuân thủ nghiêm ngặt Mục 2 của Master Prompt, toàn bộ phần dưới đây được giữ nguyên 100%, không can thiệp:

- Toàn bộ controller, service, middleware JWT/RBAC, Socket/HTTP chat API và hợp đồng response tại `backend/`.
- Thuật toán tự động điều phối bệnh nhân, cân bằng tải bác sĩ/bệnh viện và tiến trình `routing-worker.js`.
- Dịch vụ dự đoán Flask AI (`AI/`), tệp `AI/health_model.pkl`, ngưỡng phân loại nguy cơ và nội dung cảnh báo lâm sàng.
- Mã nguồn ứng dụng di động và cơ sở dữ liệu MongoDB.

---

## 12. Hướng dẫn chạy lại local (Môi trường an toàn `doctis_v2_dev`)

Thực hiện tuần tự trên Windows PowerShell tại thư mục gốc `D:\HeThongChamSocSucKhoeThogMinh` (tham chiếu chi tiết tại `docs/DOCTIS_V2_RUNBOOK.md`):

```powershell
# Bước 1: Khởi động MongoDB V2 cô lập trên cổng 27029 (replicaSet doctis-v2-dev)
powershell -File .\backend\scripts\start-v2-mongo.ps1

# Bước 2: Bắt buộc xác minh DB V2 cô lập trước khi bật API/Worker
node .\backend\scripts\verify-v2-db.js

# Bước 3: Khởi động Backend API V2 trên cổng 5002 (cửa sổ terminal 1)
$env:PORT='5002'
$env:MONGO_URI='mongodb://127.0.0.1:27029/doctis_v2_dev?replicaSet=doctis-v2-dev'
$env:DOCTIS_ENV_PROFILE='v2-isolated'
$env:ALLOW_V2_BOOTSTRAP='true'
node .\backend\scripts\dev-v2-server.js

# Bước 4 (Tùy chọn khi kiểm thử tự động điều phối nền - cửa sổ terminal 2):
node .\backend\scripts\routing-worker.js

# Bước 5 (Tùy chọn khi kiểm thử dự đoán AI Flask cổng 8000 - cửa sổ terminal 3):
python .\AI\app.py

# Bước 6: Khởi động Frontend React trên cổng 3002 (cửa sổ terminal 4)
$env:PORT='3002'
$env:REACT_APP_API_URL='http://127.0.0.1:5002/api'
npm.cmd --prefix .\frontend start
```

- Mở trình duyệt ở mức **zoom `100%`** tại địa chỉ: `http://localhost:3002`
- Kiểm tra nhanh sức khỏe API: `http://127.0.0.1:5002/api/health`

---

## 13. Đường dẫn đến bộ ảnh minh chứng trực quan (Zoom `100%`)

Toàn bộ ảnh chụp bằng trình duyệt Chrome thật ở mức zoom `100%` được lưu tại `.local-doctis-v2/ui5-20261210/` (đã nằm trong `.gitignore` để không làm bẩn Git repository):

- **Thư mục Baseline Before:** `.local-doctis-v2/ui5-20261210/before/extra/` và `.local-doctis-v2/ui5-20261210/before/qa/`
- **Thư mục Nghiệm thu After (19 ảnh cho đủ 18 hạng mục bắt buộc Mục 21):** `.local-doctis-v2/ui5-20261210/after/acceptance/`
  1. `01-welcome-light-1440x900.png` — Welcome Screen (`1440×900`, Patient, Light Mode, trạng thái trước khi vào dashboard).
  2. `02-welcome-dark-1440x900.png` — Welcome Screen (`1440×900`, Patient, Dark Mode, trạng thái trước khi vào dashboard).
  3. `03-patient-dashboard-light-1440x900.png` — Dashboard bệnh nhân (`1440×900`, Patient, Light Mode, dữ liệu chỉ số V2 thật).
  4. `03b-patient-dashboard-light-1920x870.png` — Dashboard bệnh nhân (`1920×870`, Patient, Light Mode, mô phỏng màn hình desktop có thanh trình duyệt & taskbar).
  5. `04-patient-dashboard-dark-1440x900.png` — Dashboard bệnh nhân (`1440×900`, Patient, Dark Mode, dữ liệu chỉ số V2 thật).
  6. `05-patient-dashboard-light-1366x768.png` — Dashboard bệnh nhân (`1366×768`, Patient, Light Mode, màn hình laptop phổ thông).
  7. `06-health-entry-light-1440x900.png` — Nhập dữ liệu sức khỏe (`1440×900`, Patient, Light Mode, form Clinical Data Entry & thẻ kết quả dự đoán).
  8. `07-doctis-ai-empty-light-1440x900.png` — DOCTIS AI khi chưa có hội thoại (`1440×900`, Patient, Light Mode, welcome state tinh gọn & gợi ý câu hỏi).
  9. `08-doctis-ai-active-light-1440x900.png` — DOCTIS AI đang hội thoại (`1440×900`, Patient có lịch sử V2, Light Mode, luồng hội thoại & danh sách lịch sử).
  10. `09-admin-dashboard-light-1440x900.png` — Dashboard Admin (`1440×900`, Admin, Light Mode, 4 KPI + biểu đồ ngang 8 bác sĩ + biểu đồ tròn + vận hành).
  11. `10-admin-dashboard-dark-1440x900.png` — Dashboard Admin (`1440×900`, Admin, Dark Mode, kiểm chứng đồng bộ theme & sidebar).
  12. `11-routing-unselected-light-1440x900.png` — Điều phối khi chưa chọn hồ sơ (`1440×900`, Hospital Manager, Light Mode, Empty State gọn có thống kê hàng chờ).
  13. `12-routing-selected-light-1440x900.png` — Điều phối khi đã chọn hồ sơ (`1440×900`, Hospital Manager, Light Mode, chi tiết bệnh nhân, timeline, bác sĩ & lịch sử quyết định).
  14. `13-routing-long-queue-light-1440x900.png` — Điều phối với danh sách dài (`1440×900`, Admin, Light Mode, 14+ hồ sơ cuộn gọn trong khung Queue `max-height: 500px`).
  15. `14-doctor-patient-chat-light-1440x900.png` — Chat Bác sĩ – Bệnh nhân (`1440×900`, Doctor, Light Mode, full-width `1180px`, không khoảng trắng thừa).
  16. `15-doctor-dashboard-light-1440x900.png` — Dashboard Bác sĩ (`1440×900`, Doctor, Light Mode, KPI lâm sàng, phân bố nguy cơ, danh sách bệnh nhân & lịch hẹn).
  17. `16-hospital-manager-light-1440x900.png` — Dashboard Quản lý bệnh viện (`1440×900`, Hospital Manager, Light Mode, công suất tiếp nhận, hàng chờ & điều phối).
  18. `17-mobile-patient-light-390x844.png` — Giao diện Mobile đại diện (`390×844`, Patient, Light Mode, bố cục 1 cột, drawer đóng gọn, không tràn ngang).
  19. `18-sidebar-collapsed-light-1440x900.png` — Giao diện khi thu gọn Sidebar (`1440×900`, Patient, Light Mode, Sidebar thu gọn `64px`).
- **Thư mục Ma trận Responsive & Theme bổ sung (175 ảnh + JSON):** `.local-doctis-v2/ui5-20261210/after/qa/` và `.local-doctis-v2/ui5-20261210/after/extra/`

---

## 14. Bảng nghiệm thu từng yêu cầu

| Hạng mục | Lỗi trước khi sửa | Thay đổi đã thực hiện | Kết quả kiểm tra | Minh chứng | Trạng thái |
|---|---|---|---|---|---|
| **1. Tỷ lệ khung hình toàn hệ thống & AppShell (Mục 5)** | Topbar `68px`, padding/gap rộng `18–24px`, tiêu đề lớn, sidebar cắt mục cuối khi danh sách dài. | Thu gọn Sidebar `220px` (`208px` ở `1366px`, `64px` thu gọn), Topbar `58px`, gap `12px`, card padding `14–16px`, khóa flex scroll cho `nav` của cả 4 role. | Đo DOM tại `100%` zoom khớp toàn bộ dải kích thước mục tiêu; không dùng CSS `zoom` hay `scale`; `0` lỗi tràn ngang trên 7 viewport. | `03-patient-dashboard-light-1440x900.png`, `18-sidebar-collapsed-light-1440x900.png`, `acceptance-report.json` | **Đạt** |
| **2. Design System thống nhất & Light/Dark Mode (Mục 6 & 16)** | Tồn tại song song biến màu teal V1 và màu mới; thẻ `<select>` ở Dark Mode bị nền trắng; thiếu tabular numerals đồng bộ. | Áp dụng đầy đủ bảng mã màu Mục 6 cho Light & Dark Mode, cầu nối toàn bộ biến legacy, sửa `<select>` Dark Mode, bật `tabular-nums` và `Be Vietnam Pro` / `Inter`. | Tương phản văn bản > `4.5:1` ở cả hai chế độ; chuyển đổi Light/Dark không mất dữ liệu đang mở; không còn thẻ sáng sót trong Dark Mode. | `03-patient-dashboard-light-1440x900.png`, `04-patient-dashboard-dark-1440x900.png`, `09` & `10-admin-dashboard-*.png` | **Đạt** |
| **3. Màn hình Xin chào — Welcome Screen (Mục 7)** | Nền sáng `#f4f7fc` kết hợp chữ xanh mint/trắng mờ khiến tên người dùng và thương hiệu không thể đọc rõ ở Light Mode. | Thiết kế `ci-welcome-v5` tương phản cao (`#0F172A` trên nền sáng / `#F1F5F9` trên nền tối), lưới y tế, vòng quỹ đạo, sóng ECG nhẹ tôn trọng `prefers-reduced-motion`, nút `Bỏ qua →` rõ ràng. | Thương hiệu DOCTIS, lời chào cá nhân hóa và nút `Bỏ qua` sắc nét ở cả Light & Dark Mode; giữ nguyên cơ chế phiên hiển thị. | `01-welcome-light-1440x900.png`, `02-welcome-dark-1440x900.png` | **Đạt** |
| **4. Dashboard Bệnh nhân 12 cột (Mục 8 & 20.A)** | Khối giải phẫu cao `555px`, đáy biểu đồ chính ở `y = 911px` bị khuất khỏi màn hình `1440×900` và `1920×870`; card Empty State cao dư thừa. | Bố cục Grid `3 / 6 / 3`, mô hình giải phẫu `244px`, Vital Signs `2×2` (`192px`) kèm `ClinicalSparkline` dữ liệu thật, biểu đồ chính `212px` ngay dưới Vital Signs, cột phải gọn. | Tại `1440×900` (`bottom = 777px`), `1920×870` (`bottom = 739px`) và `1366×768` (`bottom = 759px`), nhìn trọn Vital Signs, giải phẫu, biểu đồ chính, lịch hẹn và lối vào AI ngay khung đầu. | `03-patient-dashboard-light-1440x900.png`, `03b-patient-dashboard-light-1920x870.png`, `05-patient-dashboard-light-1366x768.png` | **Đạt** |
| **5. Trang Nhập dữ liệu sức khỏe & các trang chức năng (Mục 9)** | Trang nhập dữ liệu còn header cao, style cũ; một số trang phụ chưa đồng bộ khoảng cách và input. | Thiết kế lại header Clinical Data Entry gọn với pill tiến độ `{enteredCount}/5`, lưới form 3 cột rõ đơn vị, giữ nguyên 100% cảnh báo & kết quả `ModelPrediction`; đồng bộ toàn bộ trang phụ. | Toàn bộ trang nhập dữ liệu vừa gọn trong `1440×900` (`pageScrollHeight = 900px`), Jest `Dashboard.public.test.jsx` và kiểm tra trình duyệt đạt 100%. | `06-health-entry-light-1440x900.png`, `.local-doctis-v2/ui5-20261210/after/qa/` | **Đạt** |
| **6. Không gian hội thoại DOCTIS AI (Mục 10 & 20.D)** | Khối chào quá lớn (`110×112px` art), textarea cao, sidebar lịch sử chưa thu gọn được trên desktop, dễ phát sinh cuộn lồng nhau. | Tái cấu trúc 3 vùng (`Header / Message Stream 820px / Composer`), thêm nút thu gọn lịch sử desktop, welcome state dạng pill gọn, composer 1 dòng tự giãn, khóa cuộn ngoài. | Workspace rộng `1180px`, không có cuộn ngang hay cuộn lồng nhau dư thừa, giữ rõ khuyến cáo AI chỉ hỗ trợ tham khảo y tế. | `07-doctis-ai-empty-light-1440x900.png`, `08-doctis-ai-active-light-1440x900.png` | **Đạt** |
| **7. Dashboard Admin & Sidebar Admin (Mục 11 & 20.B)** | Hover sidebar đổi nền xanh đậm `#164644` và nhảy vị trí; mục active bị chữ phụ trắng trên nền sáng; biểu đồ cột dọc chỉ hiện 6 bác sĩ. | Sửa dứt điểm CSS hover/active sidebar không nhảy layout; chuẩn hóa 4 thẻ KPI thật (`95px`); tự động chuyển biểu đồ phân bố bệnh nhân sang cột ngang hiển thị đủ 8 bác sĩ. | 4 KPI cân đối, 2 biểu đồ chính và khu vận hành hiển thị rõ ràng, tên 8 bác sĩ không cắt chữ, sidebar Light/Dark đồng nhất. | `09-admin-dashboard-light-1440x900.png`, `10-admin-dashboard-dark-1440x900.png` | **Đạt** |
| **8. Trung tâm Điều phối bệnh nhân Master–Detail (Mục 12 & 20.C)** | Top chrome quá cao, Queue rộng hơn Detail (`1.55fr : 1fr`) kèm bảng `530px`, danh sách dài kéo giãn trang, Empty State trống trải. | Thu gọn header + KPI + filter bar; chia Master–Detail `34.4%` (`401px`) / `65.6%` (`765px`); danh sách thẻ compact cuộn trong `max-height: 500px`; Empty State có tóm tắt hàng chờ. | Chọn/đổi bệnh nhân, lọc trạng thái và chuyển tab mượt, không nhảy layout; danh sách dài của Admin giữ chiều cao trang ổn định (`1237px`); bảo toàn 100% quy trình nghiệp vụ. | `11-routing-unselected-light-1440x900.png`, `12-routing-selected-light-1440x900.png`, `13-routing-long-queue-light-1440x900.png` | **Đạt** |
| **9. Chat Bác sĩ – Bệnh nhân (Mục 13 & 20.D)** | Bị co hẹp `702.8px` ở giữa màn hình, vùng chat chỉ `410.8px`, thiếu chốt chặn lỗi mạng đến muộn khi chuyển nhanh bệnh nhân. | Mở rộng full-width `1180px` (`272px` danh sách + `906px` hội thoại), đồng bộ `.conversation-composer` `63.6px`, thêm `isChatActive(patientId)` chặn response trễ khi đổi hội thoại. | Tận dụng trọn vẹn không gian AppShell, `pageScrollHeight = 900px`, tin nhắn cuối không bị che, chuyển hội thoại an toàn cho cả hai phía Bác sĩ & Bệnh nhân. | `14-doctor-patient-chat-light-1440x900.png`, `.local-doctis-v2/ui5-20261210/after/extra/` | **Đạt** |
| **10. Dashboard Bác sĩ & Quản lý bệnh viện (Mục 14)** | Card KPI và khoảng cách còn thưa, cần cuộn nhiều để xem danh sách bệnh nhân và hàng chờ tiếp nhận. | Áp dụng chuẩn Compact Clinical Workspace (`95–98px` KPI, bảng & hàng chờ gọn, giữ nguyên dữ liệu và phân quyền thực tế của từng role). | Cả hai vai trò hiển thị rõ KPI, biểu đồ/công suất và danh sách hồ sơ cần xử lý ngay trên desktop `1440×900`. | `15-doctor-dashboard-light-1440x900.png`, `16-hospital-manager-light-1440x900.png` | **Đạt** |
| **11. Responsive 7 Viewports, Hiệu năng & Hồi quy toàn hệ thống (Mục 15, 17, 18, 20.E)** | Cần đảm bảo giao diện mới không gây lỗi tràn ngang ở mobile/tablet, không phá vỡ test hay ảnh hưởng API/AI/DB. | Kiểm soát `minmax(0, 1fr)`, `min-width: 0`, drawer mobile, chỉ dùng hiệu ứng `opacity`/`transform` nhẹ kèm `prefers-reduced-motion`, không cài thêm thư viện nặng. | `229/229` Jest tests đạt, Build `exit 0`, `175` kiểm tra trình duyệt đạt `0` overflow / `0` console error / `0` API error, đối soát DB `0` sai lệch, SHA-256 model AI giữ nguyên. | `17-mobile-patient-light-390x844.png`, `report-all.json`, `acceptance-report.json` | **Đạt** |
