// SPDX-License-Identifier: MPL-2.0
//! A TCP listener for the local network that closes when it is dropped. The nearby invite
//! exchange (`nearby.rs`) and the native transport (`native_transport.rs`) each hold one
//! while this device is visible, and drop it when the device is hidden.

use std::net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Duration;

/// Connections one listener serves at once. Each runs on its own thread, so this also
/// bounds the threads. A connection over the limit is closed.
pub(crate) const MAX_CONNECTIONS: usize = 64;

#[derive(Debug)]
pub(crate) struct LanListener {
    port: u16,
    wake: SocketAddr,
    stopped: Arc<AtomicBool>,
}

/// Returns a connection's place when its handler ends, however it ends.
struct Place(Arc<AtomicUsize>);
impl Drop for Place {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::AcqRel);
    }
}

impl LanListener {
    /// Bind an OS-chosen port on `bind` and hand each connection to `serve` on a thread.
    pub(crate) fn start(bind: IpAddr, serve: fn(TcpStream)) -> std::io::Result<Self> {
        let listener = TcpListener::bind((bind, 0))?;
        let port = listener.local_addr()?.port();
        let stopped = Arc::new(AtomicBool::new(false));
        let flag = Arc::clone(&stopped);
        std::thread::spawn(move || {
            let open = Arc::new(AtomicUsize::new(0));
            for stream in listener.incoming() {
                if flag.load(Ordering::Acquire) {
                    break; // the socket closes with `listener`
                }
                let Ok(stream) = stream else { continue };
                let place = Place(Arc::clone(&open));
                if open.fetch_add(1, Ordering::AcqRel) >= MAX_CONNECTIONS {
                    continue;
                }
                std::thread::spawn(move || {
                    let _place = place;
                    serve(stream);
                });
            }
        });
        let host = if bind.is_unspecified() { IpAddr::V4(Ipv4Addr::LOCALHOST) } else { bind };
        Ok(Self { port, wake: SocketAddr::new(host, port), stopped })
    }

    pub(crate) fn port(&self) -> u16 {
        self.port
    }
}

impl Drop for LanListener {
    fn drop(&mut self) {
        self.stopped.store(true, Ordering::Release);
        // `accept` blocks, so one local connection lets the loop see the flag. If that
        // connection fails, the next one from anywhere ends the loop unserved.
        let _ = TcpStream::connect_timeout(&self.wake, Duration::from_secs(1));
    }
}

/// True once `port` on this computer refuses connections (the close is asynchronous).
#[cfg(test)]
pub(crate) fn closes(port: u16) -> bool {
    let addr = SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), port);
    (0..200).any(|_| {
        std::thread::sleep(Duration::from_millis(5));
        TcpStream::connect_timeout(&addr, Duration::from_millis(200)).is_err()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    const LOOPBACK: IpAddr = IpAddr::V4(Ipv4Addr::LOCALHOST);

    #[test]
    fn a_dropped_listener_refuses_connections() {
        let listener = LanListener::start(LOOPBACK, drop).unwrap();
        let port = listener.port();
        assert!(TcpStream::connect((LOOPBACK, port)).is_ok(), "open while held");
        drop(listener);
        assert!(closes(port), "closed once dropped");
    }

    #[test]
    fn a_connection_over_the_limit_is_closed() {
        // Each served connection stays open until its peer goes away.
        let listener = LanListener::start(LOOPBACK, |mut s| {
            let _ = s.read(&mut [0u8; 1]);
        })
        .unwrap();
        let held: Vec<TcpStream> =
            (0..MAX_CONNECTIONS).map(|_| TcpStream::connect((LOOPBACK, listener.port())).unwrap()).collect();
        let mut extra = TcpStream::connect((LOOPBACK, listener.port())).unwrap();
        extra.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
        // A closed socket reads as end of file or a reset; a served one would time out.
        match extra.read(&mut [0u8; 1]) {
            Ok(n) => assert_eq!(n, 0),
            Err(e) => assert_eq!(e.kind(), std::io::ErrorKind::ConnectionReset),
        }
        drop(held);
    }
}
