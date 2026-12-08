# Ảnh kiểm chứng Clinical Intelligence

**Sau phục hồi 08/12/2026:** xem [báo cáo và 17 ảnh mới](RECOVERY_2026-12-08.md), [QA mới](recovery-2026-12-08/QA.json). Phần dưới và `QA.json` cùng thư mục ghi kết quả lịch sử ngày 07; ảnh cũ được giữ nguyên. Health Backend đúng là `/api/health`, đã kiểm chứng JSON trong đợt mới.

Chụp trực tiếp Chrome local bằng tài khoản giả lập `doctis_v2_dev`. Ảnh đại diện nhân viên y tế được tạo riêng, không phải ảnh hồ sơ của bác sĩ thật. Không chứa mật khẩu/JWT. Ảnh đại diện được lưu trong Git; toàn bộ ma trận 157 ảnh và log nằm ở `.local-doctis-v2/clinical-intelligence/qa/`.

## Trước và sau — bệnh nhân 1440×900

Trước (`8b04296`): biểu đồ chưa xuất hiện trong vùng nhìn đầu.

![Bệnh nhân trước nâng cấp](screens/before-patient.png)

Sau: sidebar 224px, header 68px, KPI và biểu đồ nhìn thấy trong cùng khung, anatomy giáo dục và rail chăm sóc riêng.

![Bệnh nhân sau nâng cấp](screens/patient-light-1440x900.png)

## Các vai trò và giao diện

| Màn hình | Sáng | Tối / mobile |
| --- | --- | --- |
| Đăng nhập | [Desktop](screens/login-light-1440x900.png) | [Desktop tối](screens/login-dark-1440x900.png) |
| Bệnh nhân | [Desktop](screens/patient-light-1440x900.png) | [Desktop tối](screens/patient-dark-1440x900.png), [390×844](screens/patient-dark-390x844.png) |
| Bác sĩ | [Desktop](screens/doctor-light-1440x900.png) | [Desktop tối](screens/doctor-dark-1440x900.png) |
| Admin | [Desktop](screens/admin-light-1440x900.png) | [Desktop tối](screens/admin-dark-1440x900.png) |
| Quản trị bệnh viện / điều phối | Trong ma trận QA local | [Desktop tối](screens/hospital-dark-1440x900.png) |
| Hồ sơ bệnh nhân | [Desktop](screens/profile-light-1440x900.png) | [390×844](screens/profile-dark-390x844.png) |
| Trợ lý AI | Trong ma trận QA local | [Desktop tối](screens/ai-dark-1440x900.png) |
| Giám sát Admin / công suất theo ca | Đã kiểm tra cả hai theme trong smoke local | [Trang giám sát](screens/capacity-dark-1440x900.png), [biểu đồ chi tiết](screens/capacity-chart-detail.png), [mobile](screens/capacity-dark-390x844.png) |
| Nhập chỉ số | Trong ma trận QA local | [Mobile tối với bản nháp không lưu](screens/health-dark-mobile.png) |

Các màn hình chính được chụp tại 1440×900, 1920×1080, 1366×768, 1024×768, 768×1024 và 390×844 ở cả hai theme. Các tab nghiệp vụ còn lại có ảnh desktop/mobile bổ sung. Đã xem trực quan các ảnh đại diện; các kiểm tra kích thước, overflow, font, JavaScript và phản hồi API còn được thu tự động. Không tuyên bố đã đối chiếu 8 ảnh tham khảo không có trong thư mục đính kèm.

Chi tiết phạm vi, kết quả và giới hạn: [báo cáo](../DOCTIS_CLINICAL_INTELLIGENCE.md).
