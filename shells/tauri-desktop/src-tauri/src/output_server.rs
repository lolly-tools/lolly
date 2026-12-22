// SPDX-License-Identifier: MPL-2.0
//! Loopback HTTP + Server-Sent Events (SSE) output server for OBS Browser
//! Sources, second windows and local stream overlays.
//!
//! Security model:
//!   - Binds strictly to `127.0.0.1:0` (ephemeral loopback port).
//!   - Refuses non-loopback peers before reading a byte.
//!   - Protects every route behind a random per-session path token generated on
//!     start (`/<token>/events`, `/<token>/state`, `/<token>/overlay`).
//!   - Adds zero external crate dependencies; uses pure `std::net` + SSE.

use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use crate::render_server::{fresh_token, peer_allowed, token_matches};

const MAX_PAYLOAD_BYTES: usize = 256 * 1024;
const MAX_REQUEST_LINE_BYTES: usize = 2048;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum OutputRoute {
    Overlay,
    State,
    Events,
}

struct OutputServerState {
    port: u16,
    token: String,
    last_snapshot: String,
    subscribers: Vec<Sender<String>>,
    stop: Arc<AtomicBool>,
}

static STATE: Mutex<Option<OutputServerState>> = Mutex::new(None);

/// Parse an HTTP/1.x GET request line and verify the path token in constant time.
pub fn parse_route(request_line: &str, expected_token: &str) -> Option<OutputRoute> {
    if request_line.len() > MAX_REQUEST_LINE_BYTES {
        return None;
    }
    let mut parts = request_line.split_whitespace();
    let method = parts.next()?;
    let target = parts.next()?;
    if method != "GET" {
        return None;
    }
    let path = target.split('?').next().unwrap_or("");
    let trimmed = path.strip_prefix('/')?;
    let (given_token, rest) = trimmed.split_once('/')?;
    if !token_matches(expected_token, given_token) {
        return None;
    }
    match rest {
        "overlay" => Some(OutputRoute::Overlay),
        "state" => Some(OutputRoute::State),
        "events" => Some(OutputRoute::Events),
        _ => None,
    }
}

/// Format one SSE data frame with safe newline splitting.
pub fn format_sse_frame(json: &str) -> String {
    let mut out = String::with_capacity(json.len() + 16);
    for line in json.lines() {
        out.push_str("data: ");
        out.push_str(line);
        out.push('\n');
    }
    out.push('\n');
    out
}

fn overlay_html(token: &str) -> String {
    format!(
        r#"<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
html,body{{margin:0;height:100%;background:transparent;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;color:#fff}}
#hold{{position:fixed;inset:0;background:#000;display:block}}
#lower{{position:fixed;left:32px;bottom:32px;max-width:62vw;padding:14px 20px;border-radius:12px;background:rgba(10,14,26,.82);display:none}}
#lower strong{{display:block;font-size:24px}}
#lower span{{display:block;font-size:16px;opacity:.85}}
#score{{position:fixed;top:32px;left:32px;padding:10px 18px;border-radius:12px;background:rgba(10,14,26,.82);font-size:32px;font-weight:700;display:none}}
</style>
</head>
<body>
<div id="score"></div>
<div id="lower"><strong></strong><span></span></div>
<div id="hold"></div>
<script>
const state = {{ seq: 0, held: true, values: {{}}, lower: null }};
function paint() {{
  document.getElementById('hold').style.display = state.held ? 'block' : 'none';
  const score = document.getElementById('score');
  const v = state.values || {{}};
  if (v.home !== undefined && v.away !== undefined) {{
    score.textContent = String(v.home) + ' : ' + String(v.away);
    score.style.display = 'block';
  }} else if (typeof v.title === 'string' && v.title) {{
    score.textContent = v.title;
    score.style.display = 'block';
  }} else {{
    score.style.display = 'none';
  }}
  const lower = document.getElementById('lower');
  if (state.lower && state.lower.visible) {{
    lower.style.display = 'block';
    lower.querySelector('strong').textContent = state.lower.title || '';
    lower.querySelector('span').textContent = state.lower.subtitle || '';
  }} else {{
    lower.style.display = 'none';
  }}
}}
function apply(raw) {{
  let msg;
  try {{ msg = JSON.parse(raw); }} catch (_) {{ return; }}
  if (!msg || msg.v !== 1) return;
  if (msg.type === 'hold' || msg.type === 'bye') {{
    state.held = msg.type === 'bye' || !!msg.held;
    if (typeof msg.seq === 'number' && msg.seq > state.seq) state.seq = msg.seq;
    paint();
    return;
  }}
  if (msg.type === 'snapshot') {{
    document.body.style.background = msg.bg === 'transparent' ? 'transparent' : (msg.bg || 'transparent');
    state.seq = msg.seq || 0;
    state.held = !!msg.held;
    state.values = msg.values || {{}};
    state.lower = msg.lower || null;
    paint();
    return;
  }}
  if (typeof msg.seq !== 'number' || msg.seq <= state.seq) return;
  if (msg.type === 'patch' && msg.values && msg.baseSeq === state.seq) {{
    state.seq = msg.seq;
    Object.assign(state.values, msg.values);
    paint();
  }} else if (msg.type === 'cue' && msg.cue && msg.cue.id) {{
    state.seq = msg.seq;
    state.values[msg.cue.id] = msg.cue.value;
    paint();
  }} else if (msg.type === 'scene') {{
    state.seq = msg.seq;
    if (msg.lower !== undefined) state.lower = msg.lower;
    paint();
  }}
}}
const es = new EventSource('/{token}/events');
es.onmessage = (e) => apply(e.data);
es.onerror = () => {{ state.held = true; paint(); }};
</script>
</body>
</html>"#
    )
}

fn send_http(stream: &mut TcpStream, status: &str, content_type: &str, body: &str) {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(body.as_bytes());
}

fn handle_client(mut stream: TcpStream, token: String, stop: Arc<AtomicBool>) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let Ok(cloned) = stream.try_clone() else { return };
    let mut reader = BufReader::new(cloned);
    let mut line = String::new();
    if reader.read_line(&mut line).ok().unwrap_or(0) == 0 {
        return;
    }
    match parse_route(line.trim(), &token) {
        Some(OutputRoute::Overlay) => {
            send_http(&mut stream, "200 OK", "text/html; charset=utf-8", &overlay_html(&token));
        }
        Some(OutputRoute::State) => {
            let body = STATE
                .lock()
                .ok()
                .and_then(|s| s.as_ref().map(|st| st.last_snapshot.clone()))
                .unwrap_or_else(|| r#"{"v":1,"type":"hold","channel":"obs","seq":0,"held":true}"#.to_string());
            send_http(&mut stream, "200 OK", "application/json; charset=utf-8", &body);
        }
        Some(OutputRoute::Events) => {
            let _ = stream.set_write_timeout(Some(Duration::from_secs(5)));
            let header = "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: keep-alive\r\n\r\n";
            if stream.write_all(header.as_bytes()).is_err() {
                return;
            }
            let (tx, rx) = channel::<String>();
            let initial = {
                let Ok(mut guard) = STATE.lock() else { return };
                let Some(st) = guard.as_mut() else { return };
                st.subscribers.push(tx);
                st.last_snapshot.clone()
            };
            if stream.write_all(format_sse_frame(&initial).as_bytes()).is_err() {
                return;
            }
            while !stop.load(Ordering::SeqCst) {
                match rx.recv_timeout(Duration::from_secs(10)) {
                    Ok(msg) => {
                        if stream.write_all(format_sse_frame(&msg).as_bytes()).is_err() {
                            break;
                        }
                    }
                    Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                        if stream.write_all(b": keepalive\n\n").is_err() {
                            break;
                        }
                    }
                    Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => break,
                }
            }
        }
        None => {
            send_http(&mut stream, "404 Not Found", "text/plain; charset=utf-8", "Not found");
        }
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OutputServerInfo {
    pub running: bool,
    pub port: u16,
    pub overlay_url: String,
    pub events_url: String,
    pub state_url: String,
}

fn info_from(port: u16, token: &str) -> OutputServerInfo {
    OutputServerInfo {
        running: true,
        port,
        overlay_url: format!("http://127.0.0.1:{port}/{token}/overlay"),
        events_url: format!("http://127.0.0.1:{port}/{token}/events"),
        state_url: format!("http://127.0.0.1:{port}/{token}/state"),
    }
}

#[tauri::command]
pub fn output_server_start() -> Result<OutputServerInfo, String> {
    let mut guard = STATE.lock().map_err(|_| "output server lock poisoned".to_string())?;
    if let Some(existing) = guard.as_ref() {
        return Ok(info_from(existing.port, &existing.token));
    }
    let listener = TcpListener::bind(("127.0.0.1", 0)).map_err(|e| format!("bind output server: {e}"))?;
    let port = listener.local_addr().map_err(|e| format!("output server addr: {e}"))?.port();
    let token = fresh_token();
    let stop = Arc::new(AtomicBool::new(false));
    let info = info_from(port, &token);
    *guard = Some(OutputServerState {
        port,
        token: token.clone(),
        last_snapshot: r#"{"v":1,"type":"hold","channel":"obs","seq":0,"held":true}"#.to_string(),
        subscribers: Vec::new(),
        stop: stop.clone(),
    });
    std::thread::spawn(move || {
        for incoming in listener.incoming() {
            if stop.load(Ordering::SeqCst) {
                break;
            }
            let Ok(stream) = incoming else { continue };
            let allowed = stream.peer_addr().map(|a| peer_allowed(a.ip())).unwrap_or(false);
            if !allowed {
                let _ = stream.shutdown(std::net::Shutdown::Both);
                continue;
            }
            let tok = token.clone();
            let flag = stop.clone();
            std::thread::spawn(move || handle_client(stream, tok, flag));
        }
    });
    Ok(info)
}

#[tauri::command]
pub fn output_server_stop() -> Result<(), String> {
    let taken = STATE.lock().map_err(|_| "output server lock poisoned".to_string())?.take();
    if let Some(st) = taken {
        st.stop.store(true, Ordering::SeqCst);
        let _ = TcpStream::connect(("127.0.0.1", st.port));
    }
    Ok(())
}

#[tauri::command]
pub fn output_server_publish(json: String) -> Result<usize, String> {
    if json.len() > MAX_PAYLOAD_BYTES {
        return Err("output payload exceeds 256 KiB limit".to_string());
    }
    let mut guard = STATE.lock().map_err(|_| "output server lock poisoned".to_string())?;
    let Some(st) = guard.as_mut() else {
        return Ok(0);
    };
    st.last_snapshot = json.clone();
    st.subscribers.retain(|tx| tx.send(json.clone()).is_ok());
    Ok(st.subscribers.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_route_checks_method_token_and_path() {
        assert_eq!(parse_route("GET /abc123/overlay HTTP/1.1", "abc123"), Some(OutputRoute::Overlay));
        assert_eq!(parse_route("GET /abc123/events?foo=1 HTTP/1.1", "abc123"), Some(OutputRoute::Events));
        assert_eq!(parse_route("GET /abc123/state HTTP/1.1", "abc123"), Some(OutputRoute::State));
        assert_eq!(parse_route("GET /wrong/overlay HTTP/1.1", "abc123"), None);
        assert_eq!(parse_route("POST /abc123/overlay HTTP/1.1", "abc123"), None);
        assert_eq!(parse_route("GET /abc123/../../etc/passwd HTTP/1.1", "abc123"), None);
    }

    #[test]
    fn format_sse_frame_splits_multiline_payloads() {
        assert_eq!(format_sse_frame("{\"a\":1}\n{\"b\":2}"), "data: {\"a\":1}\ndata: {\"b\":2}\n\n");
    }
}
