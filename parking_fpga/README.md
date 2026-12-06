# Bãi đỗ xe FPGA • Hướng dẫn lắp và nạp

**Tệp nạp qua JTAG là [output_files/parking.sof](output_files/parking.sof).** Tệp này đã biên dịch cho Cyclone IV E **EP4CE6E22C8**, clock 50 MHz tại chân 24 và reset mức thấp tại chân 88. Khi board và module khớp bảng dưới đây, bạn có thể dùng thẳng tệp SOF. Nếu khác chân, tần số, loại màn hình hoặc mức kích hoạt, chỉnh project và biên dịch lại trước khi nạp. [Ảnh và sơ đồ board tham khảo](https://iot-kmutnb.github.io/blogs/fpga/fpga_ep4ce6_board/).

## 1. Đối chiếu board và nối dây

Ngắt nguồn khi cắm dây. Dùng [mô hình 3D](mo-hinh-3d.html) để xem thứ tự lắp từ đế lên, hoặc [bàn thử](ban-thuc-hanh.html) để tập kịch bản. **Các số dưới đây là số chân của chip FPGA** theo báo cáo [parking.pin](output_files/parking.pin). Trên header hãy tìm vị trí nối tới đúng chân chip theo sơ đồ hoặc nhãn của board thực tế. Không đếm từ lỗ đầu tiên của header.

| Từ | Tín hiệu project | Chân chip |
|---|---|---:|
| Dao động 50 MHz có sẵn trên board | clk | 24 |
| Nút reset có sẵn, nhấn = 0 | reset_n | 88 |
| DO cảm biến vị trí 1 / 2 / 3 | slot_sensor[0] / [1] / [2] | 38 / 39 / 42 |
| DO cảm biến vị trí 4 / 5 / 6 | slot_sensor[3] / [4] / [5] | 43 / 44 / 46 |
| DO cảm biến phía vào | entry_sensor | 49 |
| DO cảm biến phía ra | exit_sensor | 50 |
| SIG của servo | servo_pwm | 51 |
| SCL của OLED | oled_scl | 52 |
| SDA của OLED | oled_sda | 53 |

- **FPGA và cảm biến.** Xác nhận VCCIO của bank 3 là 3,3 V trước khi nối 11 GPIO ngoại vi. SOF dùng chuẩn 3.3-V LVCMOS. Cấp nguồn cho từng cảm biến theo thông số module. Đo DO so với GND khi che và khi bỏ vật cản. Bản này cần DO khoảng 0 V khi phát hiện và khoảng 3,3 V khi trống. DO kéo lên 5 V cần chuyển mức. Đấu đủ đầu vào hoặc giữ các kênh chưa thử ở mức nghỉ bằng điện trở kéo lên 3,3 V, chẳng hạn 10 kΩ.
- **OLED.** Dùng SSD1306 I²C 128×64, địa chỉ **7 bit 0x3C**, module có mạch reset lúc cấp nguồn. Đấu GND, VCC theo nhãn của màn hình. Với module hỗ trợ 3,3 V, cấp 3,3 V và kiểm tra cả SCL lẫn SDA được kéo lên 3,3 V. Nếu chưa có điện trở trên module, có thể bắt đầu bằng 4,7 kΩ mỗi đường cho dây ngắn.
- **Servo.** Với servo 5 V, đưa V+ đến nguồn 5 V riêng đủ dòng theo thông số servo, nối GND servo và cực âm nguồn đó với GND board. Chỉ nối SIG đến chân 51. Xác nhận servo nhận mức điều khiển 3,3 V. Khi FPGA lấy nguồn qua USB, để riêng đường dương nguồn servo với đường dương USB. Thử không gắn tay chắn trước để xác định chiều và hành trình.

## 2. Nạp bản đã biên dịch

1. Cấp nguồn board. Cắm USB-Blaster vào máy tính và header JTAG của board đúng chiều pin 1. Trên board tham khảo, cổng USB cấp nguồn hoặc giao tiếp serial, còn nạp chương trình dùng USB-Blaster.
2. Mở Quartus → **Tools → Programmer**. Tại **Hardware Setup**, chọn USB-Blaster và đặt **Mode = JTAG**. Nhấn **Auto Detect**. Kiểm tra chuỗi có đúng chip Cyclone IV mục tiêu.
3. Trên dòng chip, dùng **Change File** để chọn `output_files/parking.sof` (hoặc **Add File** nếu danh sách còn trống). Đánh dấu **Program/Configure**, nhấn **Start**. Khi báo **100% Successful**, nhấn rồi thả reset.
4. Để cả sáu ô trống. OLED phải hiện **FREE: 6**, bên dưới có các số **1–6** và sáu ô rỗng. Khi che cảm biến thứ ba, số giảm còn 5 và ô thứ ba được tô đặc. Thử xong mới lắp tay barie.

SOF chạy từ SRAM. Nếu tắt nguồn board, nạp lại SOF theo các bước trên. Muốn board tự khởi động sau khi mất điện cần xác nhận loại flash cấu hình và chế độ boot của board thật trước khi tạo tệp flash phù hợp.

## 3. Nguyên lý và kịch bản demo

`parking_top` ghép năm khối. `sensor_filter` đồng bộ mỗi đầu vào qua hai flip-flop rồi chỉ chấp nhận mức mới khi ổn định khoảng 20 ms. `space_count` tính **6 trừ số cảm biến vị trí đang phát hiện xe**. Xe qua cổng chưa đỗ vào ô sẽ chưa làm giảm số chỗ.

`gate_control` yêu cầu mở khi **ra HOẶC (vào VÀ còn chỗ)**. Trong lúc điều kiện này đúng, bộ đếm thời gian được xóa. Khi điều kiện hết, barie giữ mở thêm 3 giây rồi đóng. `servo_driver` phát một xung mỗi 20 ms, dài 1 ms cho vị trí đóng và 2 ms cho vị trí mở. Góc thực tế phụ thuộc servo. Hai cảm biến hai phía phù hợp mô hình từng xe đi lần lượt.

`oled_display` chờ nguồn ổn định khoảng 100 ms, gửi lệnh khởi tạo, đặt cửa sổ 128×64 rồi ghi nội dung màn hình. Khi trạng thái vị trí đổi, nó vẽ lại số chỗ và các ô. Đường I²C chỉ kéo xuống thấp, điện trở ngoài tạo mức cao. Nếu OLED không ACK, bộ điều khiển dừng giao dịch rồi thử khởi tạo lại. Thiết kế dành cho OLED SSD1306 ghi I²C, không xử lý thiết bị kéo dài xung clock.

| Thử trên bàn | Quan sát |
|---|---|
| Che lối vào khi còn chỗ, sau đó bỏ che | Barie mở, giữ khoảng 3 giây rồi đóng |
| Che hết 6 cảm biến vị trí, đợi barie đóng rồi kích lối vào | FREE: 0, sáu ô đặc, barie đóng |
| Giữ nguyên bãi đầy và che lối ra | Barie mở |
| Bỏ che lối ra và một vị trí | FREE: 1, đúng ô chuyển rỗng, barie đóng sau thời gian giữ |

## 4. Nếu cần sửa và biên dịch lại

Mở `parking.qpf`. Top-level là `parking_top` trong `parking.v`. Các khối logic ở `bdf_symbols/`, bộ hiển thị ở `oled.v`. Trong **Assignments → Pin Planner** sửa chân theo đúng board. Với cảm biến phát hiện mức cao đổi `SENSOR_ACTIVE_LOW` thành 0. Nếu màn hình SSD1306 có địa chỉ 0x3D, đổi `OLED_ADDRESS` trong `parking.v`. Nếu đổi clock, sửa cả `CLK_HZ` và chu kỳ trong `parking.sdc`. Chạy **Processing → Start Compilation**, xem Fitter Pin-Out và dùng SOF mới tạo.

Trong PowerShell, từ thư mục chứa QPF, lệnh tương đương trên máy đã dùng để build là:

```powershell
& 'D:/quartus/quartus/bin64/quartus_sh.exe' --flow compile parking
```

## 5. Kết quả kiểm tra và cách tìm lỗi

- Quartus II 13.0.1 SP1 Web Edition đã hoàn tất full compilation cho EP4CE6E22C8, **0 lỗi**, 793/6272 logic elements, 13 chân. Các chân trong bảng được đối chiếu với pin-out sau Fitter. Báo cáo còn cảnh báo, gồm khả năng cấp phép tính năng phụ và I/O. Slack clock nội bộ 50 MHz dương ở các góc báo cáo. Thời gian trễ trên dây và tải ngoài board chưa được đo hoặc ràng buộc đầy đủ.
- ModelSim-Altera 10.1d đã chạy **tb_parking** cho 64 tổ hợp ô đỗ, xung nhiễu ngắn, vào khi còn chỗ, từ chối vào khi đầy, cho ra khi đầy, giữ mở và hai độ rộng PWM. **tb_oled** kiểm tra tín hiệu thực trên SCL/SDA với pull-up, thiết bị giả lập NACK rồi ACK, lệnh khởi tạo, hai khung dữ liệu và byte ảnh cho chữ, số, ô trống và ô có xe.
- Để chạy lại, mở ModelSim ở thư mục project và nhập các lệnh sau vào Transcript. Mỗi bài phải in dòng PASS tương ứng.

```tcl
vlib work
vlog -sv parking.v oled.v bdf_symbols/sensor_filter.v bdf_symbols/space_count.v bdf_symbols/gate_control.v bdf_symbols/servo_driver.v tb_parking.v tb_oled.v
vsim work.tb_parking
run -all
quit -sim
vsim work.tb_oled
run -all
```

| Triệu chứng | Kiểm tra đầu tiên |
|---|---|
| Programmer không thấy chip | Nguồn board, driver USB-Blaster, chiều đầu JTAG, Hardware Setup |
| Nạp đạt 100% nhưng toàn bộ đứng yên | Đúng phiên bản board, chân clock 24 có 50 MHz, reset 88 ở mức cao sau khi thả |
| OLED tối | Loại màn hình, địa chỉ 7 bit, thứ tự SDA/SCL, nguồn, mass và điện trở kéo lên |
| FREE sai hoặc dao động | Đo DO từng kênh, cực tính, vị trí cảm biến, đầu vào chưa nối |
| Servo rung hoặc board reset khi mở | Nguồn servo, dòng tải, mass chung, tay chắn bị kẹt và mức SIG |

**Giới hạn xác nhận:** đã biên dịch và mô phỏng RTL. Chưa nạp hoặc thử điện trên bộ linh kiện của bạn. Lần nạp đầu cần đối chiếu board, jumper và module với mục 1.
