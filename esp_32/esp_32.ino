#include <Arduino.h>
#include <Wire.h>
#include <esp_arduino_version.h>
#include "parking_logic.h"

// Pin map for classic ESP32 DevKit / WROOM-32. Not for C3/S3 boards.
constexpr uint8_t SENSOR_PINS[8] = {13, 14, 18, 19, 23, 25, 26, 27};
constexpr uint8_t SERVO_PIN = 32;
constexpr uint8_t SDA_PIN = 21;
constexpr uint8_t SCL_PIN = 22;
constexpr bool SENSOR_ACTIVE_LOW = true;
constexpr uint8_t OLED_ADDRESS = 0x3c;
constexpr uint16_t SERVO_CLOSED_US = 1000;
constexpr uint16_t SERVO_OPEN_US = 2000;
constexpr uint8_t PWM_BITS = 16;
constexpr uint8_t PWM_CHANNEL = 0;

ParkingLogic parking;
uint8_t framebuffer[1024];
bool oledReady = false;
bool oledWasReady = false;
bool servoState = false;
uint32_t lastDisplay = 0;
uint32_t lastLog = 0;

// 5 columns per glyph, low bit is the top pixel. F, R, E, colon, then 0..6.
const uint8_t FONT[11][5] = {
    {0x7f,0x09,0x09,0x09,0x01},
    {0x7f,0x09,0x19,0x29,0x46},
    {0x7f,0x49,0x49,0x49,0x41},
    {0x00,0x36,0x36,0x00,0x00},
    {0x3e,0x51,0x49,0x45,0x3e},
    {0x00,0x42,0x7f,0x40,0x00},
    {0x42,0x61,0x51,0x49,0x46},
    {0x21,0x41,0x45,0x4b,0x31},
    {0x18,0x14,0x12,0x7f,0x10},
    {0x27,0x45,0x45,0x45,0x39},
    {0x3c,0x4a,0x49,0x49,0x30}
};

bool sendOled(uint8_t control, const uint8_t* data, size_t length) {
    Wire.beginTransmission(OLED_ADDRESS);
    Wire.write(control);
    Wire.write(data, length);
    return Wire.endTransmission() == 0;
}

bool initOled() {
    const uint8_t commands[] = {
        0xae,0xd5,0x80,0xa8,0x3f,0xd3,0x00,0x40,0x8d,0x14,
        0x20,0x00,0xa1,0xc8,0xda,0x12,0x81,0x7f,0xd9,0xf1,
        0xdb,0x40,0xa4,0xa6,0xaf
    };
    return sendOled(0x00, commands, sizeof(commands));
}

void putGlyph(uint8_t page, uint8_t x, uint8_t glyph) {
    for (unsigned col = 0; col < 5; ++col) {
        framebuffer[page * 128 + x + col] = FONT[glyph][col];
    }
}

bool drawOled() {
    memset(framebuffer, 0, sizeof(framebuffer));
    const uint8_t heading[] = {0,1,2,2,3};
    for (unsigned i = 0; i < 5; ++i) putGlyph(0, i * 6, heading[i]);
    putGlyph(0, 36, 4 + parking.freeSpaces);
    for (unsigned i = 0; i < 6; ++i) {
        putGlyph(2, i * 16, 5 + i);
        for (unsigned x = 0; x < 7; ++x) {
            framebuffer[3 * 128 + i * 16 + x] =
                parking.sensors[i].stable || x == 0 || x == 6 ? 0x7f : 0x41;
        }
    }
    const uint8_t window[] = {0x21,0,127,0x22,0,7};
    if (!sendOled(0x00, window, sizeof(window))) return false;
    // Conservative 16-byte chunks fit Arduino Wire buffers.
    for (size_t offset = 0; offset < sizeof(framebuffer); offset += 16) {
        if (!sendOled(0x40, framebuffer + offset, 16)) return false;
    }
    return true;
}

void setServo(bool open) {
    const uint32_t pulse = open ? SERVO_OPEN_US : SERVO_CLOSED_US;
    const uint32_t duty = (pulse * 65535UL + 10000UL) / 20000UL;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    ledcWrite(SERVO_PIN, duty);
#else
    ledcWrite(PWM_CHANNEL, duty);
#endif
}

void setup() {
    Serial.begin(115200);
    for (uint8_t pin : SENSOR_PINS) pinMode(pin, INPUT_PULLUP);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    const bool pwmReady = ledcAttach(SERVO_PIN, 50, PWM_BITS);
#else
    const bool pwmReady = ledcSetup(PWM_CHANNEL, 50, PWM_BITS) > 0;
    ledcAttachPin(SERVO_PIN, PWM_CHANNEL);
#endif
    if (!pwmReady) {
        Serial.println("ERROR: servo PWM initialization");
        while (true) delay(1000);
    }
    setServo(false);
    Wire.begin(SDA_PIN, SCL_PIN);
    Wire.setClock(400000);
    Wire.setTimeOut(10);
    delay(100); // SSD1306 power-up, servo PWM continues in hardware.
    oledReady = initOled();
    Serial.println("Parking ready. OLED SSD1306 128x64. Sensor 0 = occupied.");
}

void loop() {
    const uint32_t now = millis();
    bool active[8];
    for (unsigned i = 0; i < 8; ++i) {
        active[i] = (digitalRead(SENSOR_PINS[i]) == LOW) == SENSOR_ACTIVE_LOW;
    }
    parking.update(active, now);
    if (servoState != parking.gateOpen) {
        servoState = parking.gateOpen;
        setServo(servoState);
    }

    const uint32_t refreshMs = oledReady ? 250 : 2000;
    if (uint32_t(now - lastDisplay) >= refreshMs) {
        lastDisplay = now;
        if (!oledReady) oledReady = initOled();
        if (oledReady) oledReady = drawOled();
        if (oledReady != oledWasReady) {
            Serial.println(oledReady ? "OLED online" : "OLED absent; retrying");
            oledWasReady = oledReady;
        }
    }
    if (uint32_t(now - lastLog) >= 1000) {
        lastLog = now;
        Serial.printf("FREE=%u GATE=%s IN=%u OUT=%u OLED=%s\n",
            parking.freeSpaces, parking.gateOpen ? "OPEN" : "CLOSED",
            parking.sensors[6].stable, parking.sensors[7].stable,
            oledReady ? "OK" : "OFFLINE");
    }
    delay(1);
}
