module parking_top #(
    parameter CLK_HZ = 50000000,
    parameter SENSOR_ACTIVE_LOW = 1,
    parameter HOLD_SECONDS = 3,
    parameter [6:0] OLED_ADDRESS = 7'h3c
)(
    input wire clk, reset_n,
    input wire [5:0] slot_sensor,
    input wire entry_sensor, exit_sensor,
    output wire servo_pwm, oled_scl,
    inout wire oled_sda
);
    // Assert asynchronously, release on the local clock after startup or button reset.
    reg [2:0] startup = 0;
    always @(posedge clk or negedge reset_n)
        if (!reset_n) startup <= 0;
        else startup <= {startup[1:0], 1'b1};
    wire ready = startup[2];
    wire [5:0] slots;
    wire entry_seen, exit_seen, gate_open;
    wire [3:0] free_spaces;
    sensor_filter #(CLK_HZ, SENSOR_ACTIVE_LOW) inputs(clk, ready, slot_sensor,
        entry_sensor, exit_sensor, slots, entry_seen, exit_seen);
    space_count count(slots, free_spaces);
    gate_control #(CLK_HZ, HOLD_SECONDS) gate(clk, ready, entry_seen, exit_seen,
        free_spaces, gate_open);
    servo_driver #(CLK_HZ) motor(clk, ready, gate_open, servo_pwm);
    oled_display #(CLK_HZ, OLED_ADDRESS) display(clk, ready, free_spaces, slots, oled_scl, oled_sda);
endmodule
