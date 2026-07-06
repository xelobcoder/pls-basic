use sysinfo::{System, Disks};
use mac_address::get_mac_address;
use sha2::{Sha256, Digest};
use uuid::Uuid;
use aes_gcm::{Aes256Gcm, Key, Nonce};
use aes_gcm::aead::{Aead, KeyInit};
use chrono::{Utc, Duration, NaiveDate};
use base64::{Engine as _, engine::general_purpose};

fn get_mac_addr() -> String {
    match get_mac_address() {
        Ok(Some(mac)) => mac.to_string(),
        _ => "unknown".to_string(),
    }
}

fn get_cpu_id() -> String {
    let mut system = System::new_all();
    system.refresh_cpu();

    let cpu_info = system.cpus().first()
        .map(|cpu| format!("{}:{}", cpu.brand(), cpu.name()))
        .unwrap_or_else(|| "unknown".to_string());

    cpu_info
}

fn get_disk_serial() -> String {
    let disks = Disks::new_with_refreshed_list();
    for disk in &disks {
        let disk_info = format!("{}:{}", disk.name().to_string_lossy(), disk.file_system().to_string_lossy());
        if !disk_info.is_empty() {
            return disk_info;
        }
    }
    "unknown".to_string()
}

fn get_machine_uuid() -> String {
    Uuid::new_v4().to_string()
}

fn generate_hardware_fingerprint() -> String {
    let mac = get_mac_addr();
    let cpu = get_cpu_id();
    let disk = get_disk_serial();
    let machine_uuid = get_machine_uuid();

    let combined = format!("{}|{}|{}|{}", mac, cpu, disk, machine_uuid);

    let mut hasher = Sha256::new();
    hasher.update(combined.as_bytes());
    let result = hasher.finalize();

    format!("{:x}", result)
}

#[tauri::command]
fn get_device_fingerprint() -> Result<String, String> {
    Ok(generate_hardware_fingerprint())
}

#[tauri::command]
fn encrypt_fingerprint(fingerprint: String, key: String) -> Result<String, String> {
    let key_bytes = if key.len() == 32 {
        key.into_bytes()
    } else {
        let mut hasher = Sha256::new();
        hasher.update(key.as_bytes());
        hasher.finalize().to_vec()
    };

    let key = Key::<Aes256Gcm>::from_slice(&key_bytes);
    let cipher = Aes256Gcm::new(key);

    let nonce_bytes: [u8; 12] = rand::random();
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher.encrypt(nonce, fingerprint.as_bytes())
        .map_err(|e| format!("Encryption failed: {}", e))?;

    let mut combined = nonce_bytes.to_vec();
    combined.extend(ciphertext);
    Ok(general_purpose::STANDARD.encode(combined))
}

#[tauri::command]
fn decrypt_fingerprint(encrypted_data: String, key: String) -> Result<String, String> {
    let key_bytes = if key.len() == 32 {
        key.into_bytes()
    } else {
        let mut hasher = Sha256::new();
        hasher.update(key.as_bytes());
        hasher.finalize().to_vec()
    };

    let key = Key::<Aes256Gcm>::from_slice(&key_bytes);
    let cipher = Aes256Gcm::new(key);

    let combined = general_purpose::STANDARD.decode(&encrypted_data)
        .map_err(|e| format!("Base64 decode failed: {}", e))?;

    if combined.len() < 12 {
        return Err("Invalid encrypted data".to_string());
    }

    let nonce_bytes = &combined[..12];
    let ciphertext = &combined[12..];

    let nonce = Nonce::from_slice(nonce_bytes);

    let plaintext = cipher.decrypt(nonce, ciphertext)
        .map_err(|e| format!("Decryption failed: {}", e))?;

    String::from_utf8(plaintext)
        .map_err(|e| format!("UTF-8 decode failed: {}", e))
}

#[tauri::command]
fn validate_license_with_expiry(license_data: String, device_fingerprint: String) -> Result<bool, String> {
    let license_bytes = general_purpose::STANDARD.decode(&license_data)
        .map_err(|e| format!("Invalid license format: {}", e))?;

    let license: serde_json::Value = serde_json::from_slice(&license_bytes)
        .map_err(|e| format!("Invalid license JSON: {}", e))?;

    let license_fingerprint = license["fingerprint"]
        .as_str()
        .ok_or("Missing fingerprint in license")?;

    let expiry_str = license["expiry"]
        .as_str()
        .ok_or("Missing expiry in license")?;

    let expiry = NaiveDate::parse_from_str(expiry_str, "%Y-%m-%d")
        .map_err(|e| format!("Invalid expiry date format: {}", e))?;

    let today = Utc::now().naive_utc().date();

    if today > expiry {
        return Ok(false);
    }

    Ok(license_fingerprint == device_fingerprint)
}

#[tauri::command]
fn generate_license_token(fingerprint: String, expiry_days: u32) -> Result<String, String> {
    let expiry = Utc::now() + Duration::days(expiry_days as i64);
    let expiry_str = expiry.format("%Y-%m-%d").to_string();

    let license = serde_json::json!({
        "fingerprint": fingerprint,
        "expiry": expiry_str,
        "issued": Utc::now().timestamp(),
        "version": "1.0"
    });

    let license_json = serde_json::to_string(&license)
        .map_err(|e| format!("Failed to serialize license: {}", e))?;

    Ok(general_purpose::STANDARD.encode(license_json))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|_app| {
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![get_device_fingerprint, encrypt_fingerprint, decrypt_fingerprint, validate_license_with_expiry, generate_license_token])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
