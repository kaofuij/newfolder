module sensor_filter #(parameter CLK_HZ=50000000, parameter SENSOR_ACTIVE_LOW=1)(
    input wire clk, reset_n, input wire [5:0] slot_sensor,
    input wire entry_sensor, exit_sensor, output wire [5:0] slots,
    output wire entry_seen, exit_seen
);
    wire [7:0] pins = {exit_sensor,entry_sensor,slot_sensor};
    reg [7:0] sync1, sync2, stable;
    always @(posedge clk or negedge reset_n)
        if (!reset_n) begin sync1<=0; sync2<=0; end
        else begin sync1<=SENSOR_ACTIVE_LOW ? ~pins : pins; sync2<=sync1; end
    localparam SAMPLES = CLK_HZ/50;
    genvar i;
    generate for (i=0; i<8; i=i+1) begin: channel
        reg [$clog2(SAMPLES+1)-1:0] age;
        always @(posedge clk or negedge reset_n)
            if (!reset_n) begin age<=0; stable[i]<=0; end
            else if (sync2[i]==stable[i]) age<=0;
            else if (age==SAMPLES-1) begin stable[i]<=sync2[i]; age<=0; end
            else age<=age+1'b1;
    end endgenerate
    assign {exit_seen,entry_seen,slots}=stable;
endmodule
