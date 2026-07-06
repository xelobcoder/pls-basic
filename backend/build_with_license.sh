#!/bin/bash

# Build script for embedded license
# Usage: ./build_with_license.sh <machine_id> <expiry_date> <output_name>

if [ $# -ne 3 ]; then
    echo "Usage: $0 <machine_id> <expiry_date> <output_name>"
    echo "Example: $0 9054fd66aac8543727929af76cdaaf50484eeb00d115726d7772f31dbd2ebbf8 2025-12-31 primebasic-client.exe"
    exit 1
fi

MACHINE_ID=$1
EXPIRY_DATE=$2
OUTPUT_NAME=$3

echo "Building with embedded license..."
echo "Machine ID: $MACHINE_ID"
echo "Expiry Date: $EXPIRY_DATE"
echo "Output: $OUTPUT_NAME"

# Create embedded license file
cat > utils/embedded_license.go << EOF
//go:build embed_license

package utils

const embeddedMachineID = "$MACHINE_ID"
const embeddedExpiry = "$EXPIRY_DATE"
const embeddedFeatures = "basic,premium"
EOF

# Build with embed_license tag
go build -tags embed_license -ldflags="-s -w" -o "$OUTPUT_NAME" main.go

echo "Build complete: $OUTPUT_NAME"