'use client';

import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

export default function DeviceFingerprintDemo() {
  const [fingerprint, setFingerprint] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const getFingerprint = async () => {
      try {
        setLoading(true);
        const fp = await invoke<string>('get_device_fingerprint');
        setFingerprint(fp);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    getFingerprint();
  }, []);

  if (loading) {
    return (
      <div className="p-4">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          <strong>Error:</strong> {error}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">Device Fingerprint</h2>
      <div className="bg-gray-100 p-4 rounded-lg">
        <p className="text-sm text-gray-600 mb-2">Hardware-based unique identifier:</p>
        <code className="text-xs font-mono break-all bg-white p-2 rounded border">
          {fingerprint}
        </code>
      </div>
      <div className="mt-4 text-sm text-gray-500">
        <p>This fingerprint is generated from:</p>
        <ul className="list-disc list-inside mt-1">
          <li>MAC Address</li>
          <li>CPU Information</li>
          <li>Disk Information</li>
          <li>Machine UUID</li>
        </ul>
        <p className="mt-2">Combined and hashed with SHA256 for security.</p>
      </div>
    </div>
  );
}