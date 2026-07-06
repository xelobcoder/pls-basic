# Embedded License System

## Quick Start

### 1. Install Dependencies
```bash
go get github.com/shirou/gopsutil/cpu
go get github.com/StackExchange/wmi
```

### 2. Build Machine ID Tool
```bash
go build -ldflags="-s -w" -o get_machine_id.exe ./tools/get_machine_id.go
```

### 3. Get Client's Machine ID
Send `get_machine_id.exe` to client. They run it and send you the Machine ID.

### 4. Build Licensed Binary
```bash
chmod +x build_with_license.sh
./build_with_license.sh <machine_id> <expiry_date> <output_name>
```

Example:
```bash
./build_with_license.sh 9054fd66aac8543727929af76cdaaf50484eeb00d115726d7772f31dbd2ebbf8 2025-12-31 client.exe
```

### 5. Send to Client
Deliver `client.exe` to the client. They just run it - no setup needed.

## How It Works

- **Hardware Locked**: Each binary only works on the client's specific machine
- **Time Limited**: Binaries expire automatically on the set date
- **Tamper Proof**: Any modification breaks the license
- **No External Files**: Everything is embedded in the executable

## Troubleshooting

### Build Fails
```bash
go mod tidy
go get github.com/shirou/gopsutil/cpu
go get github.com/StackExchange/wmi
```

### App Won't Start
- Check if machine ID matches
- Verify expiry date hasn't passed
- Rebuild with correct parameters

### Debug Mode (Development)
```bash
go build -ldflags="-s -w" -o debug.exe main.go
echo "license-key-here" > license.txt
./debug.exe
```</content>
<parameter name="filePath">c:\Programming\PLS-DIFFERENT-VERSIONS\primebasic\backend\LICENSE_SYSTEM.md