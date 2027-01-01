//go:build esp32c3

package main

import "machine"

// DIN of the first pixel. On the C3, 2, 8 and 9 are strapping pins, 8 is also the onboard LED, and 11-17 belong to the flash.
const ledPin = machine.GPIO3
