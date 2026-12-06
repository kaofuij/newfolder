module gate_control #(parameter CLK_HZ=50000000, parameter HOLD_SECONDS=3)(
    input wire clk, reset_n, entry_seen, exit_seen,
    input wire [3:0] free_spaces, output reg gate_open
);
    reg [31:0] hold_count;
    always @(posedge clk or negedge reset_n) begin
        if (!reset_n) begin gate_open<=0; hold_count<=0; end
        else if (exit_seen || (entry_seen && free_spaces != 0)) begin gate_open<=1; hold_count<=0; end
        else if (gate_open) begin
            if (hold_count >= CLK_HZ*HOLD_SECONDS-1) begin gate_open<=0; hold_count<=0; end
            else hold_count<=hold_count+1;
        end
    end
endmodule
