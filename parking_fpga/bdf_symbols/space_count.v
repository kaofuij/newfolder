module space_count(
    input wire [5:0] slots, output wire [3:0] free_spaces
);
    wire [3:0] occupied = {3'b0,slots[0]} + {3'b0,slots[1]} + {3'b0,slots[2]} + {3'b0,slots[3]} + {3'b0,slots[4]} + {3'b0,slots[5]};
    assign free_spaces = 4'd6 - occupied;
endmodule
