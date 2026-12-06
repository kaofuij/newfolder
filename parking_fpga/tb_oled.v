`timescale 1ns/1ps
// Observe only the I2C pins, with pull-ups and slave ACK on the ninth clock.
module tb_oled;
    reg clk=0, rst=0;
    always #5 clk=~clk;
    reg [3:0] spaces=6;
    reg [5:0] slots=0;
    tri1 scl,sda;
    reg ack=0, present=0;
    assign sda=ack ? 1'b0 : 1'bz;
    oled_display #(.CLK_HZ(200000)) dut(clk,rst,spaces,slots,scl,sda);
    integer bits=0,bytes=0,commands=0,pixels=0,failed=0;
    reg transaction=0;
    reg [7:0] shift,control;
    always @(negedge sda) if(scl===1 && rst) begin
        transaction=1; bits=0; bytes=0;
    end
    always @(posedge scl) if(transaction && bits<9) begin
        if(bits<8) shift={shift[6:0],sda};
        bits=bits+1;
    end
    always @(negedge scl) if(transaction) begin
        if(bits==8) ack=present;
        if(bits==9) begin
            ack=0; bits=0;
            case(bytes)
                0: if(shift!==8'h78) $fatal(1,"wrong address");
                1: begin control=shift; if(control!==0 && control!==8'h40) $fatal(1,"control"); end
                2: if(control==0) begin
                       if(commands==0 && shift!==8'hae) $fatal(1,"missing display off");
                       if(commands==30 && shift!==8'haf) $fatal(1,"missing display on");
                       commands=commands+1;
                   end else begin
                       if(commands!=31) $fatal(1,"init length");
                       if(pixels%1024==0 && shift!==8'h7f) $fatal(1,"F glyph");
                       if(pixels==36 && shift!==8'h3c) $fatal(1,"digit 6");
                       if(pixels==1060 && shift!==8'h3e) $fatal(1,"digit 0");
                       if(pixels==385 && shift!==8'h41) $fatal(1,"empty marker");
                       if(pixels==1409 && shift!==8'h7f) $fatal(1,"occupied marker");
                       if(pixels%1024>=512 && shift!==0) $fatal(1,"background");
                       pixels=pixels+1;
                   end
                default: $fatal(1,"extra byte");
            endcase
            bytes=bytes+1;
        end
    end
    always @(posedge sda) if(scl===1 && rst && transaction) begin
        transaction=0;
        if(!present) begin
            if(bytes!=1) $fatal(1,"expected NACK stop");
            failed=failed+1; present=1;
        end else if(bytes!=3) $fatal(1,"wrong transaction length");
    end
    initial begin
        #100; rst=1;
        wait(pixels==1024); spaces=0; slots=63;
        wait(pixels==2048); repeat(500) @(posedge clk);
        if(failed!=1 || pixels!=2048) $fatal(1,"retry or idle");
        $display("PASS: OLED bus, NACK retry, 2 frames and glyphs"); $finish;
    end
    initial begin #6000000; $fatal(1,"OLED watchdog"); end
endmodule
