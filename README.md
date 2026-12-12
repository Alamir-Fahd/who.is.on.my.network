# Who's on My Network? — Networking Module

A zero-dependency, browser-compatible ES6+ networking engine (`NetworkModule`) for **"Who's on My Network?"**, paired with an interactive browser test harness, a 55-assertion automated test suite, integration documentation, and a technical report.

> **Simulation Notice:** Browser security sandboxing prohibits raw Layer 2 ARP frames and Layer 3 ICMP sockets. `scanLAN()` and `pingDevice()` operate as transparent educational simulators over a modeled `192.168.1.0/24` private LAN.

---

## Core Capabilities (`network.js`)

- **IPv4 & Subnet Enforcement:** Strict dotted-decimal validation (rejects out-of-range octets, negative values, non-numeric strings, and leading zeros) scoped to `192.168.1.0/24`.
- **Reserved Address Blocking:** Protects `.0` (Network ID), `.1` (Default Gateway), and `.255` (Broadcast Address), leaving **253** assignable host addresses (`.2`–`.254`).
- **Allocation Classification:** Automatically classifies `.2`–`.49` as `Static IP` and `.50`–`.254` as `DHCP Dynamic`.
- **MAC Validation & Normalization:** Supports colon (`AA:BB:CC:DD:EE:FF`), hyphen (`AA-BB-CC-DD-EE-FF`), Cisco dotted (`AABB.CCDD.EEFF`), and bare hex (`AABBCCDDEEFF`) inputs; normalizes to uppercase colon format and rejects all-zero, broadcast, and multicast addresses.
- **Conflict Detection:** Edit-safe `isIPAvailable()` and `isMACAvailable()` checks with `excludeId` support.
- **OUI Vendor Lookup:** Offline 22-vendor OUI dictionary with real-time 3-octet partial lookup and Locally Administered Address (LAA / randomized MAC) detection.
- **Simulated Diagnostics:** Promise-based `scanLAN()` (ARP discovery simulator) and `pingDevice()` (ICMP RTT, jitter, packet loss, and timeout simulator).
- **Telemetry & CIDR Math:** `getStats()` for real-time pool utilization and `calculateSubnet()` for arbitrary `/0`–`/32` CIDR calculations.

---

## Repository Structure

```text
.
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md   # Standardized PR checklist
│   └── workflows/
│       └── test.yml               # GitHub Actions CI running automated tests
├── network.js                     # Core NetworkModule ES6+ engine (Member 3)
├── network-tests.js               # 55-assertion automated test suite (Browser + Node)
├── network-test.html              # Independent browser test harness
├── network-test.css               # Test harness styling
├── INTEGRATION_GUIDE.md           # Integration contract for Frontend & CRUD teams
├── NETWORKING_REPORT_SECTION.md   # Academic technical report section
├── package.json                   # ESM config & npm test script
└── .gitignore                     # Standard ignores
```

---

## Quick Start

### Run Automated Tests (Node.js)
```bash
npm test
# or directly:
node network-tests.js
```

### Run Interactive Browser Test Harness
Because `network.js` uses native ES Modules (`import`/`export`), serve the directory over HTTP rather than opening via `file://`:

```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080/network-test.html`.

---

## Documentation

- **[Integration Guide](INTEGRATION_GUIDE.md)** — API usage, device schema, error codes, and checklists for Frontend (`index.html`) and CRUD (`devices.js`) integration.
- **[Technical Report Section](NETWORKING_REPORT_SECTION.md)** — Networking theory, subnetting math, OUI/LAA handling, and test validation summary.
