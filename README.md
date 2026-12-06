# Mô hình bãi đỗ xe 6 chỗ

Dự án gồm 8 cảm biến, một servo điều khiển barie chung và OLED SSD1306 I²C 128×64.

- [Bản FPGA Cyclone IV](parking_fpga/README.md) có mã Verilog, dự án Quartus, bảng chân, hướng dẫn nạp và testbench.
- [Bản ESP32 DevKit/WROOM-32](esp_32/README.md) có sketch Arduino, cấu hình PlatformIO và hướng dẫn đấu dây.
- [Mô hình lắp ráp 3D](parking_fpga/mo-hinh-3d.html) mở bằng trình duyệt sau khi tải repo về máy.
- [Bàn thử cảm biến](parking_fpga/ban-thuc-hanh.html) cho phép thử logic tương tác.

Hai phiên bản đã được kiểm tra biên dịch. Logic FPGA đã mô phỏng bằng ModelSim, logic ESP32 đã chạy bài kiểm tra C++ trên máy. Chưa xác nhận hoạt động trên bộ linh kiện thật. Đối chiếu đúng board, chân, điện áp và màn hình trước khi nạp.
