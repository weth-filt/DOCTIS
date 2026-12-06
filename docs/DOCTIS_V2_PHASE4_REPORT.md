# DOCTIS 2.0 — báo cáo Pha 4

Cập nhật ngày 06/12/2026, tiếp nối commit Pha 3 `4423c2a` trên `doctis-v2`. Đây là kết quả kiểm chứng chức năng và phép đo local; tiêu chí hiệu năng đăng ký ở tải cao chưa đạt. Không coi toàn bộ DOCTIS 2.0 đã nghiệm thu production.

## Kết quả triển khai

- Worker đối soát counter mỗi 60 giây, trong snapshot transaction. Đối chiếu reservation giữ chỗ/đã dùng với counter ngày, tải công việc và active assignment với panel; phát hiện bucket bị thiếu. Timestamp giải phóng chưa tồn tại được xử lý như chưa giải phóng. Giới hạn 10.000 counter/mỗi loại và 200 chi tiết lỗi được đánh dấu rõ, không kết luận đầy đủ khi bị giới hạn.
- Đối soát chỉ đọc dữ liệu nghiệp vụ. Chế độ worker ghi bản chẩn đoán `RoutingHealth` và thông báo Admin tối đa một khóa sự kiện/ngày; không tự sửa counter, assignment hoặc hồ sơ không rõ nguồn. Lỗi đối soát không ngăn vòng worker xử lý tiếp.
- Thêm số liệu yêu cầu đăng ký/đăng nhập/thông báo/điều phối và lượt transaction chạy lại, gom theo phút, lưu 14 ngày. Đây là telemetry best-effort: lỗi ghi có thể mất mẫu và không thay kết quả nghiệp vụ. p95 histogram là cận trên của nhóm thời gian; không phải giá trị chính xác.
- API `/api/v2/routing/metrics` chỉ cho Admin; Web `/routing` → Giám sát hiển thị độ mới của đối soát, sai lệch và số liệu yêu cầu. Thời gian phân công tính từ tạo intake đến `assignedAt` đầu tiên trong DoctorAssignment; việc hoàn thành công việc không làm thay đổi phân vị này.
- Bổ sung kiểm thử chuyển giao, tự phục vụ bác sĩ, giới hạn công suất, đối soát chỉ đọc, pause/retry/FIFO và API metrics. Các fixture Mongo V1 chuyển sang kết nối đã xác minh `doctis_v2_dev`; chỉ dọn theo ID/prefix do chính bài kiểm thử tạo.
- Cập nhật các kỳ vọng kiểm thử giao diện theo hành vi đang tồn tại: sửa địa chỉ tại Hồ sơ, chat đọc khi mở menu, tên nút/danh mục và polling có jitter/ETag. Không thay đổi hành vi V1 để khớp kỳ vọng cũ.

## Kiểm chứng thực tế

| Nhóm | Kết quả | Bằng chứng local trong `.local-doctis-v2` |
| --- | --- | --- |
| Backend unit, có đối chiếu quy tắc Python | 186 đạt, 0 lỗi, 26 opt-in bỏ qua / 212 | `backend-phase4-unit.log` |
| Mongo V1 và HTTP chức năng cũ | 10/10 đạt | `v1-mongo-phase4.log` |
| Mongo engine/chuyển giao/RBAC/counter/telemetry | 14/14 đạt | `routing-phase4.log` |
| Kiểm tra API metrics cuối cùng | 1 đạt, 13 không khớp bộ lọc | `phase4-final-api-scope.log` |
| Mongo schema/outbox rollback/unique index | 1/1 đạt | `schema-phase4.log` |
| Frontend toàn bộ | 209/209, 42 suite đạt | `frontend-phase4-full.json` |
| UI điều phối/giám sát sau chỉnh sửa cuối | 5/5, 2 suite đạt | `frontend-phase4-final-targeted.log` |
| Pipeline AI, dữ liệu giả lập | 12/12 đạt | `ai-phase4.log` |
| Backend → Flask model thật, lưu dữ liệu mock | 1/1 đạt | `ai-http-phase4.log` |
| React build CI, mã cuối | Thành công | `react-phase4-final-build.log` |
| Expo Web export | Thành công; Mobile không thay đổi sau lượt này | `expo-phase4-build.log` |

Các bài opt-in trong lượt unit đã có lượt chạy riêng nêu trên; không cộng các lượt chạy chồng lặp thành số bài độc lập. Các bài 100 bệnh nhân/10 bác sĩ, ca 101 chờ, tải 20/10/nghỉ, 100 thao tác tranh suất cuối, lease cũ, Admin–worker và rollback notification vẫn đạt. Chuyển giao đã kiểm tra bác sĩ cũ giữ quyền trước duyệt, mất quyền sau duyệt và bác sĩ mới chỉ có quyền sau phân công.

Quy tắc monitoring Backend/Frontend/Python đồng bộ. Không sửa hoặc huấn luyện lại AI. SHA-256 `AI/health_model.pkl` giữ nguyên:

`105799d15706c395fa1b43347bc073ca7a2195edd7a89b16c066e19ab1615444`.

## Phép đo tải đã chốt

Báo cáo có thể đọc bằng máy: [DOCTIS_V2_PHASE4_LOAD.json](DOCTIS_V2_PHASE4_LOAD.json). Artifact gốc: `.local-doctis-v2/load-mxb87y5z-d7725d.json`; báo cáo lưu checksum để đối chiếu. Các lượt thử trước giữ trong thư mục local, không thay thế bằng kết quả tốt nhất.

- Windows, Ryzen 7 4800H, 16 CPU logic, khoảng 7,97 GB RAM, Node 22.19.0, MongoDB 8.2.4; Mongo cùng máy. Bộ phát tải, API và worker chạy ở tiến trình riêng; worker có 2 vòng xử lý đồng thời. Máy dùng chung với kiểm thử UI trong lượt này nên không phải môi trường benchmark cô lập tài nguyên.
- Hỗn hợp dự kiến 1% đăng ký, 10% đăng nhập, 89% thông báo có ETag. Khi giới hạn lượt phát, tỷ lệ thực tế lệch nhẹ do từng nhóm lấy mẫu rời rạc; số lượng thực có trong JSON. Đây không phải phép đo 200 lượt đăng ký/giây.
- 10/50/100 RPS trong 10 giây/mức và burst 200 RPS trong 60 giây. Tối đa 64 yêu cầu đang xử lý, timeout phía gọi 20 giây. Tốc độ thực đo tính cả thời gian chờ các phản hồi cuối. Lượt bị chặn bởi bộ phát tải không được tính là yêu cầu đã đến API.

| Mức yêu cầu | Đã phát / dự kiến | Bị chặn do giới hạn đồng thời | RPS thực đo | p95 đăng ký | p95 đăng nhập | p95 thông báo |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 100/100 | 0 | 10,07 | 406 ms (1 mẫu) | 263 ms | 97 ms |
| 50 | 310/500 | 190 | 26,34 | 8.805 ms (4 mẫu) | 3.167 ms | 3.638 ms |
| 100 | 464/1.000 | 536 | 41,44 | 9.390 ms (5 mẫu) | 1.780 ms | 2.124 ms |
| 200, 60 giây | 2.112/12.000 | 9.888 | 33,89 | 20.018 ms (22 mẫu, gồm timeout) | 2.795 ms | 2.606 ms |

Lượt burst có 8 lỗi transport/timeout đăng ký; 14 phản hồi đăng ký 201. Timeout phía gọi không đồng nghĩa transaction bị hủy: sau khi chờ handler và drain worker, cả 32 intake của toàn lượt đều có phân công, 64 job completed/64 attempts. Không có phân công trùng, vượt công suất hoặc sai lệch trong 32 counter đã đối soát. Phân bố 10 bác sĩ: 4, 4 và tám bác sĩ mỗi người 3 ca. p50/p95/p99 từ tạo intake đến phân công: 3.186/8.677/10.752 ms. Drain sau traffic khoảng 8.842 ms; chờ HTTP kết thúc trước drain 762 ms.

Mongo báo tăng 328 write conflict trên toàn server trong cửa sổ đo, không đồng nghĩa 328 job lỗi: transaction có thể chạy lại trong cùng một attempt. Pipeline danh sách intake có explain và danh sách index trong JSON. Các lookup dùng index, không collection scan trong mẫu này; quy mô vài chục hồ sơ không chứng minh tốc độ ở dữ liệu lớn.

**Kết luận hiệu năng:** mục tiêu đăng ký p95 < 2 giây chưa đạt ở tải cao; không công bố đạt 100/200 RPS. p95 phân công < 30 giây đạt trong mẫu tự tiếp nhận này, không áp dụng cho quy trình cần người xác nhận. Các lượt riêng trước đó cho kết quả dao động, nên cần benchmark lại trên máy ít tải nền và dữ liệu lớn trước pilot.

Các điểm cần đo sâu ở bước tối ưu tiếp theo: CPU bcryptjs cho đăng nhập, tranh chấp cập nhật Ward/Hospital trong transaction và độ trễ Mongo dưới tải. Mã có khóa bằng `__v` nhằm bảo vệ thay đổi danh mục đồng thời; không bỏ khóa khi chưa có cơ chế thay thế và bài kiểm tra thu hồi quyền/danh mục. Chưa xác định bằng profiler phần đóng góp riêng của từng điểm này.

## Chạy lại có kiểm soát

Từ thư mục gốc, dùng PowerShell. Không chạy benchmark đồng thời với suite Mongo/worker thường trực; script từ chối nếu đã có job queued/running hoặc hệ thống đang pause.

```powershell
node backend/scripts/verify-v2-db.js
node backend/scripts/reconcile-v2-routing.js
node backend/scripts/load-v2-routing.js
```

Lệnh đối soát độc lập chỉ đọc (`writes: 0`). Script tải không nạp `.env`, không nhận URI tùy ý, chỉ ghi sau kiểm tra DB local/port/replica set/dbPath/marker; tạo fixture prefix ngẫu nhiên và dọn đúng fixture của lượt đó. Script chờ handler đăng ký đang chạy xong, kể cả khi phía gọi đã timeout, trước khi đếm và dọn dữ liệu. Không dùng script này trên dữ liệu thật.

Kiểm tra riêng API giám sát:

```powershell
$env:DOCTIS_V2_DB_TEST='1'
node --test --test-name-pattern='HTTP scope denies' backend/tests/routingEngine.mongo.test.js
Remove-Item Env:DOCTIS_V2_DB_TEST
```

Chạy local để xem chức năng: `node backend/scripts/dev-v2-server.js` (loopback 5002, tự xác minh DB). Cờ tự động mặc định tắt; muốn thử phải cấu hình `AUTO_ROUTING_ENABLED=true` và `AUTO_ROUTING_HOSPITAL_IDS` bằng ID cơ sở giả lập đã xác minh, áp dụng cho cả terminal API và worker. Worker chạy riêng bằng `node backend/workers/routingWorker.js`. Web `/routing` dùng API local sau khi build với `REACT_APP_API_URL=http://127.0.0.1:5002/api`. Khi chạy Mobile thử nghiệm, đặt `EXPO_PUBLIC_API_URL` trỏ API local phù hợp môi trường; không dùng giá trị deployment trong template để kiểm thử.

## Phần còn lại và ranh giới nghiệm thu

- Hiệu năng đăng ký ở tải cao chưa đạt, cần tối ưu dựa trên profiling và đo lại; chưa xác nhận năng lực production hoặc tải dài hạn.
- Chưa chạy Android/iOS trên thiết bị thật, kiểm thử giao diện bằng trình duyệt thủ công đầy đủ hoặc geocoder bên ngoài. Expo Web build không thay thế các bài này.
- Đối soát không sửa dữ liệu không rõ nguồn, không suy đoán tải legacy. Độ chính xác chẩn đoán lâm sàng và dữ liệu bệnh nhân thật nằm ngoài phép hồi quy kỹ thuật này.
- Tại mốc commit Pha 4, tài liệu Pha 5 chưa hoàn tất. Phần bàn giao tiếp theo đã bổ sung [runbook vận hành/migration/rollback](DOCTIS_V2_RUNBOOK.md) và [hợp đồng API](DOCTIS_V2_API.md); các giới hạn hiệu năng/native nêu trên vẫn giữ nguyên.
- `main` giữ `c6878206ce15117012c019b3649517baad53bf87`; `backup-doctis-v1` giữ `240f0e1c7eaf7628dd5f982c955df3449cc98447`. Không push/deploy hoặc thao tác database production. `DOCTIS_GitHub.txt`, ZIP mã nguồn và `Tai_lieu_bao_ve_DOCTIS/` chưa theo dõi được giữ nguyên.

## Danh sách tệp Pha 4

Backend: `app.js`, `config/routing.js`, `routes/routingRoutes.js`, `services/routing/transaction.js`, `workers/routingWorker.js`; mới `models/RoutingHealth.js`, `models/RoutingMetric.js`, `services/routing/reconciliationService.js`, `routingMetricsService.js`, `routingTelemetry.js`, `scripts/reconcile-v2-routing.js`, `scripts/load-v2-routing.js`.

Kiểm thử Backend: `tests/authAppointments.mongo.test.js`, `coordination.mongo.test.js`, `publicHealthProfile.mongo.test.js`, `routingEngine.mongo.test.js`; mới `routingQueue.test.js`.

Frontend: `src/pages/RoutingWorkspace.jsx`; mới `src/components/coordination/RoutingOperations.jsx`, `RoutingOperations.test.jsx`; cập nhật `src/components/PrescriptionPanel.test.jsx`, `src/components/coordination/Coordination.test.jsx`, `NotificationInbox.test.jsx`, `src/pages/Auth/Login.welcome.test.jsx`, `src/pages/Dashboard/Dashboard.ai.test.jsx`, `Dashboard.presentation.test.jsx`.

Tài liệu: `AUTO_ROUTING_PLAN.md`, báo cáo này và `DOCTIS_V2_PHASE4_LOAD.json`. Không có thay đổi Pha 4 trong mã nguồn Mobile/AI.
