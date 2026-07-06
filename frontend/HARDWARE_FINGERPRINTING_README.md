# Hardware Fingerprinting System

This implementation provides a secure, stable hardware-based device fingerprinting system for licensing and device identification.

## How It Works

The system combines multiple hardware identifiers into a unique fingerprint:

1. **MAC Address** - Network interface hardware address
2. **CPU Information** - Processor brand and model
3. **Disk Information** - Storage device details
4. **Machine UUID** - System-generated unique identifier

These identifiers are combined and hashed using SHA256 to create a stable device fingerprint.

## Implementation Details

### Backend (Rust/Tauri)

The fingerprinting logic is implemented in `src-tauri/src/lib.rs`:

- `get_mac_addr()` - Retrieves MAC address using `mac_address` crate
- `get_cpu_id()` - Gets CPU information using `sysinfo` crate
- `get_disk_serial()` - Retrieves disk information using `sysinfo` crate
- `get_machine_uuid()` - Generates UUID using `uuid` crate
- `generate_hardware_fingerprint()` - Combines all identifiers and hashes them
- `get_device_fingerprint()` - Tauri command exposed to frontend

### Frontend (React/TypeScript)

Use the fingerprint in your React components:

```typescript
import { invoke } from '@tauri-apps/api/tauri';

const fingerprint = await invoke<string>('get_device_fingerprint');
```

## Usage Examples

### Basic Usage
```typescript
// Get device fingerprint
const deviceId = await invoke('get_device_fingerprint');
console.log('Device ID:', deviceId);
```

### License Validation
```typescript
const validateLicense = async (licenseKey: string) => {
  const deviceFingerprint = await invoke('get_device_fingerprint');

  // Send fingerprint + license to your server for validation
  const response = await fetch('/api/validate-license', {
    method: 'POST',
    body: JSON.stringify({
      licenseKey,
      deviceFingerprint
    })
  });

  return response.ok;
};
```

### Device Locking
```typescript
const lockToDevice = async () => {
  const fingerprint = await invoke('get_device_fingerprint');

  // Store encrypted fingerprint with user license
  localStorage.setItem('device_lock', await encrypt(fingerprint));
};
```

## Security Considerations

- **Spoof Resistance**: Hardware identifiers are difficult to spoof
- **Stability**: Fingerprint remains consistent across reboots
- **Privacy**: No personally identifiable information is collected
- **Hashing**: SHA256 ensures one-way encryption

## Dependencies Added

```toml
mac_address = "1.1"
sysinfo = "0.30"
sha2 = "0.10"
uuid = { version = "1.0", features = ["v4"] }
```

## Testing

Run the test script:
```bash
node test-fingerprint.js
```

Or use the React component:
```tsx
import DeviceFingerprintDemo from '@/components/DeviceFingerprintDemo';

// Render in your app
<DeviceFingerprintDemo />
```

## Professional Applications

This fingerprinting system is suitable for:
- Software licensing enforcement
- Device-based authentication
- Anti-piracy measures
- Usage analytics
- Secure device identification

Similar to systems used by Autodesk, DaVinci Resolve, and other professional software.