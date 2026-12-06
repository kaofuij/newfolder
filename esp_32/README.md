# Bãi đỗ xe ESP32

Dự án dùng ESP32 DevKit với module ESP32-WROOM-32, 8 cảm biến đầu ra số, một servo và OLED SSD1306 I²C 128×64. Bản đồ chân dành cho ESP32 nguyên bản. Với ESP32-C3, S2 hoặc S3 cần chọn đúng board và đổi chân trước khi nạp.

## Chức năng và nguyên lý

Sáu cảm biến tại các vị trí quyết định số chỗ trống. Mỗi đầu vào có bộ lọc độc lập, chỉ nhận thay đổi sau 20 ms ổn định. Cảm biến phía vào mở barie khi còn chỗ. Cảm biến phía ra luôn yêu cầu mở, kể cả khi bãi đầy. Barie tiếp tục mở khi điều kiện yêu cầu còn đúng và đóng sau khoảng 3 giây khi hết yêu cầu.

PWM servo được phần cứng LEDC phát ở 50 Hz. Xung mặc định 1000 µs khi đóng, 2000 µs khi mở. Hiệu chỉnh hai hằng số trong sketch theo servo và cơ cấu thật. OLED hiển thị FREE, số chỗ trống và sáu ô bên dưới số 1–6. Ô đặc báo có xe. Màn hình được làm mới khoảng 4 lần/giây. Khi không phản hồi I²C, code thử kết nối lại mỗi 2 giây. Serial Monitor hiển thị số chỗ, cửa, cảm biến cổng và trạng thái OLED mỗi giây.

Đây là mô hình cho từng xe đi lần lượt. Hai cảm biến hai phía barie cần đặt sao cho nhận đúng phía vào/ra. Chưa có hệ thống phát hiện vật cản toàn vùng đóng barie.

## Bảng đấu dây

Tên chân là GPIO được in trên board, không phải số thứ tự lỗ.

| Linh kiện | GPIO ESP32 |
|---|---:|
| DO cảm biến vị trí 1 | 13 |
| DO cảm biến vị trí 2 | 14 |
| DO cảm biến vị trí 3 | 18 |
| DO cảm biến vị trí 4 | 19 |
| DO cảm biến vị trí 5 | 23 |
| DO cảm biến vị trí 6 | 25 |
| DO cảm biến phía vào | 26 |
| DO cảm biến phía ra | 27 |
| Servo SIG | 32 |
| OLED SDA | 21 |
| OLED SCL | 22 |

- Cấp nguồn ESP32 qua USB. Với cảm biến hỗ trợ nguồn 3,3 V, nối VCC vào nguồn 3,3 V đủ dòng theo tổng tải. Code mặc định phát hiện xe khi DO = 0, cấu hình INPUT_PULLUP. Khi thử kênh chưa nối, điện trở kéo lên giữ mức trống. Đo DO của module trước khi đưa vào GPIO. Nếu module phát tín hiệu 5 V thì cần chuyển mức.
- OLED hỗ trợ 3,3 V nối VCC → 3V3, GND → GND. SDA và SCL cần kéo lên 3,3 V, có thể đã có trên module. Mặc định địa chỉ 7 bit 0x3C, đổi OLED_ADDRESS nếu màn dùng 0x3D. Màn SH1106 cần driver khác.
- Servo 5 V dùng nguồn 5 V riêng đủ dòng. Nối GND nguồn servo, GND servo và GND ESP32 chung nhau. Dây V+ servo nối cực dương nguồn riêng, SIG nối GPIO32. Để đường dương nguồn servo riêng với nguồn USB. Kiểm tra servo nhận được mức tín hiệu 3,3 V.
- Đấu nguồn theo chữ trên module vì thứ tự chân có thể khác nhau. Thử servo khi tháo tay chắn, xác định hành trình rồi mới gắn.
- Các chân đã chọn tránh các chân flash và chân strap khởi động của ESP32-WROOM-32. Board thật cần có đủ các GPIO trong bảng.

## Nạp bằng Arduino IDE

1. Mở Preferences của Arduino IDE, thêm URL Boards Manager chính thức ở dưới. Mở Boards Manager, cài **esp32 by Espressif Systems**.
2. Mở tệp **esp_32.ino** ngay trong thư mục esp_32. Giữ parking_logic.h cùng thư mục.
3. Chọn board **ESP32 Dev Module** cho DevKit WROOM-32 thông dụng, chọn đúng cổng COM. Chọn Upload Speed 115200 khi cần tăng độ ổn định kết nối.
4. Bấm Verify để biên dịch rồi Upload để nạp. Nếu dừng ở Connecting, giữ BOOT trong khi bắt đầu kết nối rồi thả sau khi bắt đầu ghi, làm theo quy trình của board cụ thể.
5. Mở Serial Monitor ở **115200 baud**. Khi reset, servo về vị trí đóng, code bắt đầu đọc cảm biến và thử OLED sau khoảng 100 ms.

```text
https://espressif.github.io/arduino-esp32/package_esp32_index.json
```

Sketch chỉ dùng Arduino.h, Wire.h và LEDC thuộc core. Không cần cài thêm thư viện servo hoặc OLED. Nhánh tương thích core Arduino-ESP32 2.x dùng ledcSetup/ledcAttachPin. Nhánh 3.x dùng ledcAttach. Cấu hình PlatformIO đi kèm cố định platform để tái lập bản build.

## Nạp bằng PlatformIO

Mở thư mục esp_32 bằng PlatformIO trong VS Code, chọn Build rồi Upload. PlatformIO tự tải ESP32 Arduino framework theo platformio.ini. Có thể chạy từ thư mục này:

```powershell
pio run
pio run --target upload
pio device monitor --baud 115200
```

Nếu nhiều board đang cắm, thêm upload_port và monitor_port tương ứng COM của ESP32 vào platformio.ini. Firmware nằm trong .pio/build/esp32dev sau khi build. Lệnh Upload tự ghi đúng bootloader, partition và firmware.

## Thử trước khi demo

1. Sáu cảm biến trống, OLED phải hiện FREE: 6 và sáu ô rỗng.
2. Che cảm biến thứ ba, số còn 5, ô thứ ba tô đặc.
3. Che phía vào khi còn chỗ, barie mở. Bỏ che và chờ khoảng 3 giây, barie đóng.
4. Che hết sáu ô, chờ barie đóng rồi kích phía vào, barie vẫn đóng.
5. Khi bãi đầy, kích phía ra, barie mở. Bỏ che một ô, số tăng lên 1.
6. Kiểm tra Serial Monitor khi màn không lên. Xác nhận địa chỉ I²C, nguồn, dây SDA/SCL và đúng SSD1306 128×64.

## Cấu trúc và kiểm tra

- esp_32.ino ghép cảm biến, LEDC, OLED và Serial.
- parking_logic.h chứa bộ lọc và logic bãi xe dùng chung với bài kiểm tra.
- tests/logic_test.cpp kiểm tra 64 tổ hợp vị trí, cửa vào khi đầy, ưu tiên phía ra, giữ mở, xung nhiễu và tràn bộ đếm millis.
- platformio.ini cấu hình esp32dev / espressif32 6.10.0.

Bài kiểm tra logic chạy độc lập bằng trình biên dịch C++11. Nó kiểm tra phần ra quyết định. Giao tiếp điện, chất lượng nguồn, góc servo và màn hình cần thử trên linh kiện thật. Xem BUILD_STATUS.txt để biết bản firmware đã được kiểm tra biên dịch đến đâu.

## ESP32 và FPGA trong dự án này

ESP32 thuận tiện để hoàn thành demo nhanh vì có core quản lý I²C, USB upload và phần cứng PWM dễ gọi qua API. Độ trễ đọc cảm biến khoảng 20 ms do bộ lọc đã chọn. FPGA vẫn đáp ứng tốt và phù hợp nội dung mạch số. Theo yêu cầu môn học bạn đã nêu, bản nộp cuối vẫn cần FPGA.

## Tài liệu gốc

- [Cài Arduino-ESP32](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html).
- [LEDC PWM](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ledc.html).
- [Wire I²C](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/i2c.html).

