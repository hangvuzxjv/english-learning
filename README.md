# English Learning

Monorepo ứng dụng học tiếng Anh A1-A2 theo lộ trình, gồm web quản trị, ứng dụng Expo và backend microservice. Các API client gọi qua gateway; MySQL lưu tài khoản, nội dung, tiến độ và thành tích.

## Kiến trúc

```mermaid
flowchart LR
  Admin[Admin Web :3000] --> Gateway[API Gateway :8080]
  Mobile[Expo Mobile App] --> Gateway
  Adminer[Adminer :8081] --> MySQL
  Gateway --> Auth[Auth Service :3001]
  Gateway --> Course[Course Service :3002]
  Gateway --> Learning[Learning Service :3003]
  Gateway --> Progress[Progress Service :3004]
  Auth --> MySQL[(MySQL 8 :3306)]
  Course --> MySQL
  Learning --> MySQL
  Progress --> MySQL
  Seed[One-shot database seeder] --> MySQL
  Learning -. internal token .-> Progress
```

## Thành phần và cổng

| Thành phần | Công nghệ | Cổng | Vai trò |
|---|---|---:|---|
| `gateway/` | Express, http-proxy-middleware | 8080 | Proxy `/api/auth`, `/api/courses`, `/api/learning`, `/api/progress` |
| `services/auth-service/` | Express, mysql2, JWT, bcrypt | 3001 | Đăng ký, đăng nhập, tài khoản và phân quyền |
| `services/course-service/` | Express, mysql2 | 3002 | Khóa học, unit và bài học |
| `services/learning-service/` | Express, mysql2 | 3003 | Câu hỏi và chấm bài |
| `services/progress-service/` | Express, mysql2 | 3004 | XP, streak, tim, kim cương, nhiệm vụ và cửa hàng |
| `admin-web/` | React, Vite, Tailwind CSS | 3000 | Giao diện quản trị |
| `mobile-app/` | Expo React Native, TypeScript | Expo | Ứng dụng học trên điện thoại |
| MySQL | MySQL 8 | 3306 | Cơ sở dữ liệu |
| Adminer | Adminer | 8081 | Giao diện quản trị MySQL |

Các cổng service backend chỉ dùng trong mạng Docker; client sử dụng gateway tại `http://localhost:8080`.

## Chạy bằng Docker Compose

1. Tạo file môi trường và thay các mật khẩu mặc định trước khi dùng:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Tại thư mục gốc chạy:

   ```shell
   docker compose up --build
   ```

Compose chờ MySQL healthy, chạy seed, rồi mới khởi động backend. Gateway chờ các backend healthy; MySQL dùng volume `mysql_data` để giữ dữ liệu khi container dừng. Lần khởi động đầu tiên sẽ tạo schema và seed nội dung/tài khoản mẫu. Seed có tính idempotent và không ghi đè tiến độ hiện có.

Tên database hiện được cố định là `english_learning` để khớp với schema trong `database/init.sql`. Backend kiểm tra biến môi trường bắt buộc khi khởi động; gateway và các Express app bật Helmet, còn đăng nhập/đăng ký có giới hạn tốc độ theo IP.

Kiểm tra gateway và health của từng service:

```shell
curl http://localhost:8080/health
curl http://localhost:8080/api/auth/health
curl http://localhost:8080/api/courses/health
curl http://localhost:8080/api/learning/health
curl http://localhost:8080/api/progress/health
```

Admin web chạy tại `http://localhost:3000`; Adminer tại `http://localhost:8081` (server `mysql`, database `english_learning`, đăng nhập bằng thông tin MySQL trong `.env`). Dừng stack bằng `docker compose down`; dữ liệu MySQL vẫn được giữ. Chỉ dùng `docker compose down -v` khi thực sự muốn xóa volume và khởi tạo lại toàn bộ dữ liệu.

## Tài khoản mẫu

| Vai trò | Email | Mật khẩu mặc định |
|---|---|---|
| Admin | `admin@example.com` | `change-me-admin-password` |
| Learner | `learner1@example.com` đến `learner5@example.com` | `Learner123!` |

Đây là thông tin phát triển trong `.env.example`, không dùng nguyên trạng khi triển khai. Đổi `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED_LEARNER_PASSWORD`, `JWT_SECRET`, `INTERNAL_SERVICE_TOKEN` và thông tin MySQL trong `.env`. Mật khẩu learner chỉ được đặt khi tài khoản mẫu được tạo lần đầu; seed không reset mật khẩu của tài khoản đã tồn tại.

## Dữ liệu mẫu

Seeder tự động tạo khóa **Tiếng Anh cơ bản**, sáu unit (Chào hỏi, Gia đình, Số đếm và thời gian, Đồ ăn thức uống, Nghề nghiệp, Du lịch), 18 bài học và 162 câu hỏi (9 câu/bài, có đủ `multiple_choice`, `fill_blank`, `matching`, `listening`). Nội dung có giải thích tiếng Việt. Các khóa, unit và bài mẫu được xuất bản. Seeder cũng thêm tám thành tích và năm learner có XP, streak, tim, tiến độ cùng dữ liệu xếp hạng.

Schema được tạo bởi [database/init.sql](database/init.sql); seeder chạy trong one-shot container từ [database/seed.js](database/seed.js).

## API chính

Tất cả API công khai đi qua `http://localhost:8080`:

- `/api/auth`: đăng ký/đăng nhập, hồ sơ, đổi mật khẩu và quản lý người dùng.
- `/api/courses`: đọc khóa học; admin quản lý khóa, unit và lesson.
- `/api/learning`: lấy câu hỏi, nộp bài; admin quản lý câu hỏi và lựa chọn.
- `/api/progress`: hồ sơ học tập, tiến độ khóa học, leaderboard, hồi tim, nhiệm vụ định kỳ, kim cương, cửa hàng, thống kê và achievements.

Admin web đồng bộ nhận diện voi và màu xanh của mobile app; có trang quản lý nhiệm vụ, chi tiết hồ sơ học viên, tặng thưởng, khóa/mở khóa tài khoản, thống kê câu hỏi và xuất CSV. Các migration trong auth, learning và progress service bổ sung cột/bảng theo kiểu idempotent để giữ nguyên dữ liệu hiện có; không cần `docker compose down -v`.

### Nhiệm vụ, rương và cửa hàng

Tuần dùng tuần ISO, bắt đầu vào thứ Hai; tháng theo lịch. Mọi mốc kỳ được tính theo múi giờ `Asia/Ho_Chi_Minh` (ví dụ `2026-W53` và `2026-12`). Tiến độ nhiệm vụ cộng khi hoàn thành bài, nhận XP, duy trì streak hoặc trả lời đúng câu ôn tập. Hoàn thành bài lần đầu được cộng thêm 5 kim cương.

| Rương | Phần thưởng ngẫu nhiên |
|---|---|
| Đồng | 10-20 kim cương hoặc 10-20 XP |
| Bạc | 25-50 kim cương, 25-50 XP hoặc 1 tim |
| Vàng | 60-100 kim cương, 60-100 XP, tối đa 3 tim hoặc 1 băng streak |
| Vàng cả kỳ | Nhận thêm một phần thưởng theo bảng rương vàng sau khi hoàn thành mọi nhiệm vụ trong kỳ |

Cửa hàng đổi 20 kim cương lấy 1 tim, 60 lấy đầy tim, hoặc 100 lấy một băng streak (tối đa 2 băng). Nếu bỏ lỡ đúng một ngày, hệ thống tự dùng một băng để giữ streak. Migration của progress-service bổ sung bảng/cột và seed nhiệm vụ idempotent trên volume MySQL hiện có; không cần xóa volume.

Swagger UI chạy tại `http://localhost:8080/docs`. Chọn nhóm API trong danh sách, dùng **Authorize** để nhập JWT (không cần tự thêm tiền tố `Bearer`), rồi chọn **Try it out** để gửi request. Đặc tả gộp dạng JSON có tại `http://localhost:8080/docs/openapi.json`.

Các API nội bộ của progress service không đi qua gateway; learning service xác thực chúng bằng `INTERNAL_SERVICE_TOKEN`. Chi tiết quyền, body và response nằm trong [docs/api.md](docs/api.md). Cấu trúc bảng và quan hệ nằm trong [docs/erd.md](docs/erd.md).

## Test bằng Postman

1. Import [Postman collection](postman/english-learning.postman_collection.json) và environment [local](postman/local.postman_environment.json).
2. Chọn environment `English Learning - Local`; kiểm tra `baseUrl` là `http://localhost:8080`.
3. Collection không lưu mật khẩu. Truyền email admin và mật khẩu admin cùng mật khẩu mới dùng cho learner tạm qua biến môi trường khi chạy Newman:

   ```powershell
   npx newman run postman/english-learning.postman_collection.json `
     --environment postman/local.postman_environment.json `
     --env-var "adminEmail=$env:ADMIN_EMAIL" `
     --env-var "adminPassword=$env:ADMIN_PASSWORD" `
     --env-var "learnerPassword=$env:POSTMAN_LEARNER_PASSWORD"
   ```

4. Collection chạy theo thứ tự Gateway, Auth, Users, Courses, Units, Lessons, Questions, Learning, Progress, Achievements, Kiểm tra lỗi. Learner và các tài nguyên cần sửa/xóa được tạo riêng cho lượt chạy; các ID chỉ được lưu từ response tạo thành công. Nhiệm vụ seed chỉ được đọc/kiểm tra từ chối nhận khi chưa hoàn tất; nhiệm vụ quản trị kiểm thử được tạo riêng rồi xóa. Folder dọn dữ liệu xóa lựa chọn, câu hỏi, bài học, unit, khóa học, nhiệm vụ/thành tựu và tài khoản tạm. Dữ liệu seed không bị sửa hoặc xóa.
5. Có thể chạy toàn bộ collection bằng Newman hoặc Collection Runner; collection tự dọn dữ liệu để có thể chạy lại. Nếu lượt chạy bị ngắt đột ngột trước bước dọn, chỉ dữ liệu Newman tạo có thể còn lại, seed vẫn nguyên vẹn.

Folder **Kiểm tra lỗi** xác nhận 401, 403, email trùng và mật khẩu sai. Các truy vấn tìm kiếm dùng `search` trên dữ liệu do collection tạo. Rate limit là 10 lần đăng nhập và 5 lần đăng ký mỗi 15 phút cho cùng địa chỉ IP; một lượt collection dùng 3 lần đăng nhập và 2 lần đăng ký. Không chạy quá 2 lượt trong cùng cửa sổ 15 phút; nếu nhận 429, chờ hết cửa sổ giới hạn rồi chạy lại.

## Ứng dụng mobile

Hướng dẫn cài đặt Expo, chạy `npx expo start` và cấu hình `EXPO_PUBLIC_API_URL` (dùng IP máy tính khi kiểm thử trên điện thoại thật) nằm trong [mobile-app/README.md](mobile-app/README.md).
