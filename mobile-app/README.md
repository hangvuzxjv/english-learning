# English Learning Mobile

Ứng dụng Expo React Native dùng TypeScript, gọi các API qua gateway ở cổng 8080.

## Cài đặt và chạy

```bash
cd mobile-app
npm install
npx expo start
```

Mở ứng dụng bằng Expo Go hoặc simulator/emulator. Các lệnh tiện ích:

```bash
npm run android
npm run ios
npm run typecheck
```

## Cấu hình gateway

Tạo file `mobile-app/.env` và đặt `EXPO_PUBLIC_API_URL` thành địa chỉ máy đang chạy gateway:

```env
EXPO_PUBLIC_API_URL=http://localhost:8080
```

- Android Emulator: thường dùng `http://10.0.2.2:8080`.
- iOS Simulator: dùng `http://localhost:8080`.
- Điện thoại thật: dùng IP LAN của máy tính, ví dụ `http://192.168.1.25:8080`. Điện thoại và máy tính cần cùng mạng Wi-Fi; cho phép kết nối tới cổng 8080 qua firewall nếu cần.

Sau khi đổi `.env`, khởi động lại Expo để nạp cấu hình mới:

```bash
npx expo start --clear
```

`EXPO_PUBLIC_API_URL` được nhúng vào client khi chạy Expo, vì vậy không đặt secrets hoặc thông tin nhạy cảm trong biến `EXPO_PUBLIC_*`.
