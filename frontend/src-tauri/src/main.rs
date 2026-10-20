#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    fs::{self, OpenOptions},
    io::{self, BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    path::Path,
    process::{Child, Command, Stdio},
    sync::{mpsc, Mutex},
    thread,
    time::{Duration, Instant},
};
use tauri::{Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;

#[cfg(windows)]
struct ProcessJob(isize);

#[cfg(windows)]
impl ProcessJob {
    fn new() -> io::Result<Self> {
        use windows_sys::Win32::System::JobObjects::*;
        unsafe {
            let handle = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            if handle.is_null() { return Err(io::Error::last_os_error()); }
            let job = Self(handle as isize);
            let mut information: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
            information.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if SetInformationJobObject(handle, JobObjectExtendedLimitInformation, &information as *const _ as *const _, std::mem::size_of_val(&information) as u32) == 0 {
                return Err(io::Error::last_os_error());
            }
            Ok(job)
        }
    }

    fn assign(&self, child: &Child) -> io::Result<()> {
        use std::os::windows::io::AsRawHandle;
        use windows_sys::Win32::System::JobObjects::AssignProcessToJobObject;
        if unsafe { AssignProcessToJobObject(self.0 as _, child.as_raw_handle() as _) } == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }
}

#[cfg(windows)]
impl Drop for ProcessJob {
    fn drop(&mut self) { unsafe { windows_sys::Win32::Foundation::CloseHandle(self.0 as _); } }
}

struct Runtime {
    backend: Option<Child>,
    frontend: Option<Child>,
    backend_address: String,
    token: String,
    #[cfg(windows)]
    job: ProcessJob,
}

impl Drop for Runtime {
    fn drop(&mut self) {
        if let Ok(mut stream) = TcpStream::connect(&self.backend_address) {
            let _ = stream.set_write_timeout(Some(Duration::from_secs(1)));
            let request = format!("POST /internal/shutdown HTTP/1.1\r\nHost: localhost\r\nX-PLS-Desktop-Key: {}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", self.token);
            let _ = stream.write_all(request.as_bytes());
        }
        if let Some(child) = self.backend.as_mut() {
            let deadline = Instant::now() + Duration::from_secs(3);
            while Instant::now() < deadline {
                if matches!(child.try_wait(), Ok(Some(_))) { break; }
                thread::sleep(Duration::from_millis(50));
            }
            let _ = child.kill();
            let _ = child.wait();
        }
        if let Some(child) = self.frontend.as_mut() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn local_command(executable: &Path, working_directory: &Path) -> Command {
    let mut command = Command::new(executable);
    command.current_dir(working_directory);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    command
}

fn start_runtime(app: &tauri::App) -> Result<Runtime, Box<dyn std::error::Error>> {
    let resources = app.path().resource_dir()?.join("runtime");
    let data = app.path().app_local_data_dir()?;
    fs::create_dir_all(&data)?;
    let logs = data.join("logs");
    fs::create_dir_all(&logs)?;
    let mut random = [0u8; 32];
    getrandom::getrandom(&mut random).map_err(|error| io::Error::other(error.to_string()))?;
    let token: String = random.iter().map(|byte| format!("{byte:02x}")).collect();
    let frontend_port = TcpListener::bind("127.0.0.1:0")?.local_addr()?.port();
    let frontend_origin = format!("http://127.0.0.1:{frontend_port}");
    let mut runtime = Runtime {
        backend: None, frontend: None, backend_address: String::new(), token: token.clone(),
        #[cfg(windows)]
        job: ProcessJob::new()?,
    };
    let log_file = |name: &str| OpenOptions::new().create(true).append(true).open(logs.join(name));
    let mut backend = local_command(&resources.join("backend.exe"), &data)
        .env("PLS_LISTEN", "127.0.0.1:0")
        .env("PLS_FRONTEND_ORIGIN", &frontend_origin)
        .env("PLS_DESKTOP_TOKEN", &token)
        .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(log_file("backend.log")?)
        .spawn()?;
    #[cfg(windows)]
    if let Err(error) = runtime.job.assign(&backend) { let _ = backend.kill(); return Err(error.into()); }
    let output = backend.stdout.take().ok_or_else(|| io::Error::other("Backend startup channel is unavailable"))?;
    runtime.backend = Some(backend);
    let (sender, receiver) = mpsc::channel();
    thread::spawn(move || {
        for line in BufReader::new(output).lines().map_while(Result::ok) {
            if let Some(address) = line.strip_prefix("PLS_BACKEND_READY http://") {
                let _ = sender.send(address.trim_end_matches("/api/v1").to_string());
                break;
            }
        }
    });
    runtime.backend_address = receiver.recv_timeout(Duration::from_secs(30))
        .map_err(|_| io::Error::other(format!("The local database service could not start. No records were deleted. See {}", logs.join("backend.log").display())))?;
    let frontend = local_command(&resources.join("node.exe"), &resources.join("web"))
        .arg("server.js")
        .env("HOSTNAME", "127.0.0.1").env("PORT", frontend_port.to_string())
        .env("NODE_ENV", "production").env("NEXT_TELEMETRY_DISABLED", "1")
        .env("PLS_BACKEND_URL", format!("http://{}/api/v1", runtime.backend_address))
        .env("PLS_DESKTOP_TOKEN", &token)
        .stdin(Stdio::null()).stdout(log_file("frontend.log")?).stderr(log_file("frontend-errors.log")?)
        .spawn()?;
    #[cfg(windows)]
    if let Err(error) = runtime.job.assign(&frontend) { let mut child = frontend; let _ = child.kill(); return Err(error.into()); }
    runtime.frontend = Some(frontend);
    let address = format!("127.0.0.1:{frontend_port}");
    let deadline = Instant::now() + Duration::from_secs(30);
    let mut ready = false;
    while Instant::now() < deadline {
        if let Some(child) = runtime.frontend.as_mut() {
            if child.try_wait()?.is_some() { break; }
        }
        if let Ok(mut stream) = TcpStream::connect(&address) {
            stream.set_read_timeout(Some(Duration::from_secs(2)))?;
            stream.write_all(b"GET /authentication/login HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")?;
            let mut response = [0u8; 64];
            if let Ok(size) = stream.read(&mut response) {
                if String::from_utf8_lossy(&response[..size]).starts_with("HTTP/1.1 200") { ready = true; break; }
            }
        }
        thread::sleep(Duration::from_millis(100));
    }
    if !ready { return Err(io::Error::other(format!("The laboratory interface could not start. See {}", logs.display())).into()); }
    let navigation_origin = frontend_origin.clone();
    WebviewWindowBuilder::new(app, "main", WebviewUrl::External(format!("{frontend_origin}/authentication/login").parse()?))
        .title("Prime Laboratory Basic").inner_size(1280.0, 800.0).min_inner_size(720.0, 540.0)
        .on_navigation(move |url| url.origin().ascii_serialization() == navigation_origin)
        .build()?;
    Ok(runtime)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") { let _ = window.show(); let _ = window.set_focus(); }
        }))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            match start_runtime(app) {
                Ok(runtime) => { app.manage(Mutex::new(Some(runtime))); Ok(()) }
                Err(error) => {
                    app.dialog().message(error.to_string()).title("Prime Laboratory Basic startup failed")
                        .kind(tauri_plugin_dialog::MessageDialogKind::Error).blocking_show();
                    Err(error)
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("Unable to initialize Prime Laboratory Basic")
        .run(|app, event| {
            if matches!(event, RunEvent::Exit | RunEvent::ExitRequested { .. }) {
                if let Some(state) = app.try_state::<Mutex<Option<Runtime>>>() {
                    if let Ok(mut runtime) = state.lock() { runtime.take(); }
                }
            }
        });
}