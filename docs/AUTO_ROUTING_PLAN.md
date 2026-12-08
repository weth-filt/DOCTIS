# DOCTIS 2.0 — Kế hoạch điều phối tự động

## Điểm tiếp tục sau mất điện — 08/12/2026

Đã phục hồi từ `3e90506`, bảo toàn 26 tệp đã commit và 8 tệp tracked còn dở. Checkpoint `e54c01f` lưu phần dở đã kiểm thử. Đã khởi động lại Mongo V2/API/worker/React/Flask, nối lại Ollama; guard DB đạt trước worker/API, không seed/migrate. Hoàn thiện cỡ chữ CI, tương phản tối, lịch sáu tuần/anatomy và nhãn vai trò khi membership tải chậm. Mã cuối: 227/227 frontend, 45 suites, build đạt; Chrome 157 trường hợp + 12 công suất, 17 thao tác đạt; 19 API đọc/quyền; AI 12 pipeline + 1 HTTP, model giữ checksum. Đối soát 31 counter, 0 sai lệch, writes=0.

Đọc [báo cáo phục hồi và ảnh mới](clinical-intelligence/RECOVERY_2026-12-08.md), [QA mới](clinical-intelligence/recovery-2026-12-08/QA.json), [runbook](DOCTIS_V2_RUNBOOK.md). Backend health đúng `/api/health`. Công suất hôm nay đang rỗng theo API ngày hiện tại; không seed để lấp chart. Bằng chứng/lỗi các lượt thử và ảnh cũ vẫn giữ nguyên. Không lặp lại foundation/dashboard, không chạy baseline lại. Chưa thể đối chiếu 8 ảnh đính kèm không còn truy cập được; native/đa trình duyệt/OTP thật/mọi ghi end-to-end và SLO cũ vẫn chưa nghiệm thu.

## Điểm tiếp tục mới — Clinical Intelligence 07/12/2026

Yêu cầu mới đã thay thế mốc chờ duyệt bản mẫu bên dưới: triển khai toàn bộ frontend theo đặc tả đính kèm. Đã có checkpoint/assets, design system, cấu trúc mới cho Auth/Patient/Doctor/Admin/Routing/Profile/AI và đồng bộ các tab nghiệp vụ. Hồi quy 225/225, bổ sung 8/8, build React cuối đạt; Chrome 157 trường hợp + 12 công suất, 17 bước thao tác; 19 kiểm tra API đọc/quyền. DB V2 xác minh lại, counter 0 sai lệch, AI giữ checksum. Không đổi Backend/engine/DB/Mobile, không push/deploy. Bốn mục untracked đầu phiên giữ nguyên.

Đọc [bàn giao](DOCTIS_CLINICAL_HANDOFF.md), [báo cáo và giới hạn](DOCTIS_CLINICAL_INTELLIGENCE.md), [ảnh/ma trận QA](clinical-intelligence/README.md). Các commit mốc: `71ab33d` audit/assets, `0a375eb` foundation, `3e90506` màn hình chính; commit sau đó lưu đồng bộ/công suất, bằng chứng QA và runbook. Xem Git log/status thực tế trước khi tiếp tục; không xây dựng lại từ đầu. Chưa có 8 ảnh tham khảo để đối chiếu, chưa nghiệm thu native/đa trình duyệt/OTP email thật hoặc mọi thao tác ghi end-to-end trong đợt UI này.

## Điểm tiếp tục 07/12/2026 — dữ liệu Đà Nẵng và bản mẫu UI

Xem [báo cáo, tài khoản và cách kiểm tra](DOCTIS_V2_UI_REDESIGN.md). Đã chuẩn bị 23 phường, 12 cơ sở tham chiếu V1 (chỉ 3 cơ sở mô phỏng bật tiếp nhận), 23 bệnh nhân mới có địa chỉ, 14 bác sĩ demo và 3 quản lý cơ sở. Phân công cũ giữ nguyên; counter đối soát không sai lệch. Đã sửa manager role user vào `/routing` thay vì dashboard bệnh nhân. Có bản mẫu login/tổng quan các vai trò/trung tâm điều phối, theme sáng/tối/hệ thống và ảnh Chrome. Frontend 222/222 đạt ở lượt chạy riêng; Backend 186 đạt, 26 opt-in bỏ qua. Chưa mở rộng toàn bộ trang nghiệp vụ: chờ duyệt Giai đoạn 2 theo tài liệu thiết kế đính kèm. Không đổi AI, engine, API hay Mobile; không push/deploy.

## Phạm vi và nguồn yêu cầu

Triển khai trên `doctis-v2` theo tài liệu `Prompt_DOCTIS_2.0_Dieu_phoi_tu_dong.docx` do chủ dự án cung cấp. Yêu cầu trực tiếp trong cuộc trò chuyện cho phép và yêu cầu commit sau mỗi pha, được ưu tiên hơn câu không commit trong tài liệu. Không push, deploy, truy cập ghi production, reset Git hoặc thay thế các tệp chưa được theo dõi.

Mốc xuất phát: `doctis-v2` và `backup-doctis-v1` ở `240f0e1`; `main` ở `c687820`. Các mục chưa theo dõi được giữ nguyên: `DOCTIS_GitHub.txt`, `DOCTIS_MaNguon_2026-11-25.zip`, `Tai_lieu_bao_ve_DOCTIS/`.

## Baseline và kiến trúc

- React 19/CRA, Express 5/Node >=20, MongoDB/Mongoose 9, Expo/React Native, Flask/scikit-learn. Giữ modular monolith, thêm worker MongoDB riêng; không thêm Redis.
- Baseline thực chạy ở pha phân tích: 174 unit test Backend đạt, 1 test Python bỏ qua; 121 tệp JS đúng cú pháp; bản quy tắc Backend/Frontend/Python đồng bộ. Chưa chạy integration DB, frontend/native hoặc tải trong baseline.
- AI không sửa/huấn luyện lại. SHA-256 `AI/health_model.pkl`: `105799d15706c395fa1b43347bc073ca7a2195edd7a89b16c066e19ab1615444`. Artifact này bị Git bỏ qua, nhánh backup không thay thế sao lưu artifact.
- Các invariant: một DoctorAssignment active/bệnh nhân; giữ enum SupportRequest gốc; acceptedAt có bằng chứng tiếp nhận; bác sĩ đúng hospital và assignment mới có quyền; User/SupportRequest/DoctorAssignment đồng bộ trong transaction; giữ mọi lịch sử chăm sóc.
- Backend hiện đọc `health_ai` từ cấu hình local, có cấu hình Atlas bảo trì riêng. Không dùng các cấu hình đó cho nâng cấp. Tất cả script ghi/test mới chỉ cho phép Mongo local độc lập, database `doctis_v2_dev`, cổng 27029, replica set `doctis-v2-dev`, dbPath riêng trong `.local-doctis-v2`.

## Thiết kế

- Mở rộng Hospital/SupportRequest/DoctorAssignment; bổ sung membership hospital_admin tương thích role cũ, DoctorProfile, HospitalCapacity/DoctorCapacity, DoctorPanel (giới hạn theo dõi không reset theo ngày), RoutingJob, RoutingDecision, RoutingReservation, RoutingControl và lệnh idempotent.
- Nguồn sự thật phân công vẫn là DoctorAssignment. Counters là dữ liệu dẫn xuất có công cụ đối soát; không tự sửa dữ liệu legacy chưa rõ nguồn.
- Job được ghi cùng transaction với hồ sơ; claim bằng lease, fencing token, retry giới hạn, backoff/jitter và hàng ngoại lệ. Không gọi mạng trong transaction.
- Lọc điều kiện cứng trước xếp hạng; missing distance không bằng 0. Tọa độ chỉ sử dụng khi có nguồn và xác minh; geocoding qua adapter có timeout/cache/quota, mặc định tắt. Không gửi tên/CCCD/chẩn đoán.
- Doctor balancing: normalized weighted least load, lastAssignedAt và ID xử lý hòa; giới hạn mới/ngày, công việc/ca và active panel độc lập. Manual và auto cùng reserve/consume/release.
- Hospital admission manual mặc định. Authorized auto phải có tham chiếu chính sách, người xác minh và thời điểm. Không tự tạo acceptedAt để vượt quyền.
- Feature flag AUTO_ROUTING_ENABLED=false mặc định; pilot allowlist bệnh viện; dry-run không ghi. Pause ngừng claim, reservation vẫn được thu hồi an toàn; rollback giữ assignment hợp lệ.
- UI giữ thiết kế hiện có, bổ sung trạng thái bệnh nhân, bảng điều phối/cấu hình/ngoại lệ Admin, dashboard cơ sở, hàng việc bác sĩ và khả năng xem/yêu cầu điều phối Mobile.

## Pha triển khai và kiểm chứng

| Pha | Phạm vi tệp dự kiến | Điều kiện hoàn thành |
| --- | --- | --- |
| 0 | Tài liệu này | Audit, baseline, mapping yêu cầu, commit kế hoạch |
| 1 | backend/models, config, scripts, tests; .gitignore | DB riêng được xác minh; schema/index an toàn; migration dry-run/seed giả/rollback không xóa; test compatibility |
| 2 | backend/services/routing, worker, tests | Ranking, capacity, lease/outbox, audit/reservation; test 100/10, 101, 20+10, tranh chấp slot cuối và lỗi worker |
| 3 | routes/controllers, registration/coordination, frontend và mobile | Hợp đồng API, RBAC/scoping, admission/doctor confirmation, giao diện vận hành thực |
| 4 | tests, scripts tải và report | Regression/concurrency/security/fault injection, build Web/Mobile, phép đo tải có cấu hình rõ |
| 5 | docs và env.example | Hướng dẫn chạy, API, migration/rollback, báo cáo thực, giới hạn và commit bàn giao |

## Ma trận nghiệm thu

- Dữ liệu: GeoJSON/index; dịch vụ/chuyên môn/ca/nghỉ; ngày Asia/Ho_Chi_Minh; counters/reservations/active panel; metadata actor system không giả admin.
- Engine: danh mục verified/eligible, consent, lựa chọn cơ sở, khoảng cách thiếu hoặc vượt phạm vi, fallback minh bạch, FIFO trong cùng priority, giữ bác sĩ hiện hành.
- Đồng thời: outbox không mất/trùng, lease stale bị chặn, retry/crash, giải phóng hết hạn một lần, manual/auto chung invariant, counter không âm/không quá giới hạn.
- Phân quyền: patient chỉ chính mình; doctor sau acceptedAt/assignment; hospital manager đúng membership; chính sách/công suất chỉ người được ủy quyền; không có public worker endpoint.
- Tích hợp: đăng nhập không tạo job, địa chỉ không tự chuyển bác sĩ, giữ chức năng appointment/chat/prescription/care-plan/AI; notification polling jitter/backoff/visibility và phản hồi có điều kiện.
- Hiệu năng: phân trang query/index, explain, metrics không chứa PII, tải giả lập 10/50/100 RPS và burst 200 RPS/60 giây nếu hạ tầng cho phép; báo SLO thực đo, không suy diễn khả năng production.
- Cần xác nhận trước pilot thật: chuyên môn/lịch trực/công suất, quyền tự tiếp nhận, trọng số, chính sách chuyển xa, ưu tiên/khẩn cấp và nghĩa vụ bảo vệ dữ liệu. Các giá trị thiếu giữ manual/disabled.

## Tiến độ

### Pha 5 — tài liệu bàn giao local (06/12/2026)

- Pha 4 đã lưu ở `de0fe9a` (29 tệp), bao gồm báo cáo tải với tiêu chí đăng ký chưa đạt. Tài liệu bàn giao tiếp theo: [DOCTIS_V2_RUNBOOK.md](DOCTIS_V2_RUNBOOK.md) và [DOCTIS_V2_API.md](DOCTIS_V2_API.md).
- Đã đối chiếu API với routes/input/command/management hiện có; runbook chỉ dùng runner DB riêng, mô tả dry-run/migration có kiểm soát, seed, API/worker hai tiến trình, Web/Mobile local, pause/rollback giữ assignment và tiếp tục sau gián đoạn. Cấu hình tham chiếu hiện có `backend/.env.example`; không nạp lại `.env` V1 hoặc đổi URL production cho kiểm thử.
- Hoàn thành tài liệu; các giới hạn nghiệm thu chức năng native/hiệu năng tải cao/pilot thật trong báo cáo Pha 4 vẫn mở. Tài liệu không thay thế kiểm chứng trên thiết bị thật hoặc profiling; không có thao tác push/deploy/ghi production.

### Pha 4 — điểm tiếp tục hiện hành (06/12/2026, sau `4423c2a`)

- Đã đối chiếu toàn bộ diff và tệp mới: kế thừa 7 tệp tracked đang sửa và 5 tệp mới của Pha 4; không ghi đè tài liệu/ZIP/thư mục chưa theo dõi của người dùng. `main` và `backup-doctis-v1` không đổi.
- MongoDB riêng ở 27029 đã xác minh lại DB/replica set/dbPath/marker syntheticOnly trước khi ghi fixture. API/worker của kiểm thử và benchmark đã được đóng sau từng lượt; không đụng tiến trình Mongo khác. Khi tiếp tục phải xác minh lại DB và tiến trình thay vì dựa vào trạng thái cũ.
- Đã hoàn thiện đối soát định kỳ chỉ báo cáo, phát hiện counter sai và bucket thiếu; xử lý đúng timestamp giải phóng chưa tồn tại. Giới hạn kết quả được đánh dấu rõ. API/màn hình giám sát hiển thị độ mới của báo cáo, sai lệch và histogram yêu cầu; thời gian phân công lấy từ sự kiện DoctorAssignment, không lấy updatedAt của intake.
- Đã kiểm chứng: Mongo V1 10/10; integration điều phối 14/14; schema Mongo 1/1; Backend unit 186 đạt, 26 opt-in bỏ qua trong lượt unit; Frontend 209/209; Python AI 12/12; model thật qua HTTP 1/1. Chỉnh sửa cuối được kiểm tra riêng: API scope/metrics 1/1, UI 5/5, React CI build thành công; Expo Web export đạt và Mobile không sửa sau đó. Quy tắc monitoring đồng bộ; SHA-256 model giữ nguyên baseline.
- Đã sửa fixture/kỳ vọng kiểm thử cũ theo hợp đồng hiện tại (địa chỉ mở tại hồ sơ, danh mục bệnh viện đủ điều kiện, chat đọc khi mở menu, polling có jitter). Không thay chức năng V1 để chiều theo test cũ. Fixture điều phối được dọn theo từng bài và chỉ theo ID do bài đó tạo.
- Đã chốt phép đo 10/50/100 RPS (10 giây mỗi mức), burst 200 RPS (60 giây), 1% đăng ký/10% đăng nhập/89% thông báo, 2 vòng worker ở tiến trình riêng. Script chờ handler đăng ký kết thúc trước đối soát/dọn fixture. Lượt cuối có 32/32 intake được phân công, 64 job completed, không trùng/vượt công suất/lệch counter; p95 phân công 8.677 ms. Đăng ký tải cao chưa đạt SLO 2 giây; burst chỉ phát 2.112/12.000 lượt do giới hạn 64 đồng thời và có 8 timeout. Không công bố đạt 200 RPS.
- Báo cáo, danh sách tệp, lệnh kiểm chứng và giới hạn: [DOCTIS_V2_PHASE4_REPORT.md](DOCTIS_V2_PHASE4_REPORT.md); số liệu tải đã lọc: [DOCTIS_V2_PHASE4_LOAD.json](DOCTIS_V2_PHASE4_LOAD.json). Các lượt cũ được giữ trong `.local-doctis-v2`, không chọn riêng kết quả tốt nhất.
- Pha 4 đã hoàn thiện phần chức năng/đối soát/hồi quy và đo tải; nghiệm thu hiệu năng còn mở. Tiếp theo: profiling/tối ưu đăng ký và benchmark trên máy ít tải nền/dữ liệu lớn; tài liệu vận hành/API/migration/rollback đầy đủ ở Pha 5. Chưa nghiệm thu native Android/iOS, độ chính xác lâm sàng hoặc năng lực production. Chưa push/deploy.

### Pha 3 — tích hợp đã kiểm chứng

- Đăng ký ghi outbox cùng transaction; login không tạo job; API `/api/v2/routing` có scope, đọc lại quyền trong transaction, revision và idempotency. Tiếp nhận/doctor confirmation/manual assignment/hoàn thành công việc/chuyển giao dùng chung reservation và counters.
- Thêm chính sách cơ sở, hồ sơ chuyên môn, ca/nghỉ/công suất, membership quản lý bệnh viện; Web `/routing` và Mobile mục Chăm sóc dùng API này. Luồng 1.0 giữ cho hồ sơ legacy. Intake list chuyển sang aggregation/cursor; notification có ETag và jitter/backoff.
- Kiểm chứng: 18/18 test engine/schema/geocoding/integration đạt, gồm Admin–worker, rollback khi lỗi notification, scope bệnh viện, login/idempotency; 3/3 test UI mới đạt. React build CI thành công; Expo export web thành công. Chưa thử thiết bị Android/iOS thật.
- Hồi quy Frontend toàn bộ lần đầu: 174 đạt/28 lỗi trên 40 suite. Đang phân tích ở Pha 4, chưa tuyên bố hồi quy toàn bộ đạt. Các bài Mongo V1 đang chuyển sang môi trường đã xác minh để chạy an toàn.
- Còn lại: xử lý kết quả hồi quy, kiểm thử thêm policy/chuyển giao/reconciliation, telemetry/đối soát định kỳ, đo tải và explain; hoàn thiện hướng dẫn/API/test report ở Pha 5.

### Nhật ký cũ khi tiếp tục Pha 3 (05/12/2026, đã được thay thế bởi trạng thái trên)

- HEAD `e5c6acf`, nhánh `doctis-v2`; main/backup giữ nguyên. Đã đọc lại toàn bộ DOCX và diff, giữ tất cả thay đổi chưa commit.
- Pha 0–2 đã commit. Pha 3 đang làm: API `/api/v2/routing`, membership/RBAC, command idempotency, policy/profile/capacity, đăng ký outbox. Các tệp mới còn chưa commit và chưa được kiểm chứng tích hợp; không coi là hoàn thành.
- Web/Mobile, kiểm thử Admin–worker, tối ưu truy vấn, đo tải và tài liệu bàn giao còn phải hoàn thiện.
- Sau khi thoát phiên: không thấy listener 27029/5002/3000/8081 hoặc tiến trình worker; xác minh dev DB thất bại do Mongo thử nghiệm chưa chạy. Không ghi DB cho đến khi khởi động đúng tiến trình riêng và xác minh lại. Không tác động tiến trình MongoDB khác đang có.

- Pha 2: hoàn thành engine ranking/capacity, worker Mongo có lease fencing, giữ chỗ và giải phóng một lần, audit, geocoding tùy chọn có consent/quota/cache. 13/13 kiểm thử đạt trên replica set cô lập: 100/10, ca 101 chờ, 20/10/nghỉ, 100 tranh chấp suất cuối, nhiều worker/lease cũ, admission và confirmation chưa cấp quyền sớm. Chưa tích hợp API/UI ở commit này.

- Pha 0: đã kiểm tra lại nhánh và trạng thái, đọc đầy đủ tài liệu yêu cầu, kế thừa baseline đã xác minh. Không có AGENTS.md trên đĩa; tuân thủ nội dung người dùng cung cấp.
- Các pha còn lại: đang triển khai; kết quả kiểm thử sẽ được ghi theo thực tế, không dùng nội dung tài liệu làm bằng chứng đã chạy.
- Pha 1: Mongo 8.2 local đã xác minh bằng getCmdLineOpts/hello, cổng 27029, replica set và dbPath riêng, marker syntheticOnly. Migration dry-run/apply đã chạy trên DB trống riêng; không thay đổi assignment/clinical records. Seed upsert-only tạo danh mục/tài khoản ghi rõ giả lập, giữ mật khẩu ngẫu nhiên trong tệp bị Git bỏ qua. 3 unit test schema/URI đạt; kiểm thử rollback transaction được chạy trước commit pha.
