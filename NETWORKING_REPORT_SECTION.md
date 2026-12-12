# Networking Module Technical Report Section
## Project: "Who's on My Network?"

---

## 1. Introduction

Modern Local Area Networks (LANs) connect diverse devices—laptops, smartphones, smart TVs, printers, and IoT sensors—that must coexist without address collisions or configuration errors. In **"Who's on My Network?"**, the **Networking Module** (`network.js`) serves as the core domain engine responsible for enforcing fundamental TCP/IP and Ethernet rules.

Rather than mixing networking calculations with HTML presentation or `localStorage` persistence, the networking module is engineered as a standalone, zero-dependency JavaScript ES6 module (`NetworkModule`). It validates IPv4 and MAC addresses, enforces private subnet boundaries, detects address conflicts, identifies hardware manufacturers through Organizationally Unique Identifiers (OUIs), computes real-time network telemetry, and provides transparent educational simulations of ARP device discovery and ICMP ping diagnostics.

---

## 2. Local Area Network (LAN)

A **Local Area Network (LAN)** (*الشبكة المحلية*) is a computer network that interconnects **network devices** (*أجهزة الشبكة*) within a limited geographic area such as a home, classroom, or office building. **Network communication** (*الاتصال الشبكي*) within a LAN relies on two complementary addressing layers:

1. **Logical Addressing (Layer 3 — IPv4):** Enables packet routing and host identification across IP networks.
2. **Physical Addressing (Layer 2 — MAC):** Identifies individual network interface controllers (NICs) on the local broadcast domain so Ethernet or Wi-Fi switches can deliver frames directly to the target hardware.

Because **"Who's on My Network?"** is a client-side web application built purely with HTML5, CSS3, and Vanilla JavaScript, browser security policies prevent direct access to the host operating system's network interfaces or Layer 2 frames. Consequently, the application models a realistic **simulated private LAN** (`192.168.1.0/24`) that accurately enforces real-world networking rules while remaining safe, portable, and executable in any modern web browser.

**Key Arabic Terminology:**
- Local Area Network = **الشبكة المحلية**
- Network Device = **جهاز الشبكة**
- Network Communication = **الاتصال الشبكي**

---

## 3. IPv4 Addressing

An **IPv4 Address** (*الإصدار الرابع من بروتوكول الإنترنت — عنوان بروتوكول الإنترنت*) is a 32-bit **logical address** (*العنوان المنطقي*) represented in dotted-decimal notation as four 8-bit octets separated by periods (for example, `192.168.1.25`). Each octet represents a decimal value from `0` to `255` (`00000000` to `11111111` in binary).

Under **RFC 1918**, specific IPv4 ranges are reserved as **private IP addresses** (*عناوين IP الخاصة*) for internal LANs and are not routable on the public Internet:
- `10.0.0.0/8` (10.0.0.0 – 10.255.255.255)
- `172.16.0.0/12` (172.16.0.0 – 172.31.255.255)
- `192.168.0.0/16` (192.168.0.0 – 192.168.255.255)

### Selection of `192.168.1.0/24`
This project enforces the `192.168.1.0/24` private subnet because it is the most widely recognized default residential and small-office LAN range. While it is often described using the historical **Class C** terminology, modern IP networking uses **Classless Inter-Domain Routing (CIDR)** rather than legacy classful boundaries. In `network.js`, `validateIPv4()` strictly enforces four decimal octets in `0–255` and rejects malformed inputs such as out-of-range octets (`256`), non-numeric strings, missing/extra octets, and ambiguous leading-zero octets (e.g., `192.168.01.10`).

**Key Arabic Terminology:**
- IP Address = **عنوان بروتوكول الإنترنت**
- IPv4 = **الإصدار الرابع من بروتوكول الإنترنت**
- Logical Address = **العنوان المنطقي**
- Private IP = **عنوان IP خاص**

---

## 4. Subnetting

**Subnetting** (*تقسيم الشبكات*) divides an IP address space into logical subnetworks using a **Subnet Mask** (*قناع الشبكة الفرعية*) or equivalent **CIDR prefix length** (such as `/24`). The mask separates the **network portion** (first 24 bits) from the **host portion** (last 8 bits).

### Project LAN Configuration & Mathematical Breakdown

| Parameter | Value | Description |
|---|---|---|
| Network Address (*عنوان الشبكة*) | `192.168.1.0` | Identifies the subnet itself; cannot be assigned to a host |
| Subnet Mask (*قناع الشبكة الفرعية*) | `255.255.255.0` | 24 network bits (`11111111.11111111.11111111.00000000`) |
| CIDR Notation | `/24` | 24-bit network prefix; $32 - 24 = 8$ host bits |
| Default Gateway (*البوابة الافتراضية*) | `192.168.1.1` | Reserved for the LAN router connecting to external networks |
| Broadcast Address (*عنوان البث*) | `192.168.1.255` | Reaches all hosts on the subnet; cannot be assigned to a host |
| Assignable Host Range | `192.168.1.2 – 192.168.1.254` | Valid device IP pool |

**Host Capacity Calculation:**
- Total IPv4 addresses in a `/24` subnet: $2^{32-24} = 2^8 = 256$
- Reserved Network ID (`.0`) and Broadcast Address (`.255`): $2$
- Reserved Default Gateway (`.1`): $1$
- **Available assignable device host addresses:**

$$256 - 2 - 1 = 253$$

### Static IP vs. DHCP Dynamic Allocation
To model realistic enterprise and home router pools, `network.js` automatically classifies every valid host IP based on its final octet:
- **Static IP (`192.168.1.2 – 192.168.1.49`):** Manually reserved range typically used for servers, printers, workstations, and network infrastructure.
- **DHCP Dynamic (`192.168.1.50 – 192.168.1.254`):** Pool dynamically leased by a **DHCP** (*بروتوكول التهيئة الآلية للمضيف*) server to transient client devices.

In addition to enforcing the fixed `/24` LAN, the module provides `calculateSubnet(ip, prefixLength)` using unsigned 32-bit bitwise operations to calculate arbitrary CIDR subnets (`/0` through `/32`) for educational demonstration.

**Key Arabic Terminology:**
- Subnetting = **تقسيم الشبكات**
- Subnet Mask = **قناع الشبكة الفرعية**
- Network Address = **عنوان الشبكة**
- Broadcast Address = **عنوان البث**
- Default Gateway = **البوابة الافتراضية**
- DHCP = **بروتوكول التهيئة الآلية للمضيف**

---

## 5. MAC Address and Physical Addressing

A **MAC Address** (*عنوان التحكم بالوصول إلى الوسائط*) is a 48-bit **physical address** (*العنوان الفيزيائي*) burned into or configured on a network interface card. It is represented as six hexadecimal octets (12 hex digits), commonly written in colon-separated (`AA:BB:CC:DD:EE:FF`), hyphen-separated (`AA-BB-CC-DD-EE-FF`), Cisco dot-separated (`AABB.CCDD.EEFF`), or bare (`AABBCCDDEEFF`) notation.

### Validation, Normalization, and Special Addresses
The networking module's `validateMAC()` and `normalizeMAC()` functions enforce the following Layer 2 rules:
1. **Normalization:** All valid input formats are converted to canonical uppercase colon-separated form (`AA:BB:CC:DD:EE:FF`), enabling reliable case-insensitive **duplicate MAC detection** across devices.
2. **Unicast (*اتصال أحادي الوجهة*) Enforcement:** The least significant bit (bit 0) of the first octet distinguishes unicast (`0`) from **multicast** (*اتصال متعدد الوجهات*) (`1`) addresses. Multicast MACs (e.g., `01:00:5E:00:00:01`) are rejected for individual device records.
3. **Reserved Rejection:** Both the all-zero MAC (`00:00:00:00:00:00`) and the Layer 2 **broadcast** (*البث العام*) MAC (`FF:FF:FF:FF:FF:FF`) are blocked from assignment.

**Key Arabic Terminology:**
- MAC Address = **عنوان التحكم بالوصول إلى الوسائط**
- Physical Address = **العنوان الفيزيائي**
- Unicast = **اتصال أحادي الوجهة**
- Multicast = **اتصال متعدد الوجهات**
- Broadcast = **البث العام**

---

## 6. OUI Manufacturer Identification

An **Organizationally Unique Identifier (OUI)** (*المعرّف الفريد للمنظمة*) consists of the first 24 bits (first three octets) of a traditional 48-bit universally administered MAC address. The IEEE Registration Authority assigns OUIs to hardware **manufacturers** (*الشركات المصنّعة*) so that **vendor identification** (*تحديد الشركة المصنّعة*) can be inferred from a device's MAC address (for example, `A8:5B:78` identifies Apple, and `B8:27:EB` identifies Raspberry Pi).

### Local Lookup Dictionary & Real-Time Detection
`network.js` embeds a curated local educational OUI dictionary covering 22 major manufacturers (Apple, Samsung, Dell, HP, Intel, TP-Link, Cisco, ASUS, Lenovo, Microsoft, Huawei, Xiaomi, Raspberry Pi, Sony, LG, Google, Amazon, Ubiquiti, Netgear, Broadcom, Qualcomm, and Realtek) with zero external API dependencies. `lookupVendor(mac)` supports live detection as soon as the user enters the first three octets. Unrecognized prefixes cleanly return `"Unknown Vendor"`.

### MAC Randomization Limitation
Modern operating systems (iOS, Android, macOS, Windows) frequently randomize Wi-Fi MAC addresses to protect user privacy. Randomized addresses set the second-least-significant bit (bit 1) of the first octet to `1`, marking them as **Locally Administered Addresses (LAAs)**. `lookupVendor()` explicitly inspects this bit (`(firstOctet & 0x02) === 0x02`), alerts the user that the MAC is locally administered, and refuses to falsely attribute a hardware manufacturer.

**Key Arabic Terminology:**
- Organizationally Unique Identifier (OUI) = **المعرّف الفريد للمنظمة**
- Manufacturer = **الشركة المصنّعة**
- Vendor Identification = **تحديد الشركة المصنّعة**

---

## 7. ARP and Device Discovery

The **Address Resolution Protocol (ARP)** (*بروتوكول تحليل العناوين*) resolves a known Layer 3 IPv4 address into its corresponding Layer 2 MAC address (**IP-to-MAC mapping** / *ربط عنوان IP بعنوان MAC*) on a local Ethernet or Wi-Fi segment.

In a real LAN **device discovery** (*اكتشاف الأجهزة*) scan:
1. A scanner broadcasts an ARP Request frame (`Who has 192.168.1.X? Tell 192.168.1.Y`) to `FF:FF:FF:FF:FF:FF`.
2. The active host owning `192.168.1.X` responds with a unicast ARP Reply containing its MAC address.
3. The scanner populates its ARP table with discovered IP-to-MAC pairs.

### Browser Sandboxing and Educational Simulation
Web browsers prohibit JavaScript from crafting raw Ethernet/ARP frames or reading the host OS ARP cache to prevent local network reconnaissance attacks from untrusted websites. Accordingly, `NetworkModule.scanLAN()` implements a transparent Promise-based **ARP Scan Simulator** (`mode: "SIMULATED_ARP_SCAN"`) that progressively discovers realistic sample LAN hosts (while keeping the gateway separate from ordinary hosts), enriches each device's metadata, and automatically skips devices already present in the application's collection to prevent duplicates.

**Key Arabic Terminology:**
- ARP = **بروتوكول تحليل العناوين**
- Device Discovery = **اكتشاف الأجهزة**
- IP-to-MAC Mapping = **ربط عنوان IP بعنوان MAC**

---

## 8. ICMP and Ping Simulation

The **Internet Control Message Protocol (ICMP)** (*بروتوكول رسائل التحكم عبر الإنترنت*) is a network-layer diagnostic protocol used by routers and hosts to report errors and test reachability. The **Ping** (*اختبار الاتصال*) utility transmits ICMP Echo Request messages to a target IP address and measures the round-trip **latency** (*زمن الاستجابة*) of returning ICMP Echo Replies, as well as **packet loss** (*فقدان الحزم*) and **timeout** (*انتهاء المهلة*) events when a host is unreachable.

Because standard browser JavaScript cannot emit raw ICMP packets, `NetworkModule.pingDevice(ip, options)` implements a transparent educational simulator (`mode: "SIMULATED_ICMP"`). It validates the target IP and packet count (`1–20`), rejects reserved network/broadcast addresses, allows pinging the default gateway (`192.168.1.1`) as well as online/offline hosts, generates realistic ICMP-style terminal logs (`Reply from ... bytes=32 time=Xms TTL=64` or `Request timed out.`), and computes minimum, average, and maximum latency without division-by-zero errors when 100% packet loss occurs.

**Key Arabic Terminology:**
- ICMP = **بروتوكول رسائل التحكم عبر الإنترنت**
- Ping = **اختبار الاتصال**
- Latency = **زمن الاستجابة**
- Packet Loss = **فقدان الحزم**
- Timeout = **انتهاء المهلة**

---

## 9. Network Telemetry

`NetworkModule.getStats(devices)` computes real-time dashboard metrics from the active device list:
- **Total, Online, and Offline Device Counts**
- **Allocated IPs** (unique valid host IPs within `192.168.1.2 – 192.168.1.254`)
- **Available IP Pool:** `253 - allocatedIPs`
- **Subnet Utilization Percentage:**

$$\text{Utilization (\%)} = \left(\frac{\text{Allocated IPs}}{253}\right) \times 100$$

To maintain telemetry integrity, `getStats()` ignores duplicate IPs, malformed strings, out-of-subnet addresses, and reserved addresses (`.0`, `.1`, `.255`) so corrupted entries cannot distort pool availability.

---

## 10. Implementation Architecture

The project applies a clean **Separation of Concerns** across four independent layers:
1. **Frontend Presentation (`index.html`, `style.css` — Member 1):** Layout, forms, visual indicators, and event listeners.
2. **Device Management & Persistence (`devices.js` — Member 2):** CRUD operations and `localStorage` state management.
3. **Networking Engine (`network.js` — Member 3):** Pure, stateless ES6 networking validation, enrichment, OUI lookup, telemetry, subnet math, and educational simulators.
4. **Independent Verification Harness (`network-test.html`, `network-test.css`, `network-tests.js` — Member 3):** Self-contained dashboard and automated test runner that verifies `network.js` without depending on UI or CRUD modules.

---

## 11. Testing and Validation

The networking module is verified through both an interactive browser test harness (`network-test.html`) and an automated test suite (`network-tests.js`) containing **55 automated assertions** covering:
- IPv4 strict format checks (valid hosts, out-of-range octets, negative numbers, non-numeric octets, missing/extra octets, leading zeros, reserved `.0`/`.1`/`.255`, out-of-subnet rejection).
- MAC validation and normalization across colon, hyphen, Cisco dotted, and bare hex formats, plus rejection of all-zero, broadcast, and multicast MACs.
- Duplicate IP/MAC conflict detection across case/format variations and edit-safe self-ID exclusion.
- OUI vendor lookup (known vendors, real-time 3-octet partial lookups, unknown vendors, locally administered randomized MAC detection).
- Metadata enrichment (Static vs. DHCP boundary accuracy at `.2`, `.49`, `.50`, `.254`, non-mutation of input objects, online/offline latency handling).
- Simulated ARP scan Promise behavior, duplicate suppression, and offline filtering.
- Simulated ICMP ping replies, gateway reachability, offline/unassigned 100% packet loss timeouts, and invalid parameter rejection.
- Network telemetry math and general CIDR subnet calculations (`/24`, `/26`, invalid prefix rejection).

All **55 / 55** automated tests passed (`100%` pass rate) with zero runtime errors.

---

## 12. Technical Limitations and Future Improvements

### Current Limitations
- **Simulated ARP & ICMP:** Browser security restrictions prevent genuine Layer 2 ARP scanning and Layer 3 ICMP echo transmission.
- **Local OUI Subset:** The offline dictionary covers 22 major vendors rather than the full 30,000+ IEEE MA-L registry.
- **MAC Randomization:** Privacy-preserving randomized MACs limit hardware vendor attribution.

### Future Improvements
1. **Backend / Native Network Agent:** Pair the web UI with a lightweight local Node.js, Python, or Go service authorized to execute real ARP table queries and native ICMP pings.
2. **Synchronized IEEE OUI Registry:** Periodically import the official IEEE `oui.csv` database into an indexed local cache.
3. **Live DHCP Lease & Router Integration:** Query real router APIs (e.g., SNMP, UPnP, or OpenWrt/UniFi APIs) to display actual DHCP lease expirations, signal strength, and bandwidth utilization.

---

## 13. Conclusion

The Networking Module delivers a clean, well-tested, and educationally transparent foundation for **"Who's on My Network?"**. By strictly enforcing IPv4 subnetting, MAC physical addressing, OUI vendor identification, conflict prevention, and accurate telemetry inside an isolated ES6 module, it allows teammates to integrate networking intelligence with minimal coupling while clearly demonstrating real-world LAN fundamentals in an accessible browser environment.
