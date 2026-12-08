# DOCTIS 2.0 — chạy và bàn giao môi trường thử nghiệm

Giao diện Clinical Intelligence (07/12/2026): [bàn giao, localhost và kiểm chứng](DOCTIS_CLINICAL_HANDOFF.md), [design system / phạm vi](DOCTIS_CLINICAL_INTELLIGENCE.md), [ảnh trước và sau](clinical-intelligence/README.md). Chỉ lớp frontend được nâng cấp; quy trình cô lập database bên dưới giữ nguyên.

Bộ trải nghiệm Đà Nẵng và bản mẫu UI mới: xem [dữ liệu demo, tài khoản theo phường, cách điều phối và kết quả kiểm thử](DOCTIS_V2_UI_REDESIGN.md). Bộ này dùng ba cơ sở mô phỏng, không thay dữ liệu hoặc cấu hình V1.

Cập nhật 06/12/2026. Mã chức năng Pha 1–3 đã commit; Pha 4 lưu tại `de0fe9a`. Xem [báo cáo kiểm chứng và giới hạn hiệu năng](DOCTIS_V2_PHASE4_REPORT.md), [API](DOCTIS_V2_API.md) và [điểm tiếp tục](AUTO_ROUTING_PLAN.md).

## Bắt đầu hoặc tiếp tục sau gián đoạn

Làm việc tại `D:\HeThongChamSocSucKhoeThogMinh`, nhánh `doctis-v2`. Đọc status/diff trước khi sửa; không reset hoặc ghi đè tệp chưa theo dõi. Không dùng hướng dẫn này để kết nối database thật.

```powershell
git branch --show-current
git status --short
git log -4 --oneline
node backend/scripts/verify-v2-db.js
```

Kiểm tra DB phải trả về `database: doctis_v2_dev`, `port: 27029`, `replicaSet: doctis-v2-dev`, `isolated: true`, `syntheticOnly: true`. Bộ kiểm tra còn xác minh bind loopback, dbPath riêng, primary và marker; tên database đơn lẻ chưa đủ an toàn. Các runner V2 không nạp `backend/.env`, không cho đổi URI và từ chối `NODE_ENV=production`/`VERCEL`.

Nếu Mongo thử nghiệm chưa chạy, chỉ khởi động tiến trình riêng:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File backend/scripts/start-v2-mongo.ps1
node backend/scripts/verify-v2-db.js
```

`ExecutionPolicy Bypass` chỉ áp dụng tiến trình PowerShell này. Script dùng MongoDB 8.2 theo đường dẫn đã cài và `.local-doctis-v2/mongo`; không sửa dịch vụ Mongo khác. Nếu cổng đã có tiến trình, kiểm tra định danh trước, không dừng/xóa tiến trình hay thư mục khác để chiếm cổng.

Chỉ với môi trường mới, trống và đúng định danh, có thể bootstrap replica set/marker:

```powershell
node backend/scripts/verify-v2-db.js --bootstrap
```

Không bootstrap lại để hợp thức hóa DB chưa rõ nguồn. Script từ chối tạo marker cho DB đã có collection mà chưa có marker.

## Migration và dữ liệu giả lập

Chạy báo cáo đọc trước:

```powershell
node backend/scripts/migrate-v2-routing.js
node backend/scripts/reconcile-v2-routing.js
```

Migration mặc định dry-run: liệt kê số liệu thiếu ward/tọa độ/hồ sơ bác sĩ, assignment legacy và trùng active. Không suy đoán tọa độ, chuyên môn, tiếp nhận hoặc daily/work counters. Đối soát riêng không ghi (`writes: 0`). Nếu có bản ghi nguồn không rõ, giữ nguyên và đối chiếu trước khi tiếp tục.

Chỉ trên DB giả lập đã xác minh và sau khi đọc báo cáo, lệnh áp dụng schema/index là `node backend/scripts/migrate-v2-routing.js --apply`. Lệnh này tạo index, chỉ khởi tạo panel còn thiếu, đánh dấu intake thiếu trạng thái routing để kiểm tra legacy; không thay assignment/hồ sơ lâm sàng hoặc backfill tải theo phỏng đoán. Nó từ chối duplicate active/GeoJSON không hợp lệ. Không chạy lại để sửa counter đang sai.

`node backend/scripts/seed-v2-routing.js` tạo bộ giả lập khi cần: Admin, quản lý cơ sở, bệnh nhân và 10 bác sĩ, phường/cơ sở ghi rõ giả lập. Seed chỉ `$setOnInsert`, không ghi đè bản ghi đã tồn tại. Kiểm tra danh mục hiện có trước khi seed; không dùng seed để thay nguồn dữ liệu đang có. Mật khẩu ngẫu nhiên nằm trong `.local-doctis-v2/synthetic-accounts.json`, không commit/in ra log. Tài khoản có email `@doctis-v2.test`. Tiếp nhận của seed mặc định manual.

## API và worker ở hai terminal riêng

Trong terminal API, đặt cờ pilot bằng ID cơ sở **giả lập đã xác minh** lấy từ kết quả seed hoặc danh mục local. Không dùng ID chưa đối chiếu. Giá trị mặc định là tắt tự động và allowlist rỗng.

```powershell
$env:AUTO_ROUTING_ENABLED='true'
$env:AUTO_ROUTING_HOSPITAL_IDS='cb13072126a8e4cbcc7d5242'
$env:AI_SERVICE_URL='http://127.0.0.1:8000'
$env:AI_PROVIDER='ollama'
$env:OLLAMA_HOST='http://127.0.0.1:11434'
$env:OLLAMA_MODEL='qwen2.5:3b'
$env:OLLAMA_NUM_CTX='4096'
node backend/scripts/dev-v2-server.js
```

ID trong ví dụ thuộc fixture đã dùng của dự án; phải xác nhận nó vẫn là cơ sở giả lập trong DB hiện tại. Runner tạo secret ngẫu nhiên riêng trong `.local-doctis-v2/jwt-secret`, không đọc secret production; API bind `127.0.0.1:5002`. Không dùng `backend/server.js` cho quy trình thử nghiệm này vì entry point V1 nạp cấu hình môi trường/crons khác.

Terminal worker phải nhận cùng cờ pilot:

```powershell
$env:AUTO_ROUTING_ENABLED='true'
$env:AUTO_ROUTING_HOSPITAL_IDS='cb13072126a8e4cbcc7d5242'
$env:ROUTING_WORKER_CONCURRENCY='2'
node backend/workers/routingWorker.js
```

Cấu hình tham chiếu: `backend/.env.example`; runner không tự nạp tệp này. `ROUTING_LEASE_MS` mặc định 30.000 ms, `ROUTING_MAX_ATTEMPTS` 6, concurrency 2. Geocoding mặc định tắt; `ROUTING_GEOCODER_URL`, token/quota chỉ cấu hình khi đã có dịch vụ và consent phù hợp. Dữ liệu kiểm thử không cần geocoder ngoài; lựa chọn khoảng cách chưa xác định phải được người bệnh đồng ý rõ ràng.

Worker và API có thể bị dừng khi thoát terminal. Sau khi mở lại, xác minh DB rồi khởi động đúng entry point; job bền vững được lấy lại sau lease. Không xóa job/reservation để “chạy lại”. Đăng nhập chỉ đọc, không tạo lại yêu cầu điều phối.

## Web và Mobile

Terminal Web ở thư mục gốc:

```powershell
$env:REACT_APP_API_URL='http://127.0.0.1:5002/api'
$env:HOST='127.0.0.1'
$env:PORT='3002'
$env:BROWSER='none'
npm.cmd --prefix frontend start
```

Hoặc `npm.cmd --prefix frontend run build` với cùng biến trước khi build. Mở đường dẫn `/routing` sau đăng nhập; Web còn giữ các dashboard V1. Admin xem toàn bộ hàng chờ/giám sát, quản lý cơ sở có membership xem đúng cơ sở, bác sĩ xem hàng việc và bệnh nhân xem/yêu cầu chăm sóc.

Expo Web thử nghiệm:

```powershell
$env:EXPO_PUBLIC_API_URL='http://127.0.0.1:5002/api'
npm.cmd --prefix mobile run web
```

Build kiểm tra bằng `npm.cmd --prefix mobile run build:web`. `mobile/.env.example` hiện có URL deployment V1, vì vậy phải đặt biến local như trên khi kiểm thử. Trên emulator Android, địa chỉ host thường là `10.0.2.2`; cần kiểm tra kết nối tương ứng trước khi dùng. Thiết bị thật không truy cập được API bind loopback qua Wi-Fi; chưa cấu hình/nghiệm thu đường truy cập native trong pha này. Không đổi sang API production để vượt lỗi kết nối.

## Thử luồng vận hành

### AI và kiểm tra sau khi khởi động lại

Kiểm tra cổng 3002/5002/8000/11434/27029 trước khi chạy; kiểm tra command line của tiến trình sở hữu cổng. Không dùng PID từ phiên trước để dừng tiến trình. Nếu PowerShell chặn chạy script Mongo, có thể dùng lệnh `powershell.exe` với tùy chọn chỉ cho tiến trình như trên; không đổi Execution Policy toàn máy.

AI dự đoán chạy bằng `python AI/ai_model.py` ở thư mục gốc, bind loopback 8000. Dùng đúng Python đã có dependency trong `AI/requirements.txt`; không chạy `train_model.py`/`fetch_dataset.py` để khôi phục dịch vụ. Ollama thường tự chạy trên Windows; kiểm tra `http://127.0.0.1:11434/api/tags` có `qwen2.5:3b` trước. Chỉ chạy `ollama serve` nếu cổng trống và không có server tương ứng. Không tải hoặc thay model.

Backend health JSON đúng là `http://127.0.0.1:5002/api/health` (`database: connected`); AI là `http://127.0.0.1:8000/health` (`ready: true`). `/health` của Backend trả SPA fallback nên chỉ HTTP 200 không đủ xác nhận API/DB. Web dùng `http://localhost:3002/`. Routing worker không có trang web riêng; xem command line/log và độ mới đối soát ở Giám sát của Admin. Chỉ sau khi `verify-v2-db.js` đạt mới khởi động API/worker.

Phục hồi 08/12/2026 giữ pilot ba cơ sở **MÔ PHỎNG** đã đối chiếu ID/tên trong DB: `cb13072126a8e4cbcc7d5242`, `31e454ca57b49cc072eb59e1`, `9292d966970d7a10b0d686ef`. Nếu dùng lại bộ này, đặt cùng danh sách phân cách dấu phẩy cho API và worker; không tự mở allowlist sang cơ sở khác. Log mới dùng tiền tố `.local-doctis-v2/recovery-*`, không ghi đè log cũ. Xem [nhật ký phục hồi](clinical-intelligence/RECOVERY_2026-12-08.md).

### Thao tác trên dữ liệu giả lập

1. Đăng ký bệnh nhân giả lập trong phường hợp lệ, chọn nhu cầu chăm sóc và chia sẻ rõ ràng. Không chọn thì hồ sơ cần bổ sung thông tin, không tự tạo phân công.
2. Worker lọc cơ sở đủ điều kiện trong pilot; giữ chỗ có hạn. Thiếu khoảng cách/đồng ý hoặc không còn công suất thì chờ/ngoại lệ, không giả vờ đã tiếp nhận.
3. Với seed manual, quản lý cơ sở hoặc Admin xác nhận tiếp nhận trên `/routing`. Bác sĩ chỉ được phân công sau bước này. Authorized auto chỉ bật khi Admin ghi nhận bằng chứng chính sách; bằng chứng giả lập không dùng cho pilot thật.
4. Nếu bác sĩ cần xác nhận, bác sĩ nhận/từ chối ở hàng việc. Trước xác nhận chỉ thấy metadata quy trình, chưa có quyền xem hồ sơ lâm sàng.
5. Hoàn thành công việc giải phóng tải công việc nhưng giữ active panel và daily count. Chỉ kết thúc theo dõi/chuyển giao được duyệt mới thay quan hệ chăm sóc.
6. Yêu cầu đổi bác sĩ giữ phân công hiện tại cho đến khi duyệt. Sau duyệt, quyền cũ bị thu hồi; quyền mới chỉ xuất hiện khi phân công mới hợp lệ. Lịch sử và hồ sơ đã lưu được giữ lại.

Quản lý công suất trong tab Chính sách: bệnh viện theo ngày/ca; bác sĩ theo ca/ngày/panel, chuyên môn/ca/nghỉ. Bác sĩ tự đổi trạng thái nhận ca/ngày nghỉ/xác nhận, không tự tăng giới hạn hoặc xác minh bằng cấp. Không tự động chuyển hàng loạt bệnh nhân khi đổi ngày nghỉ. `LIMIT_BELOW_ALLOCATED` yêu cầu đối chiếu tải hiện có thay vì giảm counter.

## Giám sát, ngoại lệ và rollback

Admin xem `/routing` → Giám sát: hàng đợi, số attempts/dead, công suất và báo cáo đối soát. Kết quả cũ hơn 3 phút được cảnh báo; kiểm tra worker/log trước khi kết luận không có sai lệch. Lỗi `ROUTING_RECONCILIATION_FAILED` không tự sửa số liệu. CLI `reconcile-v2-routing.js` giúp xem báo cáo mới chỉ đọc.

- Retry/dead: xem lý do và audit, sửa cấu hình/consent phù hợp rồi dùng “Đưa lại vào hàng chờ” với lý do và revision mới. Không xóa job hoặc reset attempts trực tiếp trong MongoDB.
- Revision stale: tải lại hồ sơ và cân nhắc lại quyết định; không tự lặp lệnh cũ với revision mới. Khi chỉ mất phản hồi mạng, retry cùng requestId và payload để nhận kết quả idempotent.
- Sai counter: dừng nhận ca mới nếu cần, lưu báo cáo và đối chiếu assignment/reservation/lịch sử. Không sửa bản ghi chưa rõ nguồn. Không có nút “tự sửa tất cả”.
- Khẩn cấp: chuyển hỗ trợ thủ công theo quy trình cơ sở; thông báo liên hệ 115 khi cần. Routing/AI không suy diễn mức độ cấp cứu để tự phân công.

Rollback vận hành không xóa schema hoặc dữ liệu:

1. Admin tạm dừng nhận ca ở Giám sát, có lý do. Nếu không dùng được UI, `node backend/scripts/pause-v2-routing.js` chỉ tác động DB local đã xác minh; script báo `assignmentsChanged: 0`.
2. Giữ worker chạy để giải phóng chỗ hết hạn, đối soát và kết thúc thao tác đã nhận an toàn. Pause chặn claim mới; thao tác đã được claim trước pause có thể đang hoàn tất. Không suy luận rằng nhấn pause hủy mọi transaction đang chạy.
3. Đặt `AUTO_ROUTING_ENABLED=false` trong terminal API/worker và khởi động lại có kiểm soát khi cần tắt tính năng. Giữ bản ứng dụng hiện có để đọc hồ sơ V2; không ghi đè bằng V1 cũ khi còn hồ sơ đang cần xử lý.
4. Giữ toàn bộ assignment hợp lệ, audit, reservation và lịch sử. Kiểm tra báo cáo đối soát; không restore production hoặc reset Git.
5. Tiếp tục bằng API `PUT /control` với `paused:false`, revision hiện tại, requestId và lý do sau khi đã xử lý nguyên nhân. Bật lại cờ/pilot nhất quán ở cả API và worker.

## Kiểm thử lặp lại và điều kiện còn mở

Các lệnh kiểm thử và artifact nằm trong báo cáo Pha 4. Benchmark `node backend/scripts/load-v2-routing.js` chỉ dùng fixture riêng và từ chối khi còn job đang chờ/chạy hoặc đang pause. Không chạy benchmark cùng worker thường trực hoặc các suite Mongo.

Backend unit dùng Node 22 cần danh sách tệp thay vì `node --test backend/tests`:

```powershell
$env:PYTHON_EXE=(Get-Command python).Source
$doctisTestFiles=rg --files backend/tests | Where-Object { $_ -like '*.test.js' }
node --test $doctisTestFiles
```

Các test Mongo có opt-in riêng và tự xác minh DB. Pha 4 đã chạy các opt-in cần thiết, không cần chạy lại chỉ vì chỉnh tài liệu. SLO đăng ký tải cao, thử native, benchmark dữ liệu lớn và phê duyệt quy trình cơ sở trước pilot thật vẫn còn mở. Tài liệu bàn giao không đồng nghĩa các tiêu chí này đã đạt.
