// SPDX-License-Identifier: MPL-2.0
/**
 * W3C WebHID fallback driver for Bluetooth HID gamepads that Chromium's macOS
 * Gamepad API omits from `navigator.getGamepads()` (most notably Nintendo Switch
 * Pro Controller `0x057e:0x2009`, Joy-Con `0x057e:0x2006/0x2007/0x200e`, and
 * Switch-mode 8BitDo controllers connected over Bluetooth).
 *
 * Security & privacy contract:
 *  - Uses only standard W3C WebHID (`navigator.hid.getDevices()` for previously
 *    granted origins and `navigator.hid.requestDevice()` from an explicit user
 *    gesture).
 *  - Automatically deduplicates against `navigator.getGamepads()` when the same
 *    vendor/product ID is already present (e.g. when plugged in over USB) so
 *    inputs never double-fire.
 */

export interface WebHidDeviceLike {
  readonly vendorId: number;
  readonly productId: number;
  readonly productName: string;
  readonly opened: boolean;
  readonly collections?: ReadonlyArray<{
    readonly usagePage?: number;
    readonly usage?: number;
  }>;
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport?(reportId: number, data: BufferSource): Promise<void>;
  addEventListener(type: string, listener: (ev: WebHidInputReportEventLike) => void): void;
  removeEventListener(type: string, listener: (ev: WebHidInputReportEventLike) => void): void;
}

export interface WebHidInputReportEventLike {
  readonly device: WebHidDeviceLike;
  readonly reportId: number;
  readonly data: DataView;
}

interface NavigatorHidLike {
  getDevices(): Promise<WebHidDeviceLike[]>;
  requestDevice(options: {
    filters: Array<{
      vendorId?: number;
      productId?: number;
      usagePage?: number;
      usage?: number;
    }>;
  }): Promise<WebHidDeviceLike[]>;
  addEventListener?(type: string, listener: (ev: { device?: WebHidDeviceLike }) => void): void;
  removeEventListener?(type: string, listener: (ev: { device?: WebHidDeviceLike }) => void): void;
}

export interface DecodedHidGamepadFrame {
  /** W3C Standard Gamepad 18-button array (0..17). */
  buttons: boolean[];
  /** W3C Standard Gamepad 4-axis array [lx, ly, rx, ry] in [-1, 1]. */
  axes: [number, number, number, number];
}

const NINTENDO_VENDOR_ID = 0x057e;
const HID_DESKTOP_USAGE_PAGE = 0x01;
const HID_USAGE_JOYSTICK = 0x04;
const HID_USAGE_GAMEPAD = 0x05;
const HID_USAGE_MULTI_AXIS = 0x08;
const WEBHID_INDEX_BASE = 100;

function getNavigatorHid(nav: Navigator | undefined = typeof navigator !== 'undefined' ? navigator : undefined): NavigatorHidLike | null {
  if (!nav || !('hid' in nav)) return null;
  const hid = (nav as Navigator & { hid?: NavigatorHidLike }).hid;
  return hid && typeof hid.getDevices === 'function' ? hid : null;
}

/** True when the browser supports W3C WebHID (`navigator.hid`). */
export function isWebHidGamepadSupported(
  nav: Navigator | undefined = typeof navigator !== 'undefined' ? navigator : undefined,
): boolean {
  return getNavigatorHid(nav) !== null;
}

/** True when a WebHID device describes a gamepad, joystick, or Nintendo controller. */
export function isGamepadHidDevice(device: Pick<WebHidDeviceLike, 'vendorId' | 'collections'>): boolean {
  if (device.vendorId === NINTENDO_VENDOR_ID) return true;
  if (!Array.isArray(device.collections) || device.collections.length === 0) return true;
  return device.collections.some(
    c =>
      c.usagePage === HID_DESKTOP_USAGE_PAGE &&
      (c.usage === HID_USAGE_GAMEPAD ||
        c.usage === HID_USAGE_JOYSTICK ||
        c.usage === HID_USAGE_MULTI_AXIS),
  );
}

function clampUnit(v: number): number {
  if (!Number.isFinite(v)) return 0;
  if (v > 1) return 1;
  if (v < -1) return -1;
  return Math.abs(v) < 0.04 ? 0 : v;
}

/** Normalize Switch 0x3F 16-bit unsigned stick axis (center 32768, full throw ~±25000). */
function normalizeSwitchSimpleStick16(u16: number): number {
  return clampUnit((u16 - 32768) / 25000);
}

/** Normalize Switch 0x30 12-bit unsigned stick axis (center 2048, full throw ~±1450). */
function normalizeSwitchFullStick12(u12: number, invert = false): number {
  const raw = (u12 - 2048) / 1450;
  return clampUnit(invert ? -raw : raw);
}

/**
 * Decode a Switch Pro Controller / Joy-Con / Switch-compatible HID input report
 * (`0x3F` Bluetooth simple HID report, or `0x30` / `0x21` full input report) into
 * W3C Standard Gamepad buttons (0..17) and sticks `[lx, ly, rx, ry]`.
 *
 * Returns `null` for non-input acknowledgement reports lacking stick/button bytes.
 */
export function decodeSwitchHidReport(reportId: number, data: DataView): DecodedHidGamepadFrame | null {
  if (reportId === 0x3f) {
    if (data.byteLength < 11) return null;
    const b0 = data.getUint8(0);
    const b1 = data.getUint8(1);
    const hat = data.getUint8(2) & 0x0f;

    const up = hat === 0 || hat === 1 || hat === 7;
    const right = hat === 1 || hat === 2 || hat === 3;
    const down = hat === 3 || hat === 4 || hat === 5;
    const left = hat === 5 || hat === 6 || hat === 7;

    const buttons: boolean[] = [
      Boolean(b0 & 0x01), // 0: B (South)
      Boolean(b0 & 0x02), // 1: A (East)
      Boolean(b0 & 0x04), // 2: Y (West)
      Boolean(b0 & 0x08), // 3: X (North)
      Boolean(b0 & 0x10), // 4: L
      Boolean(b0 & 0x20), // 5: R
      Boolean(b0 & 0x40), // 6: ZL
      Boolean(b0 & 0x80), // 7: ZR
      Boolean(b1 & 0x01), // 8: Minus (Select)
      Boolean(b1 & 0x02), // 9: Plus (Start)
      Boolean(b1 & 0x04), // 10: L3
      Boolean(b1 & 0x08), // 11: R3
      up,                 // 12: D-pad Up
      down,               // 13: D-pad Down
      left,               // 14: D-pad Left
      right,              // 15: D-pad Right
      Boolean(b1 & 0x10), // 16: Home
      Boolean(b1 & 0x20), // 17: Capture
    ];

    const lx = normalizeSwitchSimpleStick16(data.getUint16(3, true));
    const ly = normalizeSwitchSimpleStick16(data.getUint16(5, true));
    const rx = normalizeSwitchSimpleStick16(data.getUint16(7, true));
    const ry = normalizeSwitchSimpleStick16(data.getUint16(9, true));

    return { buttons, axes: [lx, ly, rx, ry] };
  }

  if (reportId === 0x30 || reportId === 0x21) {
    if (data.byteLength < 11) return null;
    const rightBtns = data.getUint8(2);
    const sharedBtns = data.getUint8(3);
    const leftBtns = data.getUint8(4);

    const buttons: boolean[] = [
      Boolean(rightBtns & 0x04),  // 0: B (South)
      Boolean(rightBtns & 0x08),  // 1: A (East)
      Boolean(rightBtns & 0x01),  // 2: Y (West)
      Boolean(rightBtns & 0x02),  // 3: X (North)
      Boolean(leftBtns & 0x40),   // 4: L
      Boolean(rightBtns & 0x40),  // 5: R
      Boolean(leftBtns & 0x80),   // 6: ZL
      Boolean(rightBtns & 0x80),  // 7: ZR
      Boolean(sharedBtns & 0x01), // 8: Minus (Select)
      Boolean(sharedBtns & 0x02), // 9: Plus (Start)
      Boolean(sharedBtns & 0x08), // 10: L3
      Boolean(sharedBtns & 0x04), // 11: R3
      Boolean(leftBtns & 0x02),   // 12: D-pad Up
      Boolean(leftBtns & 0x01),   // 13: D-pad Down
      Boolean(leftBtns & 0x08),   // 14: D-pad Left
      Boolean(leftBtns & 0x04),   // 15: D-pad Right
      Boolean(sharedBtns & 0x10), // 16: Home
      Boolean(sharedBtns & 0x20), // 17: Capture
    ];

    const l0 = data.getUint8(5);
    const l1 = data.getUint8(6);
    const l2 = data.getUint8(7);
    const rawLx = l0 | ((l1 & 0x0f) << 8);
    const rawLy = (l1 >> 4) | (l2 << 4);

    const r0 = data.getUint8(8);
    const r1 = data.getUint8(9);
    const r2 = data.getUint8(10);
    const rawRx = r0 | ((r1 & 0x0f) << 8);
    const rawRy = (r1 >> 4) | (r2 << 4);

    // Full Switch 0x30 reports invert vertical stick polarity (+Y is physical Up).
    const lx = normalizeSwitchFullStick12(rawLx, false);
    const ly = normalizeSwitchFullStick12(rawLy, true);
    const rx = normalizeSwitchFullStick12(rawRx, false);
    const ry = normalizeSwitchFullStick12(rawRy, true);

    return { buttons, axes: [lx, ly, rx, ry] };
  }

  return null;
}

interface ManagedHidPad {
  readonly device: WebHidDeviceLike;
  readonly index: number;
  readonly id: string;
  readonly vendorHex: string;
  readonly productHex: string;
  buttons: GamepadButton[];
  axes: [number, number, number, number];
  timestamp: number;
  onReport: (ev: WebHidInputReportEventLike) => void;
}

const activePads = new Map<WebHidDeviceLike, ManagedHidPad>();
const changeListeners = new Set<() => void>();
let nextSlotOffset = 0;
let watcherInstalled = false;

function makeButtons(states: readonly boolean[]): GamepadButton[] {
  return states.map(pressed => ({
    pressed,
    touched: pressed,
    value: pressed ? 1 : 0,
  }));
}

function hex4(n: number): string {
  return (n & 0xffff).toString(16).padStart(4, '0').toLowerCase();
}

function notifyStateChange(): void {
  for (const cb of changeListeners) {
    try {
      cb();
    } catch {
      /* listener isolation */
    }
  }
}

const SWITCH_NEUTRAL_RUMBLE = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40] as const;
let switchPacketCounter = 0;

async function configureSwitchProBluetoothMode(device: WebHidDeviceLike): Promise<void> {
  if (device.vendorId !== NINTENDO_VENDOR_ID || typeof device.sendReport !== 'function') return;
  const sendSubcommand = async (subcmd: number, arg: number): Promise<void> => {
    const buf = new Uint8Array(11);
    buf[0] = switchPacketCounter & 0x0f;
    switchPacketCounter = (switchPacketCounter + 1) & 0x0f;
    buf.set(SWITCH_NEUTRAL_RUMBLE, 1);
    buf[9] = subcmd;
    buf[10] = arg;
    await device.sendReport!(0x01, buf);
  };
  try {
    // Switch from 0x3F button-event simple HID mode to full 60Hz 0x30 input reports,
    // and set solid Player 1 LED so the controller stops flashing pairing lights.
    await sendSubcommand(0x03, 0x30);
    await sendSubcommand(0x30, 0x01);
  } catch {
    /* device remains usable via 0x3F simple HID reports */
  }
}

async function attachHidDevice(device: WebHidDeviceLike): Promise<boolean> {
  if (!isGamepadHidDevice(device)) return false;
  if (activePads.has(device)) return true;

  try {
    if (!device.opened) {
      await device.open();
    }
  } catch {
    return false;
  }

  const vendorHex = hex4(device.vendorId);
  const productHex = hex4(device.productId);
  const name = device.productName?.trim() || 'HID Controller';
  const index = WEBHID_INDEX_BASE + nextSlotOffset++;
  const initialButtons = makeButtons(new Array<boolean>(18).fill(false));

  const managed: ManagedHidPad = {
    device,
    index,
    id: `${name} (WebHID Vendor: ${vendorHex} Product: ${productHex})`,
    vendorHex,
    productHex,
    buttons: initialButtons,
    axes: [0, 0, 0, 0],
    timestamp: typeof performance !== 'undefined' ? performance.now() : Date.now(),
    onReport(ev: WebHidInputReportEventLike) {
      const decoded = decodeSwitchHidReport(ev.reportId, ev.data);
      if (!decoded) return;
      managed.buttons = makeButtons(decoded.buttons);
      managed.axes = decoded.axes;
      managed.timestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
    },
  };

  device.addEventListener('inputreport', managed.onReport);
  activePads.set(device, managed);
  void configureSwitchProBluetoothMode(device);
  notifyStateChange();
  return true;
}

function detachHidDevice(device: WebHidDeviceLike): void {
  const managed = activePads.get(device);
  if (!managed) return;
  device.removeEventListener('inputreport', managed.onReport);
  activePads.delete(device);
  notifyStateChange();
}

/** Subscribe to WebHID controller connection / disconnection transitions. */
export function onWebHidGamepadChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/**
 * Reconnect any previously authorized WebHID controllers without prompting,
 * and install `navigator.hid` connect / disconnect listeners.
 */
export async function syncAuthorizedWebHidGamepads(): Promise<number> {
  const hid = getNavigatorHid();
  if (!hid) return 0;

  if (!watcherInstalled) {
    watcherInstalled = true;
    hid.addEventListener?.('connect', ev => {
      if (ev.device) void attachHidDevice(ev.device);
    });
    hid.addEventListener?.('disconnect', ev => {
      if (ev.device) detachHidDevice(ev.device);
    });
  }

  try {
    const devices = await hid.getDevices();
    for (const dev of devices) {
      await attachHidDevice(dev);
    }
  } catch {
    /* WebHID blocked by permissions policy or unavailable */
  }
  return activePads.size;
}

/**
 * Prompt the user via the browser's official WebHID device chooser to pair a
 * Bluetooth HID game controller (Switch Pro, Joy-Con, 8BitDo, or generic HID
 * gamepad/joystick). Must be called from a user activation gesture.
 */
export async function requestWebHidGamepad(): Promise<boolean> {
  const hid = getNavigatorHid();
  if (!hid) return false;

  try {
    // Call requestDevice synchronously before any await so transient user activation
    // is preserved in every Chromium configuration.
    const chosenPromise = hid.requestDevice({
      filters: [
        { vendorId: NINTENDO_VENDOR_ID },
        { usagePage: HID_DESKTOP_USAGE_PAGE, usage: HID_USAGE_GAMEPAD },
        { usagePage: HID_DESKTOP_USAGE_PAGE, usage: HID_USAGE_JOYSTICK },
        { usagePage: HID_DESKTOP_USAGE_PAGE, usage: HID_USAGE_MULTI_AXIS },
      ],
    });
    await syncAuthorizedWebHidGamepads();
    const chosen = await chosenPromise;
    let attachedAny = false;
    for (const dev of chosen) {
      if (await attachHidDevice(dev)) attachedAny = true;
    }
    return attachedAny || activePads.size > 0;
  } catch {
    return false;
  }
}

export interface ExternalHidGamepadFrame {
  slot: number;
  disconnected?: boolean;
  vendorId?: number;
  productId?: number;
  name?: string;
  buttonsMask?: number;
  axes?: readonly number[];
}

interface ExternalHidPad {
  readonly index: number;
  readonly id: string;
  readonly vendorHex: string;
  readonly productHex: string;
  buttons: GamepadButton[];
  axes: [number, number, number, number];
  timestamp: number;
}

const EXTERNAL_INDEX_BASE = 200;
const externalPads = new Map<number, ExternalHidPad>();

/** Ingest a native host (macOS IOHIDManager / Vite dev HMR) gamepad frame. */
export function pushExternalHidGamepadFrame(raw: unknown): void {
  if (!raw || typeof raw !== 'object') return;
  const frame = raw as ExternalHidGamepadFrame;
  if (typeof frame.slot !== 'number' || !Number.isFinite(frame.slot)) return;
  const slotKey = frame.slot & 0xffff;
  if (frame.disconnected) {
    if (externalPads.delete(slotKey)) notifyStateChange();
    return;
  }
  const mask = typeof frame.buttonsMask === 'number' ? frame.buttonsMask >>> 0 : 0;
  const states: boolean[] = [];
  for (let i = 0; i < 18; i++) {
    states.push((mask & (1 << i)) !== 0);
  }
  const srcAxes = Array.isArray(frame.axes) ? frame.axes : [];
  const axes: [number, number, number, number] = [
    clampUnit(Number(srcAxes[0] ?? 0)),
    clampUnit(Number(srcAxes[1] ?? 0)),
    clampUnit(Number(srcAxes[2] ?? 0)),
    clampUnit(Number(srcAxes[3] ?? 0)),
  ];
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const existing = externalPads.get(slotKey);
  if (existing) {
    existing.buttons = makeButtons(states);
    existing.axes = axes;
    existing.timestamp = now;
    return;
  }
  const vendorHex = hex4(typeof frame.vendorId === 'number' ? frame.vendorId : 0);
  const productHex = hex4(typeof frame.productId === 'number' ? frame.productId : 0);
  const name = typeof frame.name === 'string' && frame.name.trim() ? frame.name.trim() : 'HID Controller';
  externalPads.set(slotKey, {
    index: EXTERNAL_INDEX_BASE + (slotKey & 0xff),
    id: `${name} (HID Vendor: ${vendorHex} Product: ${productHex})`,
    vendorHex,
    productHex,
    buttons: makeButtons(states),
    axes,
    timestamp: now,
  });
  notifyStateChange();
}

/** True when at least one WebHID or native HID controller is open and active. */
export function hasConnectedWebHidGamepad(): boolean {
  return activePads.size > 0 || externalPads.size > 0;
}

function nativePadsCoverDevice(
  nativePads: ReadonlyArray<Gamepad | null>,
  vendorHex: string,
  productHex: string,
): boolean {
  if (vendorHex === '0000' && productHex === '0000') return false;
  for (const pad of nativePads) {
    if (!pad?.connected) continue;
    const id = (pad.id ?? '').toLowerCase();
    if (id.includes(vendorHex) && id.includes(productHex)) return true;
  }
  return false;
}

const NOOP_VIBRATION_ACTUATOR: GamepadHapticActuator = {
  playEffect: async () => 'complete',
  pulse: async () => false,
  reset: async () => 'complete',
};

/**
 * Snapshot active WebHID and native HID controllers as W3C `Gamepad`-compatible
 * objects, skipping any device already exposed by `navigator.getGamepads()`.
 */
export function getWebHidGamepads(nativePads: ReadonlyArray<Gamepad | null> = []): Gamepad[] {
  if (activePads.size === 0 && externalPads.size === 0) return [];
  const out: Gamepad[] = [];
  const coveredWebHid = new Set<string>();
  for (const pad of activePads.values()) {
    coveredWebHid.add(`${pad.vendorHex}:${pad.productHex}`);
    if (nativePadsCoverDevice(nativePads, pad.vendorHex, pad.productHex)) continue;
    const snapshot: Gamepad = {
      id: pad.id,
      index: pad.index,
      connected: true,
      mapping: 'standard',
      axes: pad.axes,
      buttons: pad.buttons,
      timestamp: pad.timestamp,
      hapticActuators: [],
      vibrationActuator: NOOP_VIBRATION_ACTUATOR,
    };
    out.push(snapshot);
  }
  for (const pad of externalPads.values()) {
    if (coveredWebHid.has(`${pad.vendorHex}:${pad.productHex}`)) continue;
    if (nativePadsCoverDevice(nativePads, pad.vendorHex, pad.productHex)) continue;
    const snapshot: Gamepad = {
      id: pad.id,
      index: pad.index,
      connected: true,
      mapping: 'standard',
      axes: pad.axes,
      buttons: pad.buttons,
      timestamp: pad.timestamp,
      hapticActuators: [],
      vibrationActuator: NOOP_VIBRATION_ACTUATOR,
    };
    out.push(snapshot);
  }
  return out;
}
