# DOCTIS 2.0 — API điều phối hiện có

Cập nhật 06/12/2026, đối chiếu `backend/routes/routingRoutes.js`, routingInput, command và management service. Base local: `http://127.0.0.1:5002/api/v2/routing`. Tất cả endpoint trừ `GET /config` yêu cầu JWT bằng `Authorization: Bearer ...`. Vai trò và membership được đọc lại từ MongoDB; không tin role phía client.

## Quy tắc ghi

- POST request/action và PUT policy/profile/control nhận `requestId` gồm 8–100 ký tự chữ/số/gạch dưới/gạch nối; tạo UUID cho quyết định mới. `revision` phải là số nguyên không âm, lấy từ bản đọc gần nhất. Membership cần requestId nhưng không có trường revision riêng.
- Cùng actor + requestId + payload nhận kết quả đã ghi. Đổi payload nhưng dùng lại key bị `IDEMPOTENCY_CONFLICT`. Giữ key khi retry do mất phản hồi mạng; quyết định mới phải dùng key mới.
- Ghi nghiệp vụ, audit, receipt và thông báo nằm trong transaction. Mọi luồng phân công dùng chung điều kiện công suất/reservation; API manual không cho vượt giới hạn hoặc bỏ xác nhận bác sĩ.
- Kết quả action/request thường là `{id, revision, routingStatus}`. Đọc lại trạng thái sau thành công. Không dùng UI hoặc trường request để tự gán `acceptedAt`, quyền, mức ưu tiên hoặc công suất.

## Endpoint đọc

| Method/path | Quyền và kết quả |
| --- | --- |
| `GET /config` | Public: enabled và danh sách cơ sở pilot active/verified; danh sách rỗng khi tắt |
| `GET /me` | Quyền hiện tại, managedHospitalIds, cờ enabled/paused; bệnh nhân nhận intake của mình, bác sĩ nhận profile của mình |
| `GET /queue?status=&hospitalId=&before=&limit=` | Admin toàn bộ; manager đúng cơ sở; bác sĩ phân công/giữ chỗ của mình. Limit mặc định 30, tối đa 100; sort `_id` giảm dần, trả rows/nextCursor. `hospitalId` là bộ lọc staff, không phải cách bác sĩ tự mở rộng quyền |
| `GET /hospitals` | Admin danh mục, manager danh sách cơ sở được giao; tối đa 200 |
| `GET /hospitals/:id/doctors?after=` | Staff của cơ sở; 50 bác sĩ/trang, profile và nextCursor |
| `GET /intakes/:id/decisions` | Staff đúng cơ sở; tối đa 50 quyết định mới nhất |
| `GET /intakes/:id/dry-run` | Admin; xếp hạng và lý do loại; không ghi |
| `GET /metrics` | Admin; control/statuses/jobs/capacities/assignmentLatency/operations; số liệu không chứa tên hoặc hồ sơ lâm sàng |

Bác sĩ giữ chỗ chưa phân công chỉ nhận `_id`, revision, routingStatus, createdAt từ queue. Quyền hồ sơ sức khỏe/chat/đơn thuốc vẫn cần assignment hiện hành và tiếp nhận hợp lệ.

Metrics: `operations.reconciliation` là báo cáo worker mới nhất; `reconciliationStale` true khi chưa có hoặc cũ hơn 3 phút. `requests` gom theo phút trong 60 phút gần nhất, p95UpperBoundMs là cận histogram (`null` khi vượt nhóm lớn nhất). `assignmentLatency` từ tạo intake đến phân công đầu tiên, có thể gồm chờ xác nhận; tối đa 10.000 hồ sơ, có cờ truncated. Counter bác sĩ trong phản hồi giới hạn 500 dòng, không phải export toàn bộ. Telemetry best-effort không dùng làm nguồn sự thật nghiệp vụ.

## Yêu cầu chăm sóc của bệnh nhân

`POST /request`: role user, intake của chính mình đã có địa chỉ hợp lệ, chưa tiếp nhận hoặc đang phân công. Cần `AUTO_ROUTING_ENABLED=true`. Body ví dụ để đồng ý rõ ràng trên dữ liệu giả lập:

```json
{
  "requestId": "d3a7f8fa-bb11-4d4d-a17d-dbbcdf165c21",
  "revision": 0,
  "consent": {
    "sharing": true,
    "careNeedConfirmed": true,
    "geocoding": false,
    "allowAlternate": false,
    "allowUnknownDistance": true,
    "preferredHospitalId": "cb13072126a8e4cbcc7d5242",
    "maxDistanceKm": 30,
    "population": "adult"
  }
}
```

ID và revision phải thay bằng giá trị local đã đọc, không mặc định dùng lại ví dụ. Các boolean mặc định false; khoảng cách 1–500 km, population adult/child. `allowAlternate` và `allowUnknownDistance` là hai đồng ý độc lập. Khoảng cách thiếu không được coi là 0 hoặc “gần nhất”. `location` tùy chọn là GeoJSON Point `[longitude, latitude]`, yêu cầu chia sẻ và `locationConfirmed:true`. Backend cố định service `diabetes_t2`, workUnits 1 cho yêu cầu này; không có API cho bệnh nhân tự khai mức tải/ưu tiên.

Khi đăng ký tại `POST /api/auth/register`, đặt cùng nội dung consent/location trong trường `routing`; đăng ký vẫn cần các trường V1 như username, cccd giả lập, email, password/confirmPassword và address/wardId/city hợp lệ. User/intake/job ghi cùng transaction. Không chọn nhu cầu/consent thì cần bổ sung thông tin; login không tự tạo job.

## Action trên intake

`POST /intakes/:id/:action`, body chung `{requestId, revision, reason?}`. Trường bổ sung và ràng buộc:

| Action | Người thực hiện | Điều kiện/bổ sung |
| --- | --- | --- |
| `change-request` | Bệnh nhân sở hữu | Đang assigned; reason bắt buộc, doctorId mong muốn tùy chọn; giữ quan hệ cũ đến khi duyệt |
| `doctor-confirm` | Bác sĩ đúng giữ chỗ | Cùng cơ sở, hold còn hợp lệ; kiểm tra lại chuyên môn/ca/nghỉ/policy/công suất trước phân công |
| `doctor-decline` | Bác sĩ đúng giữ chỗ | reason bắt buộc; giải phóng hold và loại bác sĩ đó khỏi lượt điều phối tiếp |
| `complete-work` | Bác sĩ hiện hành hoặc staff cơ sở | Giải phóng work; giữ panel/daily count/quan hệ chăm sóc |
| `accept` | Staff cơ sở | hospital_selected/awaiting_hospital và hospital reservation hợp lệ; tạo bằng chứng tiếp nhận |
| `assign` | Staff cơ sở | reason và doctorId bắt buộc; sau tiếp nhận, bác sĩ đủ điều kiện; không bỏ requiresConfirmation |
| `retry` | Staff cơ sở; Admin với ca chưa có cơ sở | reason bắt buộc; không tự thay quan hệ assigned |
| `decline` | Staff cơ sở | reason bắt buộc, hospital_selected; loại cơ sở đó, giải phóng giữ chỗ và điều phối lại theo consent |
| `approve-change` | Staff cơ sở | change_requested, reason; doctorId tùy chọn; kết thúc quan hệ cũ và xếp hàng bác sĩ mới, không gán ngay quyền mới |
| `reject-change` | Staff cơ sở | change_requested, reason; trở về assigned, giữ bác sĩ |
| `urgent-review` | Staff cơ sở | reason; ngừng các hold/job đang chờ để xử lý thủ công; không suy luận cấp cứu từ AI |
| `end-care` | Staff cơ sở | reason; kết thúc thực tế quan hệ, giải phóng work/panel, giữ daily count và lịch sử |
| `priority` | Admin hoặc doctor đồng thời đủ quyền staff cơ sở | reason và priority nguyên 0–10; bệnh nhân/manager không có thẩm quyền lâm sàng không tự đặt ưu tiên |

Hồ sơ `routingVersion:0` trả `LEGACY_WORKFLOW_REQUIRED`: dùng quy trình V1 tương ứng, không ép chuyển bằng cập nhật trực tiếp MongoDB. Trạng thái `status` V1 vẫn waiting_hospital/hospital_selected/accepted/assigned. `routingStatus` cung cấp disabled/needs_information/queued/waiting_capacity/awaiting_hospital/awaiting_doctor/assigned/exception/urgent_review/change_requested/reconciliation.

## Chính sách và quyền

| Endpoint | Body và quyền |
| --- | --- |
| `PUT /hospitals/:id/policy` | Staff cơ sở; requestId, revision = routingPolicy.version, policy. Bật authorized_auto mới/đổi bằng chứng yêu cầu Admin và authorizationReference |
| `PUT /doctors/:id/profile` | Manager cơ sở hoặc chính bác sĩ; requestId, revision = profile.revision (0 khi chưa có), profile. Chỉ manager tạo profile/xác minh credential bằng verifyCredential:true + credentialReference |
| `PUT /memberships/:id` | Admin; :id là tài khoản nhận quyền; requestId, hospitalId, active boolean. Ghi hospital_admin membership và actor, không thêm giá trị vào enum role V1 |
| `PUT /control` | Admin; requestId, revision = control.revision (0 nếu chưa có), paused boolean, reason bắt buộc |

Policy nhận các trường enabled, serviceCodes, populations, admissionMode, shifts, dailyNewLimit, shiftWorkUnits, reservationMinutes, maxDistanceKm, allowUnknownDistance, estimatedWaitMinutes, weights. Mode là manual hoặc authorized_auto. Ca có code/start/end `HH:mm`, weekdays 0–6 theo Asia/Ho_Chi_Minh; qua nửa đêm được xử lý theo ngày ca. Bằng chứng phải do quản trị viên đối chiếu, không tự gán từ nội dung form.

Manager có thể cập nhật profile active/acceptingPatients, specialtyCodes/serviceCodes, dailyNewLimit/shiftWorkUnits/maxActivePanel, expectedMinutes, requiresConfirmation, shifts/leaveDates. Bác sĩ tự phục vụ chỉ có acceptingPatients/requiresConfirmation/leaveDates; các trường nâng giới hạn trong payload không được áp dụng. Công suất ngày/ca đã giữ hoặc dùng không được hạ xuống dưới tổng đang cấp. Thay ca/nghỉ không tự chuyển bệnh nhân hiện hữu.

## Lỗi và retry

Phản hồi lỗi dạng `{code, msg}`. Input sai thường 400, chưa xác thực 401, thiếu quyền 403, không tìm thấy 404, trạng thái/revision/công suất xung đột 409, môi trường hoặc tính năng không sẵn sàng 503.

- `STALE_INTAKE`, `STALE_POLICY`, `STALE_PROFILE`, `STALE_CONTROL`: đọc lại và quyết định lại; không đổi revision rồi lặp mù.
- `IDEMPOTENCY_KEY_REQUIRED`/`IDEMPOTENCY_CONFLICT`: sửa cách quản lý key của client.
- `CAPACITY_EXHAUSTED`, `LIMIT_BELOW_ALLOCATED`, `DOCTOR_NOT_ELIGIBLE`, `DOCTOR_CONFIRMATION_REQUIRED`: giữ quy trình kiểm soát công suất/xác nhận; không bypass bằng API V1.
- `CAPACITY_RECONCILIATION_REQUIRED`, `PANEL_RECONCILIATION_REQUIRED`, `LEGACY_ASSIGNMENT_REVIEW_REQUIRED`: đối soát nguồn và xử lý thủ công, không tự sửa counter.
- `HOSPITAL_SCOPE_REQUIRED`, `STAFF_REQUIRED`, `DOCTOR_SCOPE_REQUIRED`: kiểm tra quyền trong DB; sửa role gửi từ client không cấp thêm quyền.

Không có public worker endpoint. Các lệnh không có trong bảng chưa được hỗ trợ; xem [runbook](DOCTIS_V2_RUNBOOK.md) để vận hành và [báo cáo Pha 4](DOCTIS_V2_PHASE4_REPORT.md) để biết phần chưa nghiệm thu.
