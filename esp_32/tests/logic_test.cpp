#include "../parking_logic.h"
#include <assert.h>
#include <stdio.h>

int main() {
    bool active[8] = {};
    ParkingLogic logic;
    uint32_t now = 0;
    for (unsigned mask = 0; mask < 64; ++mask) {
        unsigned occupied = 0;
        for (unsigned i = 0; i < 6; ++i) {
            active[i] = (mask >> i) & 1;
            occupied += active[i];
        }
        logic.update(active, now);
        now += 21;
        logic.update(active, now);
        assert(logic.freeSpaces == 6 - occupied);
        now += 1;
    }
    active[6] = true;
    logic.update(active, now);
    logic.update(active, now += 21);
    assert(!logic.gateOpen); // Last pattern filled all six spaces.
    active[7] = true;
    logic.update(active, now);
    logic.update(active, now += 21);
    assert(logic.gateOpen);
    logic.update(active, now += 4000);
    assert(logic.gateOpen);
    active[7] = false;
    active[6] = false;
    logic.update(active, now);
    logic.update(active, now += 21);
    logic.update(active, now += 2978);
    assert(logic.gateOpen);
    logic.update(active, ++now);
    assert(!logic.gateOpen);

    ParkingLogic glitch;
    bool test[8] = {};
    test[0] = true;
    glitch.update(test, 100);
    test[0] = false;
    glitch.update(test, 110);
    glitch.update(test, 140);
    assert(glitch.freeSpaces == 6);

    ParkingLogic rollover;
    test[6] = true;
    rollover.update(test, 0xfffffff0U);
    rollover.update(test, 0x10U);
    assert(rollover.gateOpen);
    test[6] = false;
    rollover.update(test, 0x20U);
    rollover.update(test, 0x40U);
    rollover.update(test, 0x40U + 3000);
    assert(!rollover.gateOpen);
    puts("PASS: 64 patterns, full gate, exit priority, hold, glitches and millis rollover");
}
