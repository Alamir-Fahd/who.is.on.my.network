# Integration Guide — Networking Module (`network.js`)

**Project:** Who's on My Network?  
**Module Owner:** Member 3 (Networking Logic)  
**Target Audience:** Member 1 (Frontend UI) & Member 2 (Device CRUD & Persistence)

---

## Section 1 — Module Overview

### What `network.js` Does
`network.js` is a standalone, zero-dependency ES6 module exporting a single frozen API object: `NetworkModule`. It handles all computer networking logic for the application:
- Strict IPv4 format validation and enforcement of the simulated private LAN (`192.168.1.0/24`).
- Blocking of reserved addresses (`.0` Network ID, `.1` Default Gateway, `.255` Broadcast Address).
- Automatic IP allocation classification (`Static IP` for `.2`–`.49`, `DHCP Dynamic` for `.50`–`.254`).
- 48-bit MAC address validation, uppercase colon normalization (`AA:BB:CC:DD:EE:FF`), and rejection of all-zero, broadcast, and multicast MACs.
- Duplicate IP and duplicate MAC conflict detection (with edit-safe ID exclusion).
- Local educational OUI (Organizationally Unique Identifier) hardware vendor lookup — including real-time partial lookup as the user types the first 3 octets and detection of locally administered (randomized) MAC addresses.
- Device metadata enrichment (`validateAndEnrich`) without mutating input objects.
- Promise-based simulated ARP LAN discovery (`scanLAN`) and simulated ICMP ping diagnostics (`pingDevice`).
- Real-time dashboard telemetry (`getStats`) and a general educational CIDR subnet calculator (`calculateSubnet`).

### What `network.js` Does NOT Do
- It **never** reads or writes DOM elements (no `document.getElementById`, no UI rendering).
- It **never** reads or writes `localStorage` or creates a competing device database.
- It **never** performs real OS-level ARP scans or real ICMP echo packets (browser sandboxing prohibits raw sockets).

### How It Communicates With `devices.js`
`network.js` is stateless with respect to your device list. Member 2 passes the current array of devices into `NetworkModule` functions (such as `validateAndEnrich`, `isIPAvailable`, `isMACAvailable`, `getStats`, `scanLAN`, and `pingDevice`) and receives structured, immutable results back.

---

## Section 2 — File Structure

```text
Who's on My Network?
│
├── index.html                    [Member 1 — Frontend Layout]
├── style.css                     [Member 1 — Styling]
│
├── devices.js                    [Member 2 — Device CRUD & localStorage]
│
├── network.js                    [Member 3 — Networking Engine]
├── network-tests.js              [Member 3 — Automated Test Suite]
├── network-test.html             [Member 3 — Independent Test Harness]
├── network-test.css              [Member 3 — Test Harness Styles]
│
├── INTEGRATION_GUIDE.md          [Member 3 — This Document]
└── NETWORKING_REPORT_SECTION.md  [Member 3 — Academic Report Section]
```

---

## Section 3 — How Member 1 Integrates the Module

### A. Module Import
Load your frontend script (or `devices.js`) with `type="module"` in `index.html`:

```html
<!-- Inside index.html before </body> -->
<script type="module" src="./devices.js"></script>
```

Any ES module script can import `NetworkModule` directly:

```javascript
import { NetworkModule } from "./network.js";
```

### B. LAN Status Banner
Add a status banner in `index.html`:

```html
<section id="lan-status-banner" class="lan-banner">
    <div><strong>Network:</strong> <span id="banner-network">192.168.1.0/24</span></div>
    <div><strong>Gateway:</strong> <span id="banner-gateway">192.168.1.1</span></div>
    <div><strong>Subnet Mask:</strong> <span id="banner-mask">255.255.255.0</span></div>
    <div><strong>Online Devices:</strong> <span id="banner-online">0</span></div>
    <div><strong>Available IPs:</strong> <span id="banner-available">253</span></div>
</section>
```

Update it whenever devices change:

```javascript
import { NetworkModule } from "./network.js";

export function updateStatusBanner(devices) {
    const stats = NetworkModule.getStats(devices);
    document.getElementById("banner-network").textContent = `${stats.networkAddress}${stats.cidr}`;
    document.getElementById("banner-gateway").textContent = stats.gateway;
    document.getElementById("banner-mask").textContent = stats.subnetMask;
    document.getElementById("banner-online").textContent = String(stats.onlineDevices);
    document.getElementById("banner-available").textContent = String(stats.availableIPs);
}
```

### C. Real-Time OUI Vendor Preview Badge
Add a MAC input and vendor badge to your Add/Edit Device form:

```html
<div class="form-group">
    <label for="mac-input">MAC Address</label>
    <input id="mac-input" type="text" placeholder="A8:5B:78:12:34:56" autocomplete="off">
    <span id="vendor-badge" class="badge badge-neutral">Enter MAC to detect vendor</span>
</div>
```

Attach an `input` event listener so vendor lookup runs immediately as the user types (no need to wait for form submission):

```javascript
import { NetworkModule } from "./network.js";

const macInput = document.getElementById("mac-input");
const vendorBadge = document.getElementById("vendor-badge");

macInput.addEventListener("input", (event) => {
    const value = event.target.value;
    const result = NetworkModule.lookupVendor(value);

    if (result.found) {
        vendorBadge.textContent = `${result.vendor} (${result.oui})`;
        vendorBadge.className = "badge badge-success";
    } else if (result.isLocallyAdministered) {
        vendorBadge.textContent = "Randomized / Locally Administered MAC";
        vendorBadge.className = "badge badge-warning";
    } else if (result.isPartial) {
        vendorBadge.textContent = "Enter at least 3 octets (e.g., A8:5B:78)";
        vendorBadge.className = "badge badge-neutral";
    } else {
        vendorBadge.textContent = result.vendor; // "Unknown Vendor"
        vendorBadge.className = "badge badge-muted";
    }
});
```

### D. Scan Network Button (Simulated ARP Discovery)
> **Note:** `scanLAN()` is a transparent **educational ARP discovery simulator** because browsers cannot inspect the OS ARP table.

```html
<button id="scan-network-btn" type="button">Scan Network (Simulated)</button>
<span id="scan-feedback"></span>
```

```javascript
import { NetworkModule } from "./network.js";

const scanBtn = document.getElementById("scan-network-btn");
const scanFeedback = document.getElementById("scan-feedback");

scanBtn.addEventListener("click", async () => {
    scanBtn.disabled = true;
    scanFeedback.textContent = "Scanning 192.168.1.0/24...";

    try {
        const result = await NetworkModule.scanLAN({
            includeOffline: true,
            simulatedDelay: true,
            existingDevices: getCurrentDevices(), // Provided by Member 2
            onProgress: (p) => {
                scanFeedback.textContent = `Scanning... ${p.percentage}%`;
            }
        });

        if (!result.success) {
            scanFeedback.textContent = result.error.message;
            return;
        }

        // Pass result.devices to Member 2's persistence function
        saveDiscoveredDevices(result.devices);
        scanFeedback.textContent = `Discovered ${result.discoveredCount} new device(s) (${result.skippedDuplicates} skipped).`;
    } finally {
        scanBtn.disabled = false;
    }
});
```

### E. Ping Interface (Simulated ICMP)
```html
<div class="ping-panel">
    <input id="ping-ip-input" type="text" placeholder="192.168.1.10">
    <button id="ping-run-btn" type="button">Ping</button>
    <pre id="ping-output"></pre>
</div>
```

```javascript
import { NetworkModule } from "./network.js";

document.getElementById("ping-run-btn").addEventListener("click", async () => {
    const ip = document.getElementById("ping-ip-input").value;
    const output = document.getElementById("ping-output");
    output.textContent = `Pinging ${ip}...`;

    const res = await NetworkModule.pingDevice(ip, {
        count: 4,
        devices: getCurrentDevices(),
        simulatedDelay: true
    });

    if (!res.success) {
        output.textContent = `Error: ${res.error.message}`;
        return;
    }

    output.textContent = [
        ...res.logs,
        "",
        `Sent: ${res.transmitted}, Received: ${res.received}, Lost: ${res.lost} (${res.packetLoss}% loss)`,
        res.averageLatency !== null
            ? `Latency (ms): min=${res.minLatency}, avg=${res.averageLatency}, max=${res.maxLatency}`
            : "Host unreachable."
    ].join("\n");
});
```

---

## Section 4 — How Member 2 Integrates the Module (`devices.js`)

Import `NetworkModule` at the top of `devices.js`:

```javascript
import { NetworkModule } from "./network.js";
```

### 1. Adding a Device
```javascript
export function addDevice(rawDevice, existingDevices) {
    const result = NetworkModule.validateAndEnrich(
        rawDevice,
        existingDevices
    );

    if (!result.valid) {
        console.error("Validation failed:", result.errors);
        return result; // { valid: false, errors: [...], warnings: [], device: null }
    }

    const updatedDevices = [...existingDevices, result.device];
    // Persist updatedDevices to localStorage using your CRUD storage helper
    return {
        ...result,
        devices: updatedDevices
    };
}
```

### 2. Editing an Existing Device
Always preserve `device.id` when editing so `validateAndEnrich` excludes the device itself from IP/MAC duplicate conflict checks:

```javascript
export function updateDevice(editedDevice, existingDevices) {
    const result = NetworkModule.validateAndEnrich(
        editedDevice, // Must retain the original editedDevice.id
        existingDevices
    );

    if (!result.valid) {
        return result;
    }

    const updatedDevices = existingDevices.map((d) =>
        String(d.id) === String(editedDevice.id) ? result.device : d
    );
    // Persist updatedDevices to localStorage
    return { ...result, devices: updatedDevices };
}
```

### 3. Deleting a Device & Refreshing Network Statistics
```javascript
export function deleteDevice(deviceId, existingDevices) {
    const updatedDevices = existingDevices.filter(
        (d) => String(d.id) !== String(deviceId)
    );
    // Persist updatedDevices to localStorage
    const stats = NetworkModule.getStats(updatedDevices);
    return { devices: updatedDevices, stats };
}
```

### 4. Checking IP and MAC Conflicts Independently
```javascript
const ipCheck = NetworkModule.isIPAvailable("192.168.1.25", existingDevices, editingId);
if (!ipCheck.available) {
    // ipCheck.code -> "IP_CONFLICT" | "RESERVED_GATEWAY" | "OUT_OF_SUBNET" | ...
    // ipCheck.message -> Human-readable error string
}

const macCheck = NetworkModule.isMACAvailable("a8-5b-78-12-34-56", existingDevices, editingId);
if (!macCheck.available) {
    // macCheck.code -> "MAC_CONFLICT" | "BROADCAST_MAC" | "MULTICAST_MAC" | ...
}
```

### 5. Performing a Simulated LAN Scan
```javascript
const scanResult = await NetworkModule.scanLAN({
    existingDevices
});
// scanResult.devices contains only newly discovered non-duplicate enriched devices
```

### 6. Performing a Simulated Ping
```javascript
const pingResult = await NetworkModule.pingDevice(
    "192.168.1.10",
    {
        count: 4,
        devices: existingDevices
    }
);
```

### 7. Refreshing Telemetry Statistics
```javascript
const stats = NetworkModule.getStats(existingDevices);
/*
{
    totalDevices: 7,
    onlineDevices: 5,
    offlineDevices: 2,
    availableIPs: 246,
    allocatedIPs: 7,
    totalUsableHosts: 253,
    networkAddress: "192.168.1.0",
    broadcastAddress: "192.168.1.255",
    gateway: "192.168.1.1",
    subnetMask: "255.255.255.0",
    cidr: "/24",
    networkRange: "192.168.1.2 - 192.168.1.254",
    utilizationPercentage: 2.77
}
*/
```

---

## Section 5 — Device Object Schema

| Field | Category | Type | Example |
|---|---|---|---|
| `id` | Original / CRUD | `string \| number` | `"device-001"` |
| `name` | Original (Required) | `string` | `"Office Laptop"` |
| `type` | Original (Optional, defaults `"Unknown"`) | `string` | `"Laptop"` |
| `ip` | Original (Required, validated) | `string` | `"192.168.1.25"` |
| `mac` | Original (Required, normalized) | `string` | `"A8:5B:78:12:34:56"` |
| `vendor` | Enriched (Automatic) | `string` | `"Apple"` |
| `oui` | Enriched (Automatic) | `string \| null` | `"A8:5B:78"` |
| `isLocallyAdministeredMAC` | Enriched (Automatic) | `boolean` | `false` |
| `ipClass` | Enriched (Automatic) | `string` | `"Private IPv4 - Class C"` |
| `ipType` | Enriched (Automatic) | `string` | `"Private IPv4"` |
| `allocationMethod` | Enriched (Automatic) | `"Static IP" \| "DHCP Dynamic"` | `"Static IP"` |
| `gateway` | Enriched (Automatic) | `string` | `"192.168.1.1"` |
| `subnetMask` | Enriched (Automatic) | `string` | `"255.255.255.0"` |
| `cidr` | Enriched (Automatic) | `string` | `"/24"` |
| `connectionStatus` | Enriched / Optional | `"Online" \| "Offline"` | `"Online"` |
| `latency` | Enriched (Simulated) | `number \| null` | `8` (`null` when Offline) |
| `connectionQuality` | Enriched (Simulated) | `string` | `"Excellent"` |
| `isSimulated` | Enriched (Metadata) | `boolean` | `true` |
| `lastSeen` | Enriched / Optional | `string` (ISO 8601) | `"2026-11-30T10:00:00.000Z"` |

---

## Section 6 — Error Handling

### Validation Errors (`validateAndEnrich`)
Returns `{ valid: false, errors: [{ field, code, message }], warnings: [], device: null }`.

| Error Code | Field | Meaning |
|---|---|---|
| `INVALID_DEVICE_OBJECT` | `device` | Input is null, array, or non-object |
| `INVALID_DEVICE_NAME` | `name` | Missing or whitespace-only device name |
| `INVALID_IP_TYPE` / `EMPTY_IP` / `INVALID_OCTET_COUNT` / `INVALID_OCTET_FORMAT` / `INVALID_OCTET_VALUE` / `LEADING_ZERO_OCTET` | `ip` | Malformed IPv4 string |
| `OUT_OF_SUBNET` | `ip` | Address is outside `192.168.1.0/24` |
| `RESERVED_NETWORK_ID` | `ip` | `192.168.1.0` cannot be assigned |
| `RESERVED_GATEWAY` | `ip` | `192.168.1.1` is reserved for gateway |
| `RESERVED_BROADCAST` | `ip` | `192.168.1.255` is reserved for broadcast |
| `IP_CONFLICT` | `ip` | IP is already assigned to another device |
| `INVALID_MAC_TYPE` / `EMPTY_MAC` / `INVALID_MAC_FORMAT` | `mac` | Malformed 48-bit MAC |
| `ALL_ZERO_MAC` | `mac` | `00:00:00:00:00:00` rejected |
| `BROADCAST_MAC` | `mac` | `FF:FF:FF:FF:FF:FF` rejected |
| `MULTICAST_MAC` | `mac` | Multicast/group MAC (odd first octet) rejected |
| `MAC_CONFLICT` | `mac` | Normalized MAC is already assigned to another device |

### Operation Errors (`scanLAN`, `pingDevice`, `calculateSubnet`)
Returns `{ success: false, error: { code, message } }`. Common codes: `INVALID_OPTIONS`, `INVALID_PACKET_COUNT`, `INVALID_PREFIX_LENGTH`, `OUT_OF_SUBNET`, `RESERVED_NETWORK_ID`, `RESERVED_BROADCAST`.

---

## Section 7 — Browser Compatibility and Execution

Because `network.js` uses native **JavaScript ES Modules** (`export` / `import`), opening `index.html` or `network-test.html` directly via the `file://` protocol will trigger browser CORS restrictions and fail to load the module.

Run the project through any lightweight local static HTTP server (no backend required):
- **VS Code Live Server:** Right-click `index.html` or `network-test.html` → *Open with Live Server*.
- **Python 3:** `python3 -m http.server 8080` then visit `http://localhost:8080/network-test.html`.
- **Node.js:** `npx serve .`

---

## Section 8 — Security and Technical Limitations

1. **Simulated ARP Scanning:** Browsers run in a strict security sandbox and cannot send raw Ethernet/ARP frames or read the host OS ARP cache. `scanLAN()` simulates realistic `/24` LAN discovery for educational demonstration.
2. **Simulated ICMP Ping:** Standard browser JavaScript cannot construct raw ICMP echo packets. `pingDevice()` simulates realistic RTT replies, timeouts, and packet loss statistics.
3. **Local OUI Dictionary:** `network.js` ships with a curated offline educational OUI reference covering 22 major manufacturers. It is not the full IEEE MA-L database.
4. **MAC Address Randomization:** Modern iOS, Android, Windows, and macOS devices frequently use Locally Administered Addresses (bit 1 of the first octet = 1) for privacy. `lookupVendor()` detects this condition and avoids falsely attributing a hardware vendor.
5. **`localStorage` Limitations:** Browser `localStorage` is per-origin, synchronous, and limited to ~5 MB. Member 2 owns all storage keys; `network.js` never touches `localStorage`.

---

## Section 9 — Exact Integration Checklist

### Member 1 (Frontend UI)
- [ ] Load main entry script with `<script type="module" src="./devices.js"></script>`.
- [ ] Add LAN Status Banner elements and connect them to `NetworkModule.getStats(devices)`.
- [ ] Attach an `input` listener on the MAC input field calling `NetworkModule.lookupVendor(mac)` to update the live vendor badge.
- [ ] Connect the "Scan Network" button to `await NetworkModule.scanLAN({ existingDevices })` with a loading state and clear "Simulated" label.
- [ ] Connect the Ping interface to `await NetworkModule.pingDevice(ip, { count, devices })` and render terminal logs using `textContent`.
- [ ] Display validation errors returned by `validateAndEnrich()` next to the relevant form fields.

### Member 2 (Device CRUD — `devices.js`)
- [ ] Import `{ NetworkModule } from "./network.js"` at the top of `devices.js`.
- [ ] Call `NetworkModule.validateAndEnrich(device, existingDevices)` before creating any new device.
- [ ] Preserve `device.id` when calling `NetworkModule.validateAndEnrich(editedDevice, existingDevices)` during updates so editing does not self-conflict.
- [ ] Save `result.device` (the enriched copy) into `localStorage` rather than the raw unvalidated form object.
- [ ] Pass `existingDevices` into `NetworkModule.scanLAN({ existingDevices })` and append only `result.devices` to avoid duplicate records.
- [ ] Recompute dashboard counters via `NetworkModule.getStats(devices)` after every add, edit, delete, or scan operation.
