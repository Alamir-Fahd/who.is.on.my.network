/**
 * @fileoverview Automated Test Suite for NetworkModule (network.js)
 *
 * Exports `runNetworkTestSuite()` so it can run seamlessly in both:
 * 1. The browser test harness (network-test.html)
 * 2. Node.js CLI (`node network-tests.js`) for continuous verification
 */

import { NetworkModule } from "./network.js";

/**
 * Simple assertion helper that throws a descriptive Error on failure.
 *
 * @param {boolean} condition
 * @param {string} message
 */
function assert(condition, message) {
    if (!condition) {
        throw new Error(message || "Assertion failed");
    }
}

/**
 * Strict equality assertion helper.
 *
 * @param {*} actual
 * @param {*} expected
 * @param {string} message
 */
function assertEqual(actual, expected, message) {
    if (actual !== expected) {
        throw new Error(
            `${message || "Equality assertion failed"}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
        );
    }
}

/**
 * Executes the full automated test suite against the exported NetworkModule.
 *
 * @returns {Promise<{
 *   total: number,
 *   passed: number,
 *   failed: number,
 *   passPercentage: number,
 *   allPassed: boolean,
 *   results: Array<{ category: string, name: string, passed: boolean, error: string|null }>
 * }>}
 */
export async function runNetworkTestSuite() {
    const tests = [];

    function test(category, name, fn) {
        tests.push({ category, name, fn });
    }

    // ------------------------------------------------------------------------
    // 1. IPv4 VALIDATION & SUBNET ENFORCEMENT TESTS
    // ------------------------------------------------------------------------
    test("IPv4", "Accepts valid host IPv4 address (192.168.1.10)", () => {
        const res = NetworkModule.validateIPv4("192.168.1.10");
        assertEqual(res.valid, true, "Should be valid");
        assertEqual(res.ip, "192.168.1.10", "IP should match");
    });

    test("IPv4", "Rejects octet greater than 255 (256.168.1.10)", () => {
        const res = NetworkModule.validateIPv4("256.168.1.10");
        assertEqual(res.valid, false, "Should be invalid");
    });

    test("IPv4", "Rejects octet 999 (192.168.1.999)", () => {
        const res = NetworkModule.validateIPv4("192.168.1.999");
        assertEqual(res.valid, false, "Should be invalid");
    });

    test("IPv4", "Rejects negative octet (-1.168.1.10)", () => {
        const res = NetworkModule.validateIPv4("-1.168.1.10");
        assertEqual(res.valid, false, "Should be invalid");
    });

    test("IPv4", "Rejects missing octet (192.168.1)", () => {
        const res = NetworkModule.validateIPv4("192.168.1");
        assertEqual(res.valid, false, "Should be invalid");
    });

    test("IPv4", "Rejects extra octet (192.168.1.10.5)", () => {
        const res = NetworkModule.validateIPv4("192.168.1.10.5");
        assertEqual(res.valid, false, "Should be invalid");
    });

    test("IPv4", "Rejects non-numeric octet (192.168.1.abc)", () => {
        const res = NetworkModule.validateIPv4("192.168.1.abc");
        assertEqual(res.valid, false, "Should be invalid");
    });

    test("IPv4", "Rejects leading-zero octet (192.168.01.10)", () => {
        const res = NetworkModule.validateIPv4("192.168.01.10");
        assertEqual(res.valid, false, "Should reject leading zero");
        assertEqual(res.code, "LEADING_ZERO_OCTET", "Error code should indicate leading zero");
    });

    test("IPv4", "Rejects non-string IP input (null / number)", () => {
        assertEqual(NetworkModule.validateIPv4(null).valid, false, "null should fail");
        assertEqual(NetworkModule.validateIPv4(19216811).valid, false, "number should fail");
    });

    test("IPv4", "Blocks reserved Network ID (192.168.1.0)", () => {
        const res = NetworkModule.isIPAvailable("192.168.1.0", []);
        assertEqual(res.available, false, "Network ID must not be available");
        assertEqual(res.code, "RESERVED_NETWORK_ID", "Should return RESERVED_NETWORK_ID");
    });

    test("IPv4", "Blocks reserved Default Gateway (192.168.1.1)", () => {
        const res = NetworkModule.isIPAvailable("192.168.1.1", []);
        assertEqual(res.available, false, "Gateway must not be available");
        assertEqual(res.code, "RESERVED_GATEWAY", "Should return RESERVED_GATEWAY");
    });

    test("IPv4", "Blocks reserved Broadcast Address (192.168.1.255)", () => {
        const res = NetworkModule.isIPAvailable("192.168.1.255", []);
        assertEqual(res.available, false, "Broadcast must not be available");
        assertEqual(res.code, "RESERVED_BROADCAST", "Should return RESERVED_BROADCAST");
    });

    test("IPv4", "Rejects IP outside configured 192.168.1.0/24 subnet (192.168.2.10)", () => {
        const res = NetworkModule.isIPAvailable("192.168.2.10", []);
        assertEqual(res.available, false, "Different subnet must be rejected");
        assertEqual(res.code, "OUT_OF_SUBNET", "Should return OUT_OF_SUBNET");
    });

    // ------------------------------------------------------------------------
    // 2. MAC ADDRESS VALIDATION & NORMALIZATION TESTS
    // ------------------------------------------------------------------------
    test("MAC", "Accepts valid colon-separated MAC", () => {
        const res = NetworkModule.validateMAC("A8:5B:78:12:34:56");
        assertEqual(res.valid, true, "Should be valid");
        assertEqual(res.normalized, "A8:5B:78:12:34:56", "Normalized format should match");
    });

    test("MAC", "Accepts valid hyphen-separated MAC and normalizes to colons", () => {
        const res = NetworkModule.validateMAC("A8-5B-78-12-34-56");
        assertEqual(res.valid, true, "Should be valid");
        assertEqual(res.normalized, "A8:5B:78:12:34:56", "Should normalize hyphens to colons");
    });

    test("MAC", "Accepts valid Cisco-style dotted MAC and normalizes", () => {
        const res = NetworkModule.validateMAC("A85B.7812.3456");
        assertEqual(res.valid, true, "Should be valid");
        assertEqual(res.normalized, "A8:5B:78:12:34:56", "Should normalize Cisco format");
    });

    test("MAC", "Accepts valid bare 12-hex MAC and normalizes", () => {
        const res = NetworkModule.validateMAC("A85B78123456");
        assertEqual(res.valid, true, "Should be valid");
        assertEqual(res.normalized, "A8:5B:78:12:34:56", "Should normalize bare hex");
    });

    test("MAC", "Normalizes lowercase MAC to uppercase", () => {
        const res = NetworkModule.validateMAC("a8:5b:78:ab:cd:ef");
        assertEqual(res.valid, true, "Should be valid");
        assertEqual(res.normalized, "A8:5B:78:AB:CD:EF", "Should uppercase all hex digits");
    });

    test("MAC", "Rejects invalid hexadecimal characters", () => {
        const res = NetworkModule.validateMAC("GG:5B:78:12:34:56");
        assertEqual(res.valid, false, "Should reject non-hex");
        assertEqual(res.code, "INVALID_MAC_FORMAT", "Should return INVALID_MAC_FORMAT");
    });

    test("MAC", "Rejects incomplete MAC address", () => {
        const res = NetworkModule.validateMAC("A8:5B:78:12");
        assertEqual(res.valid, false, "Should reject incomplete MAC");
    });

    test("MAC", "Rejects broadcast MAC (FF:FF:FF:FF:FF:FF)", () => {
        const res = NetworkModule.validateMAC("FF:FF:FF:FF:FF:FF");
        assertEqual(res.valid, false, "Should reject broadcast MAC");
        assertEqual(res.code, "BROADCAST_MAC", "Should return BROADCAST_MAC");
    });

    test("MAC", "Rejects all-zero MAC (00:00:00:00:00:00)", () => {
        const res = NetworkModule.validateMAC("00:00:00:00:00:00");
        assertEqual(res.valid, false, "Should reject all-zero MAC");
        assertEqual(res.code, "ALL_ZERO_MAC", "Should return ALL_ZERO_MAC");
    });

    test("MAC", "Rejects multicast/group MAC (01:00:5E:00:00:01)", () => {
        const res = NetworkModule.validateMAC("01:00:5E:00:00:01");
        assertEqual(res.valid, false, "Should reject multicast MAC");
        assertEqual(res.code, "MULTICAST_MAC", "Should return MULTICAST_MAC");
    });

    // ------------------------------------------------------------------------
    // 3. CONFLICT DETECTION TESTS
    // ------------------------------------------------------------------------
    const existingList = [
        {
            id: "dev-1",
            name: "Office Laptop",
            type: "Laptop",
            ip: "192.168.1.10",
            mac: "A8:5B:78:12:34:56"
        }
    ];

    test("Conflicts", "Detects duplicate IP address", () => {
        const res = NetworkModule.validateAndEnrich(
            { id: "dev-2", name: "New PC", ip: "192.168.1.10", mac: "18:03:73:22:33:44" },
            existingList
        );
        assertEqual(res.valid, false, "Duplicate IP must fail validation");
        assert(
            res.errors.some((e) => e.field === "ip" && e.code === "IP_CONFLICT"),
            "Should report IP_CONFLICT error"
        );
    });

    test("Conflicts", "Detects duplicate MAC address", () => {
        const res = NetworkModule.validateAndEnrich(
            { id: "dev-2", name: "New PC", ip: "192.168.1.22", mac: "A8:5B:78:12:34:56" },
            existingList
        );
        assertEqual(res.valid, false, "Duplicate MAC must fail validation");
        assert(
            res.errors.some((e) => e.field === "mac" && e.code === "MAC_CONFLICT"),
            "Should report MAC_CONFLICT error"
        );
    });

    test("Conflicts", "Detects duplicate MAC across different capitalization and separators", () => {
        const res = NetworkModule.isMACAvailable("a8-5b-78-12-34-56", existingList);
        assertEqual(res.available, false, "Lowercase hyphen MAC must conflict with uppercase colon MAC");
        assertEqual(res.code, "MAC_CONFLICT", "Should return MAC_CONFLICT");
    });

    test("Conflicts", "Accepts unique IP and unique MAC", () => {
        const ipRes = NetworkModule.isIPAvailable("192.168.1.25", existingList);
        const macRes = NetworkModule.isMACAvailable("18:03:73:22:33:44", existingList);
        assertEqual(ipRes.available, true, "Unique IP should be available");
        assertEqual(macRes.available, true, "Unique MAC should be available");
    });

    test("Conflicts", "Allows editing existing device without changing its IP or MAC", () => {
        const res = NetworkModule.validateAndEnrich(
            {
                id: "dev-1",
                name: "Office Laptop (Renamed)",
                type: "Laptop",
                ip: "192.168.1.10",
                mac: "a8:5b:78:12:34:56"
            },
            existingList
        );
        assertEqual(res.valid, true, "Editing same device ID should not self-conflict");
        assertEqual(res.device.name, "Office Laptop (Renamed)", "Updated name should be preserved");
    });

    // ------------------------------------------------------------------------
    // 4. OUI VENDOR LOOKUP TESTS
    // ------------------------------------------------------------------------
    test("OUI", "Identifies known Apple OUI prefix", () => {
        const res = NetworkModule.lookupVendor("A8:5B:78:12:34:56");
        assertEqual(res.found, true, "Apple OUI should be found");
        assertEqual(res.vendor, "Apple", "Vendor should be Apple");
        assertEqual(res.oui, "A8:5B:78", "OUI should be A8:5B:78");
    });

    test("OUI", "Identifies known Samsung OUI prefix", () => {
        const res = NetworkModule.lookupVendor("34-23-ba-11-22-33");
        assertEqual(res.found, true, "Samsung OUI should be found");
        assertEqual(res.vendor, "Samsung", "Vendor should be Samsung");
    });

    test("OUI", "Identifies known Dell OUI prefix", () => {
        const res = NetworkModule.lookupVendor("18:03:73:AA:BB:CC");
        assertEqual(res.found, true, "Dell OUI should be found");
        assertEqual(res.vendor, "Dell", "Vendor should be Dell");
    });

    test("OUI", "Identifies known HP OUI prefix via getVendorFromMAC alias", () => {
        const res = NetworkModule.getVendorFromMAC("3C:D9:2B:44:55:66");
        assertEqual(res.found, true, "HP OUI should be found");
        assertEqual(res.vendor, "HP / Hewlett-Packard", "Vendor should be HP / Hewlett-Packard");
    });

    test("OUI", "Supports real-time partial OUI lookup with first 3 octets", () => {
        const res = NetworkModule.lookupVendor("B8:27:EB");
        assertEqual(res.found, true, "Partial 3-octet OUI should match Raspberry Pi");
        assertEqual(res.vendor, "Raspberry Pi", "Vendor should be Raspberry Pi");
        assertEqual(res.isPartial, true, "Should indicate partial MAC");
    });

    test("OUI", "Returns Unknown Vendor for unrecognized UAA OUI", () => {
        const res = NetworkModule.lookupVendor("00:11:22:33:44:55");
        assertEqual(res.found, false, "Unregistered OUI should not be found");
        assertEqual(res.vendor, "Unknown Vendor", "Vendor should be Unknown Vendor");
    });

    test("OUI", "Handles incomplete MAC gracefully (< 3 octets)", () => {
        const res = NetworkModule.lookupVendor("A8:5B");
        assertEqual(res.found, false, "Incomplete MAC should not match");
        assertEqual(res.oui, null, "OUI should be null for incomplete input");
    });

    test("OUI", "Detects locally administered (randomized) MAC address", () => {
        const res = NetworkModule.lookupVendor("02:11:22:33:44:55");
        assertEqual(res.found, false, "LAA should not falsely claim a manufacturer");
        assertEqual(res.isLocallyAdministered, true, "Should flag isLocallyAdministered");
    });

    // ------------------------------------------------------------------------
    // 5. METADATA ENRICHMENT TESTS
    // ------------------------------------------------------------------------
    test("Metadata", "Classifies 192.168.1.2–192.168.1.49 as Static IP", () => {
        const low = NetworkModule.validateAndEnrich({
            id: "s1",
            name: "Server",
            ip: "192.168.1.2",
            mac: "18:03:73:00:00:02"
        });
        const high = NetworkModule.validateAndEnrich({
            id: "s2",
            name: "NAS",
            ip: "192.168.1.49",
            mac: "18:03:73:00:00:49"
        });
        assertEqual(low.device.allocationMethod, "Static IP", ".2 must be Static IP");
        assertEqual(high.device.allocationMethod, "Static IP", ".49 must be Static IP");
    });

    test("Metadata", "Classifies 192.168.1.50–192.168.1.254 as DHCP Dynamic", () => {
        const low = NetworkModule.validateAndEnrich({
            id: "d1",
            name: "Phone",
            ip: "192.168.1.50",
            mac: "3C:15:C2:00:00:50"
        });
        const high = NetworkModule.validateAndEnrich({
            id: "d2",
            name: "Tablet",
            ip: "192.168.1.254",
            mac: "3C:15:C2:00:00:FE"
        });
        assertEqual(low.device.allocationMethod, "DHCP Dynamic", ".50 must be DHCP Dynamic");
        assertEqual(high.device.allocationMethod, "DHCP Dynamic", ".254 must be DHCP Dynamic");
    });

    test("Metadata", "Attaches gateway, subnetMask, cidr, and does not mutate input", () => {
        const original = {
            id: "m1",
            name: "Workstation",
            type: "Desktop",
            ip: "192.168.1.25",
            mac: "a8:5b:78:12:34:56",
            customNote: "Room 204"
        };
        const res = NetworkModule.validateAndEnrich(original, []);
        assertEqual(res.valid, true, "Should succeed");
        assertEqual(res.device.gateway, "192.168.1.1", "Gateway must match CONFIG");
        assertEqual(res.device.subnetMask, "255.255.255.0", "Subnet mask must match CONFIG");
        assertEqual(res.device.cidr, "/24", "CIDR must match CONFIG");
        assertEqual(res.device.customNote, "Room 204", "Should preserve original custom properties");
        assertEqual(original.mac, "a8:5b:78:12:34:56", "Original input object must not be mutated");
        assertEqual(res.device.mac, "A8:5B:78:12:34:56", "Enriched MAC must be normalized");
    });

    test("Metadata", "Handles Online latency and Offline null latency properly", () => {
        const online = NetworkModule.validateAndEnrich({
            id: "o1",
            name: "Online Host",
            ip: "192.168.1.30",
            mac: "18:03:73:11:22:30",
            connectionStatus: "Online"
        });
        const offline = NetworkModule.validateAndEnrich({
            id: "o2",
            name: "Offline Host",
            ip: "192.168.1.31",
            mac: "18:03:73:11:22:31",
            connectionStatus: "Offline"
        });
        assertEqual(online.device.connectionStatus, "Online", "Status should be Online");
        assert(typeof online.device.latency === "number" && online.device.latency > 0, "Online device should have numeric latency");
        assertEqual(offline.device.connectionStatus, "Offline", "Status should be Offline");
        assertEqual(offline.device.latency, null, "Offline device must have null latency");
    });

    // ------------------------------------------------------------------------
    // 6. SIMULATED LAN SCANNER TESTS
    // ------------------------------------------------------------------------
    test("Scanner", "scanLAN returns a Promise and expected schema", async () => {
        const promise = NetworkModule.scanLAN({ simulatedDelay: false });
        assert(promise instanceof Promise, "scanLAN must return a Promise");
        const res = await promise;
        assertEqual(res.success, true, "Scan should succeed");
        assertEqual(res.mode, "SIMULATED_ARP_SCAN", "Mode should be SIMULATED_ARP_SCAN");
        assertEqual(res.network, "192.168.1.0/24", "Network should be 192.168.1.0/24");
        assertEqual(res.gateway, "192.168.1.1", "Gateway should be 192.168.1.1");
        assert(res.discoveredCount === res.devices.length && res.discoveredCount > 0, "Should discover realistic devices");
    });

    test("Scanner", "Repeated scans with existingDevices prevent duplicates", async () => {
        const first = await NetworkModule.scanLAN({ simulatedDelay: false });
        const second = await NetworkModule.scanLAN({
            simulatedDelay: false,
            existingDevices: first.devices
        });
        assertEqual(second.success, true, "Second scan should succeed");
        assertEqual(second.discoveredCount, 0, "All already-known devices should be skipped");
        assertEqual(second.skippedDuplicates, first.discoveredCount, "Skipped count should match first scan");
    });

    test("Scanner", "includeOffline: false filters out offline simulated devices", async () => {
        const res = await NetworkModule.scanLAN({
            simulatedDelay: false,
            includeOffline: false
        });
        assertEqual(res.success, true, "Scan should succeed");
        assert(
            res.devices.every((d) => d.connectionStatus === "Online"),
            "All returned devices must be Online when includeOffline is false"
        );
    });

    // ------------------------------------------------------------------------
    // 7. SIMULATED ICMP PING TESTS
    // ------------------------------------------------------------------------
    test("Ping", "Successful simulated ping to online host (192.168.1.10)", async () => {
        const res = await NetworkModule.pingDevice("192.168.1.10", { count: 4, simulatedDelay: false });
        assertEqual(res.success, true, "Ping should succeed");
        assertEqual(res.mode, "SIMULATED_ICMP", "Mode must be SIMULATED_ICMP");
        assertEqual(res.transmitted, 4, "Transmitted must be 4");
        assertEqual(res.received, 4, "Received must be 4");
        assertEqual(res.lost, 0, "Lost must be 0");
        assertEqual(res.packetLoss, 0, "Packet loss must be 0%");
        assertEqual(res.logs.length, 4, "Should have 4 reply logs");
        assert(res.minLatency <= res.averageLatency && res.averageLatency <= res.maxLatency, "Latency stats must be ordered");
    });

    test("Ping", "Allows pinging Default Gateway (192.168.1.1)", async () => {
        const res = await NetworkModule.pingDevice("192.168.1.1", { count: 3, simulatedDelay: false });
        assertEqual(res.success, true, "Gateway ping should succeed");
        assertEqual(res.isGateway, true, "Should mark isGateway");
        assertEqual(res.received, 3, "Gateway should respond to all 3 packets");
    });

    test("Ping", "Offline device produces 100% packet loss and timeout logs", async () => {
        const res = await NetworkModule.pingDevice("192.168.1.25", { count: 4, simulatedDelay: false });
        assertEqual(res.success, true, "Ping call itself should succeed");
        assertEqual(res.received, 0, "Offline host should receive 0 replies");
        assertEqual(res.lost, 4, "All 4 packets should be lost");
        assertEqual(res.packetLoss, 100, "Packet loss must be 100%");
        assertEqual(res.averageLatency, null, "Average latency must be null (no division by zero)");
        assert(res.logs.every((l) => l === "Request timed out."), "All logs should be timeout messages");
    });

    test("Ping", "Unassigned host (192.168.1.99) times out cleanly", async () => {
        const res = await NetworkModule.pingDevice("192.168.1.99", { count: 4, simulatedDelay: false });
        assertEqual(res.success, true, "Ping should complete");
        assertEqual(res.packetLoss, 100, "Unknown host should have 100% loss");
    });

    test("Ping", "Rejects invalid IP and invalid packet count", async () => {
        const badIP = await NetworkModule.pingDevice("999.168.1.1", { simulatedDelay: false });
        assertEqual(badIP.success, false, "Invalid IP must fail");
        const badCount = await NetworkModule.pingDevice("192.168.1.10", { count: 100, simulatedDelay: false });
        assertEqual(badCount.success, false, "Unreasonable packet count must fail");
        assertEqual(badCount.error.code, "INVALID_PACKET_COUNT", "Should return INVALID_PACKET_COUNT");
    });

    // ------------------------------------------------------------------------
    // 8. NETWORK TELEMETRY & SUBNET CALCULATOR TESTS
    // ------------------------------------------------------------------------
    test("Stats", "Empty device collection returns 253 available IPs and 0% utilization", () => {
        const stats = NetworkModule.getStats([]);
        assertEqual(stats.totalDevices, 0, "Total devices should be 0");
        assertEqual(stats.onlineDevices, 0, "Online should be 0");
        assertEqual(stats.offlineDevices, 0, "Offline should be 0");
        assertEqual(stats.availableIPs, 253, "Available IPs should be 253");
        assertEqual(stats.utilizationPercentage, 0, "Utilization should be 0");
    });

    test("Stats", "Calculates mixed online/offline counts and ignores duplicates & invalid IPs", () => {
        const sample = [
            { ip: "192.168.1.10", connectionStatus: "Online" },
            { ip: "192.168.1.10", connectionStatus: "Online" }, // duplicate IP
            { ip: "192.168.1.20", connectionStatus: "Offline" },
            { ip: "192.168.1.1", connectionStatus: "Online" }, // reserved gateway
            { ip: "10.0.0.5", connectionStatus: "Online" }, // out of subnet
            { ip: "invalid-ip", connectionStatus: "Online" } // malformed
        ];
        const stats = NetworkModule.getStats(sample);
        assertEqual(stats.totalDevices, 2, "Only 2 unique valid host IPs should count");
        assertEqual(stats.onlineDevices, 1, "Online should be 1");
        assertEqual(stats.offlineDevices, 1, "Offline should be 1");
        assertEqual(stats.allocatedIPs, 2, "Allocated should be 2");
        assertEqual(stats.availableIPs, 251, "Available should be 251");
        assertEqual(stats.utilizationPercentage, 0.79, "2 / 253 * 100 = 0.79%");
    });

    test("Subnet", "calculateSubnet accurately calculates /24 and /26 subnets", () => {
        const s24 = NetworkModule.calculateSubnet("192.168.1.55", 24);
        assertEqual(s24.success, true, "/24 should succeed");
        assertEqual(s24.networkAddress, "192.168.1.0", "Network should be 192.168.1.0");
        assertEqual(s24.broadcastAddress, "192.168.1.255", "Broadcast should be 192.168.1.255");
        assertEqual(s24.subnetMask, "255.255.255.0", "Mask should be 255.255.255.0");
        assertEqual(s24.firstUsableHost, "192.168.1.1", "First usable host in generic /24 is .1");
        assertEqual(s24.lastUsableHost, "192.168.1.254", "Last usable host is .254");
        assertEqual(s24.totalUsableHosts, 254, "Generic /24 has 254 usable hosts");
        assertEqual(s24.matchesApplicationLAN, true, "Matches app LAN");

        const s26 = NetworkModule.calculateSubnet("10.0.5.70", 26);
        assertEqual(s26.success, true, "/26 should succeed");
        assertEqual(s26.networkAddress, "10.0.5.64", "/26 network should be 10.0.5.64");
        assertEqual(s26.broadcastAddress, "10.0.5.127", "/26 broadcast should be 10.0.5.127");
        assertEqual(s26.subnetMask, "255.255.255.192", "/26 mask should be 255.255.255.192");
        assertEqual(s26.totalUsableHosts, 62, "/26 has 62 usable hosts");
        assertEqual(s26.matchesApplicationLAN, false, "Does not match app LAN");
    });

    test("Stats", "Handles all-online and all-offline device collections accurately", () => {
        const allOnline = NetworkModule.getStats([
            { ip: "192.168.1.10", connectionStatus: "Online" },
            { ip: "192.168.1.11", connectionStatus: "Online" }
        ]);
        assertEqual(allOnline.onlineDevices, 2, "All online should report 2 online");
        assertEqual(allOnline.offlineDevices, 0, "All online should report 0 offline");

        const allOffline = NetworkModule.getStats([
            { ip: "192.168.1.10", connectionStatus: "Offline" },
            { ip: "192.168.1.11", connectionStatus: "Offline" }
        ]);
        assertEqual(allOffline.onlineDevices, 0, "All offline should report 0 online");
        assertEqual(allOffline.offlineDevices, 2, "All offline should report 2 offline");
    });

    test("Metadata", "Rejects empty device name and safely handles null existingDevices", () => {
        const emptyName = NetworkModule.validateAndEnrich(
            { name: "   ", ip: "192.168.1.40", mac: "18:03:73:AA:BB:40" },
            null
        );
        assertEqual(emptyName.valid, false, "Empty name must fail validation");
        assert(
            emptyName.errors.some((e) => e.field === "name" && e.code === "INVALID_DEVICE_NAME"),
            "Should return INVALID_DEVICE_NAME"
        );
    });

    test("Subnet", "Rejects invalid prefix lengths (negative, >32, non-integer)", () => {
        assertEqual(NetworkModule.calculateSubnet("192.168.1.10", -1).success, false, "Negative prefix must fail");
        assertEqual(NetworkModule.calculateSubnet("192.168.1.10", 33).success, false, "Prefix > 32 must fail");
        assertEqual(NetworkModule.calculateSubnet("192.168.1.10", 24.5).success, false, "Float prefix must fail");
    });

    test("Info", "getNetworkInfo exposes configuration and simulation indicator", () => {
        const info = NetworkModule.getNetworkInfo();
        assertEqual(info.isSimulated, true, "Must clearly indicate simulation");
        assertEqual(info.networkAddress, "192.168.1.0", "Network address must match");
        assertEqual(info.totalUsableHosts, 253, "Total usable hosts must be 253");
    });

    // Execute all registered tests
    const results = [];
    let passed = 0;
    let failed = 0;

    for (const t of tests) {
        try {
            await t.fn();
            passed += 1;
            results.push({
                category: t.category,
                name: t.name,
                passed: true,
                error: null
            });
        } catch (err) {
            failed += 1;
            results.push({
                category: t.category,
                name: t.name,
                passed: false,
                error: err instanceof Error ? err.message : String(err)
            });
        }
    }

    const total = tests.length;
    const passPercentage = total === 0 ? 0 : Number(((passed / total) * 100).toFixed(2));

    return {
        total,
        passed,
        failed,
        passPercentage,
        allPassed: failed === 0,
        results
    };
}

// Allow direct CLI execution via `node network-tests.js`
const isNodeDirectRun =
    typeof process !== "undefined" &&
    Array.isArray(process.argv) &&
    process.argv[1] &&
    process.argv[1].endsWith("network-tests.js");

if (isNodeDirectRun) {
    runNetworkTestSuite().then((report) => {
        console.log("\nNETWORKING MODULE TEST RESULTS\n");
        console.log(`Total Tests: ${report.total}`);
        console.log(`Passed:      ${report.passed}`);
        console.log(`Failed:      ${report.failed}`);
        console.log(`Pass Rate:   ${report.passPercentage}%\n`);
        console.log(`Status:      ${report.allPassed ? "ALL TESTS PASSED" : "FAILURES DETECTED"}\n`);

        if (!report.allPassed) {
            for (const item of report.results.filter((r) => !r.passed)) {
                console.error(`  [FAIL] (${item.category}) ${item.name} -> ${item.error}`);
            }
            process.exitCode = 1;
        }
    });
}
