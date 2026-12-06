module servo_driver #(parameter CLK_HZ=50000000)(
    input wire clk, reset_n, gate_open, output wire servo_pwm
);
    localparam FRAME = CLK_HZ/50;
    reg [$clog2(FRAME)-1:0] count;
    reg open_frame;
    always @(posedge clk or negedge reset_n)
        if (!reset_n) begin count<=0; open_frame<=0; end
        else if (count==FRAME-1) begin count<=0; open_frame<=gate_open; end
        else count<=count+1'b1;
    assign servo_pwm = reset_n && (count < (open_frame ? CLK_HZ/500 : CLK_HZ/1000));
endmodule
