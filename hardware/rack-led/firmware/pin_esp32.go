//go:build esp32

package main

import "machine"

// DIN of the first pixel. On the classic ESP32, 15 is a strapping pin.
const ledPin = machine.GPIO16
