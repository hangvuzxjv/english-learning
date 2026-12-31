# API Reference

Base URL: `http://localhost:8080`. Tất cả response đều dùng envelope `{ "success": boolean, "data": any, "message": string }`. Request có body dùng `Content-Type: application/json`. API cần đăng nhập dùng `Authorization: Bearer <accessToken>`. Access token có hạn một ngày.

Trong các bảng, cột **Response mẫu (`data`)** minh họa phần `data`; response thật luôn được bọc trong envelope. ID ví dụ là số nguyên.

## Swagger UI

Mở [http://localhost:8080/docs](http://localhost:8080/docs) khi Docker Compose đang chạy. Dùng danh sách chọn để chuyển giữa Auth, Courses, Learning và Progress; nhấn **Authorize** và nhập JWT access token để thử endpoint cần đăng nhập, sau đó chọn **Try it out**. Không cần thêm tiền tố `Bearer` trong ô Authorize. Đặc tả OpenAPI đã gộp có tại [http://localhost:8080/docs/openapi.json](http://localhost:8080/docs/openapi.json); các file YAML riêng nằm trong `docs/openapi/`. Tài liệu không bao gồm endpoint `/internal`.

## Health

| Method | Đường dẫn | Quyền | Body | Response mẫu (`data`) |
|---|---|---|---|---|
| GET | `/health` | Công khai, gateway | Không | `{"status":"OK"}` |
| GET | `/api/auth/health` | Công khai | Không | `{"status":"OK"}` |
| GET | `/api/courses/health` | Công khai | Không | `{"status":"OK"}` |
| GET | `/api/learning/health` | Công khai | Không | `{"status":"OK"}` |
| GET | `/api/progress/health` | Công khai | Không | `{"status":"OK"}` |

Ví dụ đầy đủ: `{"success":true,"data":{"status":"OK"},"message":"OK"}`.

## Auth và người dùng

Đăng ký giới hạn 5 request/15 phút/IP; đăng nhập giới hạn 10 request/15 phút/IP. Mật khẩu dài 8-72 byte. Email được chuẩn hóa chữ thường; role mặc định là `learner`. Tài khoản bị khóa không đăng nhập được (403); token đang còn hạn cũng bị từ chối khi gọi `/me`.

| Method | Đường dẫn | Quyền | Body / query | Response mẫu (`data`) |
|---|---|---|---|---|
| POST | `/api/auth/register` | Công khai | `{"email":"mai@example.com","password":"SecurePass1!","name":"Mai"}` | `{"user":{"id":12,"email":"mai@example.com","name":"Mai","avatar":null,"role":"learner"}}` (201) |
| POST | `/api/auth/login` | Công khai | `{"email":"admin@example.com","password":"change-me-admin-password"}` | `{"accessToken":"<JWT>","user":{"id":1,"email":"admin@example.com","name":"Administrator","avatar":null,"role":"admin"}}` |
| GET | `/api/auth/me` | Learner hoặc admin | Không | `{"user":{"id":12,"email":"mai@example.com","name":"Mai","avatar":null,"role":"learner"}}` |
| PUT | `/api/auth/me` | Learner hoặc admin | Một hoặc cả hai: `{"name":"Mai Nguyen","avatar":"https://example.com/avatar.png"}`; avatar có thể `null` | `{"user":{"id":12,"name":"Mai Nguyen","avatar":"https://example.com/avatar.png","role":"learner"}}` |
| PUT | `/api/auth/change-password` | Learner hoặc admin | `{"oldPassword":"SecurePass1!","newPassword":"NewSecurePass2!"}` | `null` |
| GET | `/api/auth/users?page=1&limit=20&search=mai` | Admin | Query tùy chọn: page, limit (1-100), search | `{"users":[{"id":12,"email":"mai@example.com","name":"Mai","role":"learner","is_active":true,"xp":120,"gems":25,"hearts":4,"streak":3,"streak_freezes":1}],"pagination":{"page":1,"limit":20,"total":1,"totalPages":1}}` |
| PUT | `/api/auth/users/:id/role` | Admin | `{"role":"admin"}` hoặc `{"role":"learner"}` | `{"user":{"id":12,"email":"mai@example.com","role":"admin"}}` |
| PUT | `/api/auth/users/:id/status` | Admin | `{"is_active":false}` khóa hoặc `{"is_active":true}` mở khóa. Không thể khóa chính mình hoặc admin khác. | `{"user":{"id":12,"email":"mai@example.com","role":"learner","is_active":false}}` |
| DELETE | `/api/auth/users/:id` | Admin | Không | `{"id":"12"}` |

Ví dụ user trả về có thể bao gồm thêm `createdAt` và `updatedAt`.

## Courses, units và lessons

Danh sách và chi tiết khóa học/unit/bài học chỉ trả nội dung published theo mặc định. Các endpoint danh sách nhận `search` tối đa 100 ký tự; admin có thể truyền `include_unpublished=true`. Unit có thể lọc bằng `course_id`, bài học bằng `unit_id`.

| Method | Đường dẫn | Quyền | Body / query | Response mẫu (`data`) |
|---|---|---|---|---|
| GET | `/api/courses?search=tiếng%20anh` | Công khai; token admin tùy chọn | Tùy chọn `search`, `include_unpublished=true` hoặc `false` (admin mới được dùng true) | `[{"id":1,"title":"Tiếng Anh cơ bản","language_code":"en","is_published":1}]` |
| GET | `/api/courses/:id` | Công khai; nội dung unpublished chỉ admin | Không | `{"id":1,"title":"Tiếng Anh cơ bản","units":[{"id":1,"title":"Chào hỏi","lessons":[{"id":1,"title":"Chào hỏi cơ bản","order_index":1,"is_published":1}]}]}` |
| POST | `/api/courses` | Admin | `{"title":"Tiếng Anh cơ bản","language_code":"en","description":"Khóa A1-A2","order_index":1,"is_published":true}` | `{"id":1,"title":"Tiếng Anh cơ bản","language_code":"en","is_published":1}` (201) |
| PUT | `/api/courses/:id` | Admin | Một hoặc nhiều trường trong body tạo khóa | `{"id":1,"title":"Tiếng Anh cơ bản","is_published":1}` |
| DELETE | `/api/courses/:id` | Admin | Không | `{"id":"1"}` |
| GET | `/api/courses/units?course_id=1&search=chào` | Công khai; token admin tùy chọn | Lọc tùy chọn theo course, tiêu đề và `include_unpublished` | `[{"id":1,"course_id":1,"title":"Chào hỏi","order_index":1,"is_published":1}]` |
| GET | `/api/courses/units/:unitId` | Công khai; nội dung unpublished chỉ admin | Không | `{"id":1,"course_id":1,"title":"Chào hỏi","lessons":[{"id":1,"title":"Chào hỏi cơ bản"}]}` |
| POST | `/api/courses/:id/units` | Admin | `{"title":"Chào hỏi","order_index":1,"is_published":true}` | `{"id":1,"course_id":1,"title":"Chào hỏi","order_index":1,"is_published":1}` (201) |
| PUT | `/api/courses/units/:unitId` | Admin | Một hoặc nhiều trường: `title`, `order_index`, `is_published` | `{"id":1,"title":"Chào hỏi","order_index":1,"is_published":1}` |
| DELETE | `/api/courses/units/:unitId` | Admin | Không | `{"id":"1"}` |
| GET | `/api/courses/lessons?unit_id=1&search=chào` | Công khai; token admin tùy chọn | Lọc tùy chọn theo unit, tiêu đề và `include_unpublished` | `[{"id":1,"unit_id":1,"title":"Chào hỏi cơ bản","order_index":1,"is_published":1}]` |
| GET | `/api/courses/lessons/:lessonId` | Công khai; nội dung unpublished chỉ admin | Không | `{"id":1,"unit_id":1,"title":"Xin chào","order_index":1,"is_published":1}` |
| POST | `/api/courses/units/:unitId/lessons` | Admin | `{"title":"Chào hỏi cơ bản","order_index":1,"is_published":true}` | `{"id":1,"unit_id":1,"title":"Chào hỏi cơ bản","order_index":1,"is_published":1}` (201) |
| PUT | `/api/courses/lessons/:lessonId` | Admin | Một hoặc nhiều trường: `title`, `order_index`, `is_published` | `{"id":1,"title":"Chào hỏi cơ bản","is_published":1}` |
| DELETE | `/api/courses/lessons/:lessonId` | Admin | Không | `{"id":"1"}` |

Trong request tạo khóa, `title` và `language_code` bắt buộc. Unit/lesson cần `title`. `order_index` mặc định 0, `is_published` mặc định false khi tạo; các trường update là partial. Thứ tự trả về là `order_index`, sau đó ID.

## Learning và quản lý câu hỏi

Learner chỉ nhận lựa chọn hoặc các cặp matching đã xáo trộn, không nhận đáp án đúng khi lấy câu hỏi. Khi nộp bài, `answer` là ID lựa chọn cho `multiple_choice`, chuỗi cho `fill_blank`/`listening`, hoặc mảng `{left,right}` cho `matching`.

| Method | Đường dẫn | Quyền | Body / query | Response mẫu (`data`) |
|---|---|---|---|---|
| GET | `/api/learning/lessons/:lessonId/questions` | Learner hoặc admin | Không | `{"lesson_id":"1","questions":[{"question_id":1,"type":"multiple_choice","question_text":"...","audio_text":null,"options":[{"id":2,"text":"Xin chào"}]}]}` |
| POST | `/api/learning/lessons/:lessonId/submit` | Learner hoặc admin; cần ít nhất 1 tim | `{"answers":[{"question_id":1,"answer":2},{"question_id":2,"answer":"Hello"},{"question_id":3,"answer":[{"left":"Hello","right":"Xin chào"}]}]}` | `{"lesson_id":"1","results":[{"question_id":1,"correct":false,"question_text":"Từ Hello nghĩa là gì?","selected_answer":{"id":3,"text":"Tạm biệt"},"correct_answer":{"id":2,"text":"Xin chào"},"explanation":"..."}],"score":0,"correct_count":0,"total_questions":1,"wrong_count":1}` |
| GET | `/api/learning/review?limit=10` | Learner hoặc admin | `limit` tùy chọn, số nguyên 1-50, mặc định 10 | `{"count":2,"questions":[{"question_id":5,"type":"multiple_choice","question_text":"Hello nghĩa là gì?","audio_text":null,"options":[{"id":9,"text":"Xin chào"}]}]}` |
| GET | `/api/learning/review/count` | Learner hoặc admin | Không | `{"count":2}` |
| POST | `/api/learning/review/submit` | Learner hoặc admin; không tốn tim | `{"answers":[{"question_id":5,"answer":9}]}` | `{"lesson_id":"review","results":[{"question_id":5,"correct":false,"question_text":"Hello nghĩa là gì?","selected_answer":{"id":10,"text":"Tạm biệt"},"correct_answer":{"id":9,"text":"Xin chào"},"explanation":"..."}],"score":0,"correct_count":0,"total_questions":1,"wrong_count":1}` |
| GET | `/api/learning/questions?lesson_id=1&search=hello` | Admin | Query `lesson_id` và `search` tùy chọn; tìm trong question_text, explanation, audio_text | `[{"id":1,"lesson_id":1,"question_text":"...","type":"multiple_choice","explanation":"...","audio_text":null,"options":[{"id":2,"option_text":"Xin chào","is_correct":true}]}]` |
| GET | `/api/learning/stats/questions` | Admin | Không | `{"top_wrong_questions":[{"question_id":7,"lesson_id":3,"course_id":1,"question_text":"...","attempts":20,"wrong_count":8,"wrong_rate":40}],"lesson_accuracy":[{"lesson_id":3,"lesson_title":"Chào hỏi","attempts":60,"correct_count":48,"accuracy":80}]}` |
| GET | `/api/learning/questions/:questionId` | Admin | Không | `{"id":1,"lesson_id":1,"question_text":"...","type":"multiple_choice","options":[{"id":2,"option_text":"Xin chào","is_correct":true}]}` |
| POST | `/api/learning/questions` | Admin | `{"lesson_id":1,"question_text":"Từ Hello nghĩa là gì?","type":"multiple_choice","explanation":"Hello nghĩa là xin chào.","order_index":1,"options":[{"option_text":"Xin chào","is_correct":true,"order_index":1},{"option_text":"Tạm biệt","is_correct":false,"order_index":2}]}` | `{"id":1,"lesson_id":1,"question_text":"Từ Hello nghĩa là gì?","type":"multiple_choice","explanation":"Hello nghĩa là xin chào.","options":[{"id":1,"option_text":"Xin chào","is_correct":1}]}` (201) |
| PUT | `/api/learning/questions/:questionId` | Admin | Partial: `lesson_id`, `question_text`, `type`, `explanation`, `audio_text`, `order_index` | `{"id":1,"lesson_id":1,"question_text":"Câu hỏi đã sửa","type":"multiple_choice","options":[]}` |
| DELETE | `/api/learning/questions/:questionId` | Admin | Không | `{"id":"1"}` |
| GET | `/api/learning/questions/:questionId/options` | Admin | Không | `[{"id":2,"question_id":1,"option_text":"Xin chào","is_correct":true,"order_index":1}]` |
| POST | `/api/learning/questions/:questionId/options` | Admin | Câu thường: `{"option_text":"Xin chào","is_correct":true,"order_index":1}`; matching: `{"match_left":"Hello","match_right":"Xin chào","order_index":1}` | `{"id":1,"question_id":1,"option_text":"Xin chào","is_correct":1,"order_index":1}` (201) |
| PUT | `/api/learning/options/:optionId` | Admin | Cùng cấu trúc body như POST option, theo loại câu hỏi | `{"id":1,"question_id":1,"option_text":"Xin chào","is_correct":1,"order_index":1}` |
| DELETE | `/api/learning/options/:optionId` | Admin | Không | `{"id":"2"}` |

Các loại câu hỏi hợp lệ: `multiple_choice`, `fill_blank`, `matching`, `listening`. Câu listening cần `audio_text`. Multiple choice phải có tối thiểu hai lựa chọn và đúng chính xác một lựa chọn; fill/listening cần ít nhất một đáp án đúng; matching cần các cặp trái/phải duy nhất. `explanation` được trả về sau khi chấm.

Nộp bài phải gửi đúng một câu trả lời cho mỗi câu hỏi trong bài. Learning service kiểm tra tim với progress service trước khi chấm; hết tim trả HTTP 403. Sau khi chấm, progress service được thông báo nội bộ; lỗi thông báo được ghi log nhưng không làm mất kết quả chấm.

Mỗi câu trả lời trong bài học và ôn tập được ghi vào `question_attempts` trong cùng transaction với việc cập nhật câu sai/đã giải quyết.

## Progress, leaderboard và achievements

| Method | Đường dẫn | Quyền | Body / query | Response mẫu (`data`) |
|---|---|---|---|---|
| GET | `/api/progress/me` | Learner hoặc admin | Không | `{"name":"Mai","xp":120,"streak":3,"hearts":4,"gems":25,"streak_freezes":1,"level":2,"last_activity_date":"2025-01-02","seconds_until_next_heart":900,"achievements":[{"id":1,"name":"first_lesson","title":"Bước khởi đầu","description":"Hoàn thành bài học đầu tiên","earned_at":"..."}]}` |
| GET | `/api/progress/me/daily` | Learner hoặc admin | Không | `{"goal":20,"xp_today":12,"percent":60,"completed":false,"streak":3}` |
| PUT | `/api/progress/me/goal` | Learner hoặc admin | `{"daily_goal_xp":30}`; chỉ nhận 10, 20, 30 hoặc 50 | `{"goal":30}` |
| GET | `/api/progress/me/activity?month=2026-12` | Learner hoặc admin | Bắt buộc `month` theo `YYYY-MM` | `{"month":"2026-12","activities":[{"date":"2026-12-20","xp_earned":12}],"current_streak":3}` |
| GET | `/api/progress/me/quests?period=weekly` | Learner hoặc admin | `period=weekly` hoặc `monthly` (mặc định weekly) | `{"period":"weekly","period_key":"2026-W53","seconds_remaining":432000,"quests":[{"id":1,"code":"weekly_lessons_5","title":"Học 5 bài","period":"weekly","metric":"lessons_completed","target":5,"progress":2,"chest":"bronze","status":"in_progress"}],"bonus_chest":{"chest":"gold","eligible":false,"status":"in_progress","claimed_at":null}}` |
| POST | `/api/progress/me/quests/:questId/claim?period_key=2026-W53` | Learner hoặc admin | Chỉ cần `period_key`; API tự suy ra tuần `YYYY-Www` hoặc tháng `YYYY-MM` từ nhiệm vụ | `{"quest_id":1,"period":"weekly","period_key":"2026-W53","reward":{"type":"gems","amount":15},"stats":{"gems":40,"xp":120,"hearts":5}}` |
| POST | `/api/progress/me/quests/bonus/claim` | Learner hoặc admin | `{"period":"weekly"}` hoặc `monthly`; hoàn thành mọi nhiệm vụ đang hoạt động, nhận một lần/kỳ | `{"period":"weekly","period_key":"2026-W53","reward":{"type":"xp","amount":75},"stats":{"xp":195,"gems":40}}` |
| GET | `/api/progress/shop` | Learner hoặc admin | Không | `{"gems":40,"items":[{"code":"heart","title":"Thêm 1 trái tim","cost_gems":20,"available":true},{"code":"heart_full","title":"Đầy tim","cost_gems":60,"available":true},{"code":"streak_freeze","title":"Băng bảo vệ streak","cost_gems":100,"owned":1,"available":true}]}` |
| POST | `/api/progress/shop/buy` | Learner hoặc admin | `{"item_code":"heart"}`; mã hợp lệ: `heart`, `heart_full`, `streak_freeze` | `{"item_code":"heart","cost_gems":20,"stats":{"gems":20,"hearts":5,"streak_freezes":1}}` |
| GET | `/api/progress/me/courses/:courseId` | Learner hoặc admin | Không | `{"course":{"id":1,"title":"Tiếng Anh cơ bản"},"units":[{"id":1,"title":"Chào hỏi","lessons":[{"id":1,"is_completed":true,"score":80,"attempt_count":1,"is_unlocked":true}]}],"progress":{"completed_lessons":1,"total_lessons":18,"progress_percent":6}}` |
| GET | `/api/progress/leaderboard?period=week` | Learner hoặc admin | `period=week` hoặc `all`, mặc định `all` | `{"period":"week","top":[{"id":12,"name":"Mai","avatar":null,"xp":30,"rank":1}],"current_user":{"id":"12","xp":30,"rank":1}}` |
| POST | `/api/progress/me/hearts/refill` | Learner hoặc admin | Không hoặc `{"method":"wait"}`; đổi XP: `{"method":"xp"}` | `{"stats":{"xp":70,"streak":3,"hearts":5,"level":1,"seconds_until_next_heart":0},"xp_spent":50}` |
| GET | `/api/progress/stats` | Admin | Không | `{"total_users":6,"completed_lessons":3,"active_users_7_days":5,"total_xp":725,"gems_distributed":140,"lesson_completion_rate":75,"chests_opened_7_days":4,"recent_activity":[{"type":"lesson_completed","user_id":12,"user_name":"Mai","summary":"hoàn thành bài Xin chào","occurred_at":"..."}]}` |
| GET | `/api/progress/stats/timeseries?days=14` | Admin | `days` tùy chọn, số nguyên 1-90, mặc định 14 | `[{"date":"2025-01-02","new_users":2,"completed_lessons":4,"active_users":3}]` |
| GET | `/api/progress/users/:id/overview` | Admin | ID học viên | `{"user":{"id":12,"name":"Mai","email":"mai@example.com","is_active":true},"stats":{"xp":240,"gems":35,"hearts":4,"streak":3,"streak_freezes":1},"achievements":[],"units":[{"unit_id":2,"unit_title":"Chào hỏi","lessons_total":3,"lessons_completed":2}],"activity":[{"date":"2026-12-30","xp_earned":20,"lessons_completed":1}],"quests":[]}` |
| POST | `/api/progress/users/:id/grant` | Admin | `{"xp":100,"gems":20,"hearts":1}`; mỗi trường tùy chọn, số nguyên 0-1000, cần ít nhất một số dương | `{"user_id":"12","granted":{"xp":100,"gems":20,"hearts":1},"stats":{"xp":340,"gems":55,"hearts":5}}` |
| GET | `/api/progress/achievements?search=bài%20học` | Admin | `search` tùy chọn, tối đa 100 ký tự; tìm theo name/title/description | `[{"id":1,"name":"first_lesson","title":"Bước khởi đầu","description":"Hoàn thành bài học đầu tiên"}]` |
| GET | `/api/progress/achievements/:achievementId` | Admin | Không | `{"id":1,"name":"first_lesson","title":"Bước khởi đầu","description":"Hoàn thành bài học đầu tiên"}` |
| POST | `/api/progress/achievements` | Admin | `{"name":"new_achievement","title":"Thành tựu mới","description":"Mô tả thành tích"}` (`title` tùy chọn) | `{"id":9,"name":"new_achievement","title":"Thành tựu mới","description":"Mô tả thành tích"}` (201) |
| PUT | `/api/progress/achievements/:achievementId` | Admin | Một hoặc nhiều trường: `name`, `title`, `description` | `{"id":9,"name":"new_achievement","title":"Thành tựu mới","description":"Mô tả mới"}` |
| DELETE | `/api/progress/achievements/:achievementId` | Admin | Không | `{"id":"9"}` |
| GET | `/api/progress/quests?search=tuần` | Admin | Tùy chọn; tìm theo code/title/description (tối đa 100 ký tự) | `[{"id":1,"code":"weekly_lessons_5","title":"Học 5 bài","period":"weekly","metric":"lessons_completed","target":5,"chest":"bronze","is_active":true}]` |
| POST | `/api/progress/quests` | Admin | `{"code":"weekly_lessons_5","title":"Học 5 bài","description":"Hoàn thành 5 bài học trong tuần này.","period":"weekly","metric":"lessons_completed","target":5,"chest":"bronze","is_active":true}` | Quest vừa tạo (201) |
| PUT | `/api/progress/quests/:questId` | Admin | Một hoặc nhiều trường quest: `code`, `title`, `description`, `period`, `metric`, `target`, `chest`, `is_active` | Quest đã cập nhật |
| DELETE | `/api/progress/quests/:questId` | Admin | Không | `{"id":"9"}` |

Tim tối đa là 5 và hồi một tim mỗi 30 phút. `method: "wait"` tính và trả tim đã hồi; `method: "xp"` đổi 50 XP lấy một tim. Hết tim hoặc không đủ XP trả HTTP 409. Tiến độ mở khóa theo thứ tự bài: bài kế tiếp mở khi bài ngay trước đã hoàn thành.

Tuần quest là tuần ISO bắt đầu thứ Hai (`YYYY-Www`); tháng dùng `YYYY-MM`. Thời gian kỳ tính theo `Asia/Ho_Chi_Minh`. Nhận quà hai lần trả `409`; mua khi không đủ kim cương hoặc mua vật phẩm không còn khả dụng trả `400` với thông báo tiếng Việt. Rương đồng trao 10-20 gem hoặc XP; bạc trao 25-50 gem/XP hoặc 1 tim; vàng trao 60-100 gem/XP, tối đa 3 tim hoặc 1 băng streak. Rương thưởng cả kỳ là vàng và chỉ nhận một lần sau khi hoàn tất toàn bộ nhiệm vụ.

`active_users` trong timeseries là số người dùng duy nhất hoàn thành ít nhất một bài học trong ngày đó; hệ thống hiện chưa lưu nhật ký sự kiện hoạt động chi tiết theo ngày.

## API nội bộ (không qua gateway)

Chỉ service trong mạng Docker được phép gọi các endpoint này. Gửi header `x-internal-token: <INTERNAL_SERVICE_TOKEN>`.

| Method | Đường dẫn trực tiếp | Gọi bởi | Body / query | Response mẫu (`data`) |
|---|---|---|---|---|
| POST | `http://progress-service:3004/internal/lesson-completed` | Learning service | `{"user_id":12,"lesson_id":1,"score":80,"wrong_count":2}` | `{"user_id":"12","lesson_id":"1","progress":{"score":80,"attempt_count":1,"is_completed":true},"stats":{"xp":10,"streak":1,"hearts":3,"level":1},"xp_earned":10,"new_achievements":[]}` |
| POST | `http://progress-service:3004/internal/review-completed` | Learning service | `{"user_id":12,"correct_count":4}` | `{"user_id":"12","stats":{"xp":128,"streak":3,"level":2},"xp_earned":8}` |
| GET | `http://progress-service:3004/internal/hearts/:userId` | Learning service | Không | `{"user_id":"12","hearts":5,"seconds_until_next_heart":0}` |

`user_daily_activity` lưu XP và số bài học mới hoàn thành theo ngày; hoàn thành ôn tập cũng cập nhật XP/ngày học và streak. Câu sai được lưu riêng theo người dùng; trả lời đúng trong bài học hoặc ôn tập sẽ đánh dấu câu đó đã giải quyết.

## Lỗi và mã HTTP

Lỗi được trả cùng envelope, ví dụ `{"success":false,"data":null,"message":"Invalid email or password"}`. Các mã phổ biến: `400` dữ liệu không hợp lệ, `401` token/đăng nhập không hợp lệ, `403` thiếu quyền hoặc hết tim, `404` không tìm thấy, `409` xung đột hoặc không đủ điều kiện hồi tim, `429` vượt giới hạn đăng nhập/đăng ký, `500` lỗi server, `502` upstream không sẵn sàng.
