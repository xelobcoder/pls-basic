package main

import (
	"crypto/sha256"
	"fmt"
	"runtime"

	"github.com/StackExchange/wmi"
	"github.com/shirou/gopsutil/cpu"
)

// Define a struct for WMI query
type Win32_Processor struct {
	ProcessorId string
}

func getMachineID() (string, error) {
	var cpuID string

	if runtime.GOOS == "windows" {
		// Use WMI on Windows for more reliable CPU ID
		var processors []Win32_Processor
		err := wmi.Query("SELECT ProcessorId FROM Win32_Processor", &processors)
		if err == nil && len(processors) > 0 && processors[0].ProcessorId != "" {
			cpuID = processors[0].ProcessorId
		}
	}

	// Fallback to gopsutil if WMI fails or not on Windows
	if cpuID == "" {
		cpus, err := cpu.Info()
		if err != nil {
			return "", fmt.Errorf("failed to get CPU info: %v", err)
		}

		if len(cpus) == 0 {
			return "", fmt.Errorf("no CPU information found")
		}

		// Use PhysicalID if available, otherwise fallback
		cpuID = cpus[0].PhysicalID
		if cpuID == "" {
			cpuID = cpus[0].VendorID + cpus[0].Family + cpus[0].Model
		}
	}

	// Add a salt for additional security
	salt := "primebasic-cpu-salt"
	data := cpuID + salt
	hash := sha256.Sum256([]byte(data))
	return fmt.Sprintf("%x", hash), nil
}

func main() {
	id, err := getMachineID()
	if err != nil {
		fmt.Printf("Error getting machine ID: %v\n", err)
		fmt.Println("Press Enter to exit...")
		fmt.Scanln()
		return
	}
	fmt.Printf("Machine ID: %s\n", id)
	fmt.Println("Send this ID to your software provider to generate your license key.")
	fmt.Println("Press Enter to exit...")
	fmt.Scanln()
}
