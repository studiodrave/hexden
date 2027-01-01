//go:build !esp32c3 && !esp32

package main

import "machine"

// DIN of the first pixel. On the RP2040-Zero, 16 is the onboard LED.
const ledPin = machine.GPIO15
