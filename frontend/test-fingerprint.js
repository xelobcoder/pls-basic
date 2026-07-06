// Test script to verify hardware fingerprinting
// Run with: node test-fingerprint.js

const { invoke } = window.__TAURI__.tauri;

async function testFingerprint() {
  try {
    console.log('Getting device fingerprint...');
    const fingerprint = await invoke('get_device_fingerprint');
    console.log('Device Fingerprint:', fingerprint);

    // Verify it's a valid SHA256 hash (64 characters hex)
    const isValidHash = /^[a-f0-9]{64}$/.test(fingerprint);
    console.log('Valid SHA256 hash:', isValidHash);

    return fingerprint;
  } catch (error) {
    console.error('Error getting fingerprint:', error);
  }
}

// Auto-run if in browser environment
if (typeof window !== 'undefined') {
  testFingerprint();
}

module.exports = { testFingerprint };