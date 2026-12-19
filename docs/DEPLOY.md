# Triển khai miễn phí

1. Cài Docker Desktop, Git và [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/). Tạo `.env` từ `.env.example`, thay tất cả thông tin mặc định, rồi cấu hình Git remote `origin`. Quick tunnel công khai API của bạn.
2. Trong `mobile-app/.env`, đặt `EXPO_PUBLIC_CONFIG_URL` thành URL raw GitHub của `public-config/config.json` (theo mẫu trong `.env.example`). Chạy `scripts/start-public.ps1`; script khởi động Docker, mở quick tunnel và commit/push URL API mới. Tunnel chỉ hoạt động khi script còn chạy.
3. Build APK thử nghiệm bằng `npx eas build -p android --profile preview`. Đặt cùng `EXPO_PUBLIC_CONFIG_URL` trong môi trường build của EAS. `EXPO_PUBLIC_API_URL` là địa chỉ dự phòng nếu file cấu hình không truy cập được.
4. Build web bằng `cd mobile-app; npm run build:web`; tải nội dung thư mục `dist` lên Cloudflare Pages. Cấu hình `CORS_ORIGINS` cho domain Pages nếu không dùng `*`.
5. Đăng APK đã build lên GitHub Releases để người học tải về.
