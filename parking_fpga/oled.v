// SSD1306 128x64 I2C; displays FREE: and a digit. Assumes address 0x3c.
// SDA and SCL are open drain; external pull-ups to 3.3 V are required.
module oled_display #(parameter CLK_HZ=50000000, parameter [6:0] ADDRESS=7'h3c)(
    input wire clk, reset_n, input wire [3:0] free_spaces, input wire [5:0] slots,
    output wire scl, inout wire sda
);
    reg scl_low, sda_low;
    assign scl = scl_low ? 1'b0 : 1'bz;
    assign sda = sda_low ? 1'b0 : 1'bz;
    reg [31:0] divider;
    localparam DIV = CLK_HZ < 200000 ? 1 : CLK_HZ/200000;
    wire tick = divider == DIV-1;
    always @(posedge clk or negedge reset_n)
        if (!reset_n) divider<=0;
        else if (tick) divider<=0; else divider<=divider+1;
    reg [7:0] init [0:31];
    initial begin
        init[0]=8'hAE; init[1]=8'hD5; init[2]=8'h80; init[3]=8'hA8; init[4]=8'h3F;
        init[5]=8'hD3; init[6]=0; init[7]=8'h40; init[8]=8'h8D; init[9]=8'h14;
        init[10]=8'h20; init[11]=0; init[12]=8'hA1; init[13]=8'hC8; init[14]=8'hDA;
        init[15]=8'h12; init[16]=8'h81; init[17]=8'h7F; init[18]=8'hD9; init[19]=8'hF1;
        init[20]=8'hDB; init[21]=8'h40; init[22]=8'hA4; init[23]=8'hA6; init[24]=8'h21; init[25]=0; init[26]=127;
        init[27]=8'h22; init[28]=0; init[29]=7; init[30]=8'hAF; init[31]=0;
    end
    function [7:0] glyph;
        input [3:0] value; input [2:0] col;
        reg [39:0] bits;
        begin
            case (value)
                0: bits=40'h3e5149453e; 1: bits=40'h00427f4000;
                2: bits=40'h4261514946; 3: bits=40'h2141454b31;
                4: bits=40'h1814127f10; 5: bits=40'h2745454539;
                6: bits=40'h3c4a494930; default: bits=40'h0000000000;
            endcase
            case(col) 0:glyph=bits[39:32]; 1:glyph=bits[31:24]; 2:glyph=bits[23:16]; 3:glyph=bits[15:8]; 4:glyph=bits[7:0]; default:glyph=0; endcase
        end
    endfunction
    function [7:0] pixel;
        input [10:0] index; input [3:0] number; input [5:0] parked;
        reg [6:0] x; reg [2:0] col;
        begin
            x=index[6:0]; col=x%6;
            pixel=0;
            if (index[10:7]==0) begin
                case(x/6)
                    0: case(col) 0:pixel=8'h7f;1:pixel=8'h09;2:pixel=8'h09;3:pixel=8'h09;4:pixel=8'h01;endcase // F
                    1: case(col) 0:pixel=8'h7f;1:pixel=8'h09;2:pixel=8'h19;3:pixel=8'h29;4:pixel=8'h46;endcase // R
                    2,3: case(col) 0:pixel=8'h7f;1,2,3:pixel=8'h49;4:pixel=8'h41;endcase // E
                    4: if(col==2) pixel=8'h36;
                    6: pixel=glyph(number,col);
                endcase
            end else if (x < 96) begin
                // Six columns spaced 16 pixels apart: number, then occupancy box.
                if(index[10:7]==2 && x[3:0]<5)
                    pixel=glyph({1'b0,x[6:4]}+4'd1,x[2:0]);
                if(index[10:7]==3 && x[3:0]<7) begin
                    if(parked[x[6:4]] || x[3:0]==0 || x[3:0]==6) pixel=8'h7f;
                    else pixel=8'h41;
                end
            end
        end
    endfunction
    // Each transaction: START, address, control byte, payload, STOP.
    reg [2:0] stage; reg [3:0] phase; reg [2:0] bitno;
    reg [7:0] current_byte; reg [4:0] init_pos;
    reg [10:0] data_pos; reg [3:0] shown; reg [5:0] shown_slots;
    reg [1:0] byte_pos;
    localparam POWER_TICKS = CLK_HZ / DIV / 10;
    reg [31:0] power_wait;
    reg nack;
    always @(posedge clk or negedge reset_n) begin
        if (!reset_n) begin
            power_wait<=0; nack<=0;
            scl_low<=0; sda_low<=0; stage<=6; phase<=0; bitno<=7;
            current_byte<=0; init_pos<=0; data_pos<=0; shown<=0; shown_slots<=0; byte_pos<=0;
        end else if (tick) begin
            case (stage)
                0: begin scl_low<=0; sda_low<=0; stage<=1; end
                1: begin sda_low<=1; current_byte<={ADDRESS,1'b0}; bitno<=7; byte_pos<=0; phase<=6; stage<=2; end
                2: begin
                    case (phase)
                        6: begin scl_low<=1; phase<=0; end
                        0: begin scl_low<=1; sda_low<=~current_byte[bitno]; phase<=1; end
                        1: begin scl_low<=0; phase<=2; end
                        2: begin scl_low<=1; if(bitno==0) begin phase<=3; end else begin bitno<=bitno-1; phase<=0; end end
                        3: begin sda_low<=0; phase<=4; end
                        4: begin scl_low<=0; phase<=5; end
                        5: begin
                            scl_low<=1; bitno<=7; phase<=0;
                            if(sda) begin nack<=1; stage<=3; end
                            else if(byte_pos==0) begin byte_pos<=1; current_byte <= init_pos<31 ? 8'h00 : 8'h40; end
                            else if(byte_pos==1) begin byte_pos<=2; current_byte <= init_pos<31 ? init[init_pos] : pixel(data_pos,shown,shown_slots); end
                            else stage<=3;
                        end
                    endcase
                end
                3: begin scl_low<=1; sda_low<=1; stage<=4; end
                4: begin scl_low<=0; stage<=5; end
                5: begin
                    sda_low<=0; stage<=0;
                    if(nack) begin nack<=0; power_wait<=0; stage<=6; init_pos<=0; data_pos<=0; end
                    else if(init_pos<31) begin init_pos<=init_pos+1'b1; shown<=free_spaces; shown_slots<=slots; end
                    else if(data_pos==1023) begin data_pos<=0; stage<=7; end
                    else data_pos<=data_pos+1;
                end
                6: if(power_wait>=POWER_TICKS) stage<=0; else power_wait<=power_wait+1'b1;
                7: if(free_spaces!=shown || slots!=shown_slots) begin shown<=free_spaces; shown_slots<=slots; stage<=0; end
                default: stage<=6;
            endcase
        end
    end
endmodule
