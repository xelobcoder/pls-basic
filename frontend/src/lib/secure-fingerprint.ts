// AES-Encrypted Fingerprint Storage Example
// This demonstrates how to securely store and validate device fingerprints locally
// Use a dynamic wrapper for Tauri invocations so Next.js server builds won't try to resolve Tauri modules

async function invokeTauri<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> {
    if (typeof window === 'undefined') {
        throw new Error('Tauri APIs are only available in the renderer (client-side)');
    }
    const { invoke } = await import('@tauri-apps/api/tauri');
    return (invoke as <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>)(cmd, args);
}

// Example encryption key (in production, derive this from user password or hardware)
const ENCRYPTION_KEY = 'your-32-byte-encryption-key-here!!!'; // Must be 32 bytes or will be hashed

export class SecureFingerprintStorage {
    /**
     * Store an encrypted fingerprint locally
     */
    static async storeEncryptedFingerprint(): Promise<void> {
        try {
            // Get the device fingerprint
            const fingerprint = await invokeTauri<string>('get_device_fingerprint');

            // Encrypt it
            const encrypted = await invokeTauri<string>('encrypt_fingerprint', {
                fingerprint,
                key: ENCRYPTION_KEY
            });

            // Store encrypted data locally (secure localStorage or file)
            localStorage.setItem('device_fingerprint_encrypted', encrypted);

            console.log('Fingerprint encrypted and stored securely');
        } catch (error) {
            console.error('Failed to store encrypted fingerprint:', error);
            throw error;
        }
    }

    /**
     * Validate device by decrypting and comparing stored fingerprint
     */
    static async validateDeviceFingerprint(): Promise<boolean> {
        try {
            // Get current device fingerprint
            const currentFingerprint = await invokeTauri<string>('get_device_fingerprint');

            // Get stored encrypted fingerprint
            const encrypted = localStorage.getItem('device_fingerprint_encrypted');
            if (!encrypted) {
                console.warn('No stored fingerprint found');
                return false;
            }

            // Decrypt stored fingerprint
            const storedFingerprint = await invokeTauri<string>('decrypt_fingerprint', {
                encryptedData: encrypted,
                key: ENCRYPTION_KEY
            });

            // Compare fingerprints
            const isValid = currentFingerprint === storedFingerprint;

            if (isValid) {
                console.log('Device fingerprint validation successful');
            } else {
                console.warn('Device fingerprint mismatch - possible tampering or hardware change');
            }

            return isValid;
        } catch (error) {
            console.error('Fingerprint validation failed:', error);
            return false;
        }
    }

    /**
     * Check if device is locked to this fingerprint
     */
    static async isDeviceLocked(): Promise<boolean> {
        return localStorage.getItem('device_fingerprint_encrypted') !== null;
    }

    /**
     * Lock device to current fingerprint (first-time setup)
     */
    static async lockDevice(): Promise<void> {
        if (await this.isDeviceLocked()) {
            throw new Error('Device is already locked');
        }

        await this.storeEncryptedFingerprint();
        console.log('Device locked to current fingerprint');
    }

    /**
     * Generate a license token with expiry date
     */
    static async generateLicenseToken(expiryDays: number = 365): Promise<string> {
        // This helper can request the server to generate a license token for this device.
        const fingerprint = await invokeTauri<string>('get_device_fingerprint');
        const resp = await fetch('/api/generate-license-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fingerprint, expiryDays }),
        });
        if (!resp.ok) throw new Error('Failed to generate license token');
        const data = await resp.json();
        return data.token;
    }

    /**
     * Validate a license token with expiry checking
     */
    static async validateLicenseToken(licenseToken: string): Promise<boolean> {
        try {
            const currentFingerprint = await invokeTauri<string>('get_device_fingerprint');
            const resp = await fetch('/api/validate-license-token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ licenseData: licenseToken, deviceFingerprint: currentFingerprint }),
            });
            if (!resp.ok) return false;
            const data = await resp.json();
            return !!data.valid;
        } catch (error) {
            console.error('License validation failed:', error);
            return false;
        }
    }

    /**
     * Store a license token locally
     */
    static async storeLicenseToken(licenseToken: string): Promise<void> {
        // encrypt the token+expiry storage via Tauri and store encrypted blob
        try {
            // Expect licenseToken to be a JSON string { token, expiresAt }
            const encrypted = await invokeTauri<string>('encrypt_fingerprint', { fingerprint: licenseToken, key: ENCRYPTION_KEY });
            localStorage.setItem('license_token', encrypted);
        } catch (err) {
            console.error('Failed to encrypt/store license token', err);
            // fallback to storing plain token (not recommended)
            localStorage.setItem('license_token', licenseToken);
        }
    }

    /**
     * Get stored license token
     */
    static getStoredLicenseToken(): string | null {
        return localStorage.getItem('license_token');
    }

    /**
     * Validate stored license token
     */
    static async validateStoredLicense(): Promise<boolean> {
        const token = this.getStoredLicenseToken();
        if (!token) return false;

        // token may be encrypted; attempt to decrypt via Tauri
        try {
            // try to decrypt
            const possibleJSON = await invokeTauri<string>('decrypt_fingerprint', { encryptedData: token, key: ENCRYPTION_KEY }).catch(() => token);
            // possibleJSON is now either decrypted JSON or the original token string
            return await this.validateLicenseToken(possibleJSON);
        } catch (err) {
            console.error('Failed to validate stored license', err);
            return false;
        }
    }

    /**
     * Request license validation from backend, receive signed token+expiry and store it encrypted
     */
    static async requestAndStoreLicense(licenseKey: string, validationEndpoint = '/api/validate-license') {
        // get device fingerprint
        const fingerprint = await invokeTauri<string>('get_device_fingerprint');

        // send to backend for validation
        const resp = await fetch(validationEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ licenseKey, fingerprint }),
        });

        if (!resp.ok) throw new Error('License validation failed');
        const data = await resp.json();
        // expect { token: string, expiresAt: 'ISO date string' }
        if (!data.token || !data.expiresAt) throw new Error('Invalid license response');

        const payload = JSON.stringify({ token: data.token, expiresAt: data.expiresAt });
        await this.storeLicenseToken(payload);
    }

    /**
     * Unlock device (remove stored fingerprint)
     */
    static async unlockDevice(): Promise<void> {
        localStorage.removeItem('device_fingerprint_encrypted');
        console.log('Device unlocked');
    }
}

// Usage Examples:

// 1. First-time device locking
async function setupDeviceLock() {
    try {
        await SecureFingerprintStorage.lockDevice();
        console.log('Device successfully locked!');
    } catch (error) {
        console.error('Failed to lock device:', error);
    }
}

// 2. Validate device on app startup
async function validateOnStartup() {
    const isValid = await SecureFingerprintStorage.validateDeviceFingerprint();
    if (!isValid) {
        // Handle invalid device (show error, disable features, etc.)
        console.error('Device validation failed!');
        // You might want to exit the app or show a license error
    }
}

// 3. Check lock status
async function checkLockStatus() {
    const isLocked = await SecureFingerprintStorage.isDeviceLocked();
    console.log('Device is locked:', isLocked);
}

// 4. Administrative unlock (use with caution!)
async function adminUnlock() {
    await SecureFingerprintStorage.unlockDevice();
    console.log('Device unlocked by admin');
}

export default SecureFingerprintStorage;