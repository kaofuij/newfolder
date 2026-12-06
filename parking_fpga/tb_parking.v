`timescale 1ns/1ps
module tb_parking;
  reg clk=0, reset_n=0;
  reg [5:0] slots=6'b111111;
  reg entry=1, exit_sensor=1;
  wire pwm, scl, sda;
  pullup(scl); pullup(sda);
  parking_top #(.CLK_HZ(1000), .HOLD_SECONDS(1)) dut
    (clk,reset_n,slots,entry,exit_sensor,pwm,scl,sda);
  always #5 clk=~clk;
  task wait_cycles; input integer n; integer i; begin for(i=0;i<n;i=i+1) @(negedge clk); end endtask
  task check; input condition; input [255:0] message; begin if (condition !== 1'b1) $fatal(1,"FAIL: %s",message); end endtask
  integer mask, k, total, high_ticks;
  initial begin
    wait_cycles(2); reset_n=1; wait_cycles(30);
    check(dut.free_spaces==6,"empty count");
    for(mask=0;mask<64;mask=mask+1) begin
      slots=~mask; total=0;
      for(k=0;k<6;k=k+1) total=total+((mask>>k)&1);
      wait_cycles(25); check(dut.free_spaces==6-total,"64 occupancy patterns");
    end
    slots=63;wait_cycles(30);slots=0;wait_cycles(5);slots=63;wait_cycles(30);
    check(dut.free_spaces==6,"reject short glitch");
    @(posedge pwm); @(negedge clk); high_ticks=0;
    repeat(20) begin if(pwm) high_ticks=high_ticks+1; wait_cycles(1); end
    check(high_ticks==1,"closed pulse");
    slots=6'b111110; wait_cycles(30); check(dut.free_spaces==5,"one occupied");
    entry=0; wait_cycles(30); check(dut.gate_open==1,"entry opens when free");
    entry=1; wait_cycles(1100); check(dut.gate_open==0,"gate closes after delay");
    slots=0; wait_cycles(30); check(dut.free_spaces==0,"full count");
    entry=0; wait_cycles(30); check(dut.gate_open==0,"entry denied when full");
    exit_sensor=0; wait_cycles(30); check(dut.gate_open==1,"exit allowed when full");
    wait_cycles(40); @(posedge pwm); @(negedge clk); high_ticks=0;
    repeat(20) begin if(pwm) high_ticks=high_ticks+1; wait_cycles(1); end
    check(high_ticks==2,"open pulse");
    wait_cycles(1200); check(dut.gate_open,"gate held while exit asserted");
    $display("PASS: parking logic"); $finish;
  end
endmodule
