#pragma once
#include <stdint.h>

struct DebouncedSensor {
    bool stable = false;
    bool candidate = false;
    uint32_t changedAt = 0;

    void update(bool active, uint32_t now) {
        if (active != candidate) {
            candidate = active;
            changedAt = now;
        }
        if (uint32_t(now - changedAt) >= 20) stable = candidate;
    }
};

struct ParkingLogic {
    DebouncedSensor sensors[8];
    uint8_t freeSpaces = 6;
    bool gateOpen = false;
    uint32_t lastRequest = 0;
    uint32_t holdMs = 3000;

    void update(const bool active[8], uint32_t now) {
        freeSpaces = 6;
        for (unsigned i = 0; i < 8; ++i) {
            sensors[i].update(active[i], now);
            if (i < 6 && sensors[i].stable) --freeSpaces;
        }
        const bool request = sensors[7].stable ||
                             (sensors[6].stable && freeSpaces > 0);
        if (request) {
            gateOpen = true;
            lastRequest = now;
        } else if (gateOpen && uint32_t(now - lastRequest) >= holdMs) {
            gateOpen = false;
        }
    }
};
