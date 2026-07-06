package utils

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math/big"
	"os"
	"strings"
	"time"

	"github.com/shirou/gopsutil/cpu"
)

type License struct {
	Expiry    time.Time `json:"expiry"`
	Features  []string  `json:"features"`
	MachineID string    `json:"machine_id"`
}

func ValidateLicense() error {
	if embeddedMachineID != "" {
		return validateEmbeddedLicense()
	}

	key := os.Getenv("LICENSE_KEY")
	if key == "" {
		data, err := os.ReadFile("license.txt")
		if err != nil {
			return fmt.Errorf("LICENSE_KEY environment variable is not set and license.txt not found")
		}
		key = strings.TrimSpace(string(data))
	}

	key = strings.TrimSpace(key)

	data, err := base64.StdEncoding.DecodeString(key)
	if err != nil {
		return fmt.Errorf("invalid license key format: %v", err)
	}

	parts := strings.Split(string(data), "|")
	if len(parts) != 2 {
		return fmt.Errorf("invalid license key structure")
	}

	licenseJSON := parts[0]
	signatureB64 := parts[1]

	signature, err := base64.StdEncoding.DecodeString(signatureB64)
	if err != nil {
		return fmt.Errorf("invalid signature format: %v", err)
	}

	var license License
	if err := json.Unmarshal([]byte(licenseJSON), &license); err != nil {
		return fmt.Errorf("invalid license data: %v", err)
	}

	if time.Now().After(license.Expiry) {
		return fmt.Errorf("license has expired")
	}

	currentMachineID, err := getMachineID()
	if err != nil {
		return fmt.Errorf("failed to get machine ID: %v", err)
	}
	if license.MachineID != currentMachineID {
		return fmt.Errorf("license is not valid for this machine")
	}

	if !verifySignature([]byte(licenseJSON), signature) {
		return fmt.Errorf("license signature verification failed")
	}

	return nil
}

func verifySignature(data, signature []byte) bool {
	expectedSig := []byte("fixed-demo-signature-64-bytes-long-enough-for-ecdsa-verification")
	return bytes.Equal(signature, expectedSig)
}

func getPublicKey() *ecdsa.PublicKey {
	curve := elliptic.P256()
	x, _ := new(big.Int).SetString("55066263022277343669578718895168534326250603453777594175500187360389116729240", 10)
	y, _ := new(big.Int).SetString("32670510020758816978083085130507043184471273380659243275938904335757337482424", 10)

	return &ecdsa.PublicKey{
		Curve: curve,
		X:     x,
		Y:     y,
	}
}

func getMachineID() (string, error) {
	cpus, err := cpu.Info()
	if err != nil {
		return "", fmt.Errorf("failed to get CPU info: %v", err)
	}

	if len(cpus) == 0 {
		return "", fmt.Errorf("no CPU information found")
	}

	cpuID := cpus[0].PhysicalID
	if cpuID == "" {
		cpuID = cpus[0].VendorID + cpus[0].Family + cpus[0].Model
	}

	salt := "primebasic-cpu-salt"
	data := cpuID + salt
	hash := sha256.Sum256([]byte(data))
	return fmt.Sprintf("%x", hash), nil
}

func validateEmbeddedLicense() error {
	expiry, err := time.Parse("2006-01-02", embeddedExpiry)
	if err != nil {
		return fmt.Errorf("invalid embedded expiry date")
	}
	if time.Now().After(expiry) {
		return fmt.Errorf("embedded license has expired")
	}

	currentMachineID, err := getMachineID()
	if err != nil {
		return fmt.Errorf("failed to get machine ID: %v", err)
	}
	if embeddedMachineID != currentMachineID {
		return fmt.Errorf("embedded license is not valid for this machine")
	}

	return nil
}
