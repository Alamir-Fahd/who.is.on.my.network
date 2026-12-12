/**
 * @fileoverview Core Networking Module for "Who's on My Network?"
 *
 * Provides pure, zero-dependency, browser-compatible ES6+ networking logic:
 * - IPv4 validation and /24 private LAN subnet enforcement
 * - MAC address validation, normalization, and duplicate detection
 * - Local educational OUI (Organizationally Unique Identifier) vendor lookup
 * - Device metadata enrichment (allocation method, gateway, mask, simulated telemetry)
 * - Simulated ARP LAN discovery scanner (Promise-based)
 * - Simulated ICMP ping diagnostics tool (Promise-based)
 * - Real-time network statistics and general CIDR subnet calculator
 *
 * IMPORTANT TECHNICAL NOTE:
 * A browser-only HTML/CSS/JavaScript application cannot perform genuine raw ARP
 * scans or send native ICMP echo packets due to browser security sandboxing.
 * Discovery and ping features are transparent educational simulations.
 *
 * This module intentionally performs NO DOM manipulation and NO localStorage
 * persistence; UI presentation belongs to Member 1 and CRUD persistence belongs
 * to Member 2.
 *
 * @module network
 */

// ============================================================================
// 1. NETWORK CONFIGURATION
// ============================================================================

/**
 * Default simulated Local Area Network (LAN) configuration.
 * Uses the RFC 1918 private IPv4 subnet 192.168.1.0/24 (historically referred
 * to as a Class C private network; modern networking uses CIDR notation).
 *
 * Total addresses: 256 (0–255)
 * Reserved: .0 (Network ID), .1 (Default Gateway), .255 (Broadcast Address)
 * Assignable device host addresses: 253 (.2–.254)
 */
const CONFIG = Object.freeze({
    networkAddress: "192.168.1.0",
    subnetMask: "255.255.255.0",
    cidr: "/24",
    prefixLength: 24,
    gateway: "192.168.1.1",
    broadcastAddress: "192.168.1.255",
    ipRangeStart: "192.168.1.2",
    ipRangeEnd: "192.168.1.254",
    totalUsableHosts: 253,
    staticRange: Object.freeze({
        start: 2,
        end: 49
    }),
    dhcpRange: Object.freeze({
        start: 50,
        end: 254
    })
});

// ============================================================================
// 2. LOCAL EDUCATIONAL OUI DICTIONARY
// ============================================================================

/**
 * Local educational OUI (Organizationally Unique Identifier) reference table.
 * Maps the first 24 bits (3 octets, uppercase colon-separated) of a 48-bit
 * universally administered MAC address to representative hardware vendors.
 *
 * NOTE: This is a curated local educational subset and NOT the complete IEEE
 * MA-L registry. Modern devices using MAC randomization (locally administered
 * addresses) cannot be reliably attributed to a hardware manufacturer.
 */
const OUI_DATABASE = Object.freeze({
    // Apple
    "A8:5B:78": "Apple",
    "00:1B:63": "Apple",
    "3C:15:C2": "Apple",
    "F0:18:98": "Apple",
    "AC:BC:32": "Apple",

    // Samsung
    "00:16:32": "Samsung",
    "34:23:BA": "Samsung",
    "88:32:9B": "Samsung",
    "CC:07:AB": "Samsung",

    // Dell
    "00:14:22": "Dell",
    "18:03:73": "Dell",
    "F8:BC:12": "Dell",
    "D4:BE:D9": "Dell",

    // HP / Hewlett-Packard
    "00:1A:4B": "HP / Hewlett-Packard",
    "3C:D9:2B": "HP / Hewlett-Packard",
    "9C:8E:99": "HP / Hewlett-Packard",
    "00:21:5A": "HP / Hewlett-Packard",

    // Intel
    "00:1B:21": "Intel",
    "3C:97:0E": "Intel",
    "A4:C4:94": "Intel",
    "8C:8D:28": "Intel",

    // TP-Link
    "50:C7:BF": "TP-Link",
    "C0:25:E9": "TP-Link",
    "14:CC:20": "TP-Link",
    "B0:BE:76": "TP-Link",

    // Cisco
    "00:00:0C": "Cisco",
    "00:1B:D5": "Cisco",
    "00:26:CB": "Cisco",
    "C4:71:FE": "Cisco",

    // ASUS
    "04:D4:C4": "ASUS",
    "2C:56:DC": "ASUS",
    "1C:87:2C": "ASUS",
    "AC:9E:17": "ASUS",

    // Lenovo
    "28:D2:44": "Lenovo",
    "54:EE:75": "Lenovo",
    "98:FA:9B": "Lenovo",
    "C8:5B:76": "Lenovo",

    // Microsoft
    "00:50:F2": "Microsoft",
    "28:18:78": "Microsoft",
    "7C:1E:52": "Microsoft",
    "C8:3F:26": "Microsoft",

    // Huawei
    "00:E0:FC": "Huawei",
    "48:46:FB": "Huawei",
    "88:E3:AB": "Huawei",
    "D4:6A:A8": "Huawei",

    // Xiaomi
    "28:6C:07": "Xiaomi",
    "64:09:80": "Xiaomi",
    "78:11:DC": "Xiaomi",
    "F8:A4:5F": "Xiaomi",

    // Raspberry Pi
    "B8:27:EB": "Raspberry Pi",
    "DC:A6:32": "Raspberry Pi",
    "E4:5F:01": "Raspberry Pi",
    "28:CD:C1": "Raspberry Pi",

    // Sony
    "00:1A:80": "Sony",
    "FC:0F:E6": "Sony",
    "78:84:3C": "Sony",
    "AC:9B:0A": "Sony",

    // LG
    "00:1C:62": "LG",
    "10:68:3F": "LG",
    "64:99:5D": "LG",
    "C4:36:6C": "LG",

    // Google
    "3C:5A:B4": "Google",
    "F4:F5:D8": "Google",
    "54:60:09": "Google",
    "94:EB:2C": "Google",

    // Amazon
    "44:65:0D": "Amazon",
    "74:C2:46": "Amazon",
    "FC:65:DE": "Amazon",
    "68:37:E9": "Amazon",

    // Ubiquiti
    "04:18:D6": "Ubiquiti",
    "24:A4:3C": "Ubiquiti",
    "78:8A:20": "Ubiquiti",
    "DC:9F:DB": "Ubiquiti",

    // Netgear
    "00:14:6C": "Netgear",
    "20:4E:7F": "Netgear",
    "A4:2B:8C": "Netgear",
    "C0:3F:0E": "Netgear",

    // Broadcom
    "00:10:18": "Broadcom",
    "00:0A:F7": "Broadcom",
    "20:10:7A": "Broadcom",

    // Qualcomm
    "00:A0:C6": "Qualcomm",
    "00:03:7F": "Qualcomm",
    "8C:FD:F0": "Qualcomm",

    // Realtek
    "00:E0:4C": "Realtek"
});

// ============================================================================
// 3. SIMULATED LAN SAMPLE DEVICES (FOR ARP SCAN & PING SIMULATOR)
// ============================================================================

/**
 * Simulated gateway router representation. Kept separate from assignable host
 * devices so the default gateway is never mixed into the 253-host device pool.
 */
const SIMULATED_GATEWAY = Object.freeze({
    id: "sim-gateway",
    name: "Office Router",
    type: "Router",
    ip: "192.168.1.1",
    mac: "00:1B:D5:1A:2B:3C",
    vendor: "Cisco",
    connectionStatus: "Online",
    baseLatency: 2,
    isGateway: true,
    isSimulated: true
});

/**
 * Curated sample LAN host devices for educational ARP discovery simulation.
 * Every device has a unique valid host IP within 192.168.1.2–192.168.1.254
 * and a unique valid unicast MAC matching the local OUI dictionary.
 */
const SIMULATED_LAN_DEVICES = Object.freeze([
    Object.freeze({
        id: "sim-dev-01",
        name: "Office Laptop",
        type: "Laptop",
        ip: "192.168.1.10",
        mac: "A8:5B:78:12:34:56",
        connectionStatus: "Online",
        baseLatency: 6
    }),
    Object.freeze({
        id: "sim-dev-02",
        name: "iPhone",
        type: "Smartphone",
        ip: "192.168.1.15",
        mac: "3C:15:C2:AA:11:22",
        connectionStatus: "Online",
        baseLatency: 14
    }),
    Object.freeze({
        id: "sim-dev-03",
        name: "Samsung TV",
        type: "Smart TV",
        ip: "192.168.1.20",
        mac: "34:23:BA:44:55:66",
        connectionStatus: "Online",
        baseLatency: 19
    }),
    Object.freeze({
        id: "sim-dev-04",
        name: "HP Printer",
        type: "Printer",
        ip: "192.168.1.25",
        mac: "3C:D9:2B:77:88:99",
        connectionStatus: "Offline",
        baseLatency: null
    }),
    Object.freeze({
        id: "sim-dev-05",
        name: "Gaming PC",
        type: "Desktop",
        ip: "192.168.1.35",
        mac: "18:03:73:22:33:44",
        connectionStatus: "Online",
        baseLatency: 4
    }),
    Object.freeze({
        id: "sim-dev-06",
        name: "Raspberry Pi",
        type: "IoT",
        ip: "192.168.1.55",
        mac: "B8:27:EB:55:66:77",
        connectionStatus: "Online",
        baseLatency: 9
    }),
    Object.freeze({
        id: "sim-dev-07",
        name: "Network Camera",
        type: "Camera",
        ip: "192.168.1.80",
        mac: "04:18:D6:99:AA:BB",
        connectionStatus: "Offline",
        baseLatency: null
    })
]);

// ============================================================================
// 4. INTERNAL HELPER FUNCTIONS
// ============================================================================

/**
 * Safely returns an array of valid device-like objects from an unknown input.
 * Prevents crashes when callers pass null, undefined, or malformed collections.
 *
 * @param {unknown} collection
 * @returns {Array<Object>}
 */
function sanitizeDeviceArray(collection) {
    if (!Array.isArray(collection)) {
        return [];
    }
    return collection.filter(
        (item) => item !== null && typeof item === "object" && !Array.isArray(item)
    );
}

/**
 * Checks whether a device's ID matches an excluded ID (used during edits).
 *
 * @param {Object} device
 * @param {string|number|null|undefined} excludeId
 * @returns {boolean}
 */
function isSameDeviceId(device, excludeId) {
    if (excludeId === null || excludeId === undefined || excludeId === "") {
        return false;
    }
    if (device.id === null || device.id === undefined || device.id === "") {
        return false;
    }
    return String(device.id) === String(excludeId);
}

/**
 * Converts a valid 4-octet array into an unsigned 32-bit integer.
 *
 * @param {number[]} octets
 * @returns {number}
 */
function octetsToUint32(octets) {
    return (
        ((octets[0] << 24) |
            (octets[1] << 16) |
            (octets[2] << 8) |
            octets[3]) >>>
        0
    );
}

/**
 * Converts an unsigned 32-bit integer into a dotted-decimal IPv4 string.
 *
 * @param {number} value
 * @returns {string}
 */
function uint32ToIPv4(value) {
    const unsigned = value >>> 0;
    return [
        (unsigned >>> 24) & 255,
        (unsigned >>> 16) & 255,
        (unsigned >>> 8) & 255,
        unsigned & 255
    ].join(".");
}

/**
 * Determines the IP allocation method for a host IP within 192.168.1.2–.254.
 *
 * @param {number} lastOctet
 * @returns {"Static IP"|"DHCP Dynamic"}
 */
function getAllocationMethod(lastOctet) {
    if (
        lastOctet >= CONFIG.staticRange.start &&
        lastOctet <= CONFIG.staticRange.end
    ) {
        return "Static IP";
    }
    return "DHCP Dynamic";
}

/**
 * Validates that an IPv4 address is an assignable host address within the
 * configured 192.168.1.0/24 private LAN (192.168.1.2 – 192.168.1.254).
 *
 * @param {string} ip
 * @returns {Object} Structured subnet host validation result
 */
function validateSubnetHostIP(ip) {
    const formatResult = validateIPv4(ip);
    if (!formatResult.valid) {
        return {
            valid: false,
            ip: formatResult.ip,
            code: formatResult.code,
            message: formatResult.message
        };
    }

    const [o1, o2, o3, o4] = formatResult.octets;
    const normalizedIP = formatResult.ip;

    if (o1 !== 192 || o2 !== 168 || o3 !== 1) {
        return {
            valid: false,
            ip: normalizedIP,
            code: "OUT_OF_SUBNET",
            message: `IP address ${normalizedIP} is outside the configured LAN subnet (${CONFIG.networkAddress}${CONFIG.cidr}).`
        };
    }

    if (o4 === 0) {
        return {
            valid: false,
            ip: normalizedIP,
            code: "RESERVED_NETWORK_ID",
            message: `${CONFIG.networkAddress} is the reserved Network ID and cannot be assigned to a device.`
        };
    }

    if (o4 === 1) {
        return {
            valid: false,
            ip: normalizedIP,
            code: "RESERVED_GATEWAY",
            message: `${CONFIG.gateway} is reserved for the Default Gateway and cannot be assigned to a device.`
        };
    }

    if (o4 === 255) {
        return {
            valid: false,
            ip: normalizedIP,
            code: "RESERVED_BROADCAST",
            message: `${CONFIG.broadcastAddress} is the reserved Broadcast Address and cannot be assigned to a device.`
        };
    }

    return {
        valid: true,
        ip: normalizedIP,
        octets: formatResult.octets,
        allocationMethod: getAllocationMethod(o4),
        code: "VALID_HOST_IP",
        message: "Valid assignable host IPv4 address"
    };
}

/**
 * Computes a deterministic simulated latency (in ms) from an IP address string
 * so device enrichment remains predictable while still realistic.
 *
 * @param {string} ip
 * @returns {number}
 */
function generateDeterministicLatency(ip) {
    const parts = ip.split(".");
    const lastOctet = Number(parts[3]) || 10;
    // Produces realistic LAN latencies between 2 ms and 28 ms
    return 2 + ((lastOctet * 7) % 27);
}

/**
 * Classifies simulated latency into a human-readable quality band.
 *
 * @param {number|null} latency
 * @param {string} status
 * @returns {"Excellent"|"Good"|"Average"|"Poor"|"Offline"}
 */
function classifyConnectionQuality(latency, status) {
    if (status === "Offline" || latency === null || latency === undefined) {
        return "Offline";
    }
    if (latency <= 10) return "Excellent";
    if (latency <= 30) return "Good";
    if (latency <= 80) return "Average";
    return "Poor";
}

/**
 * Returns a Promise that resolves after the given number of milliseconds.
 *
 * @param {number} ms
 * @returns {Promise<void>}
 */
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Extracts raw hexadecimal characters from a partial or full MAC input for
 * real-time OUI detection while the user types.
 * Rejects inputs containing invalid (non-hex, non-separator) characters.
 *
 * @param {string} macInput
 * @returns {{ validChars: boolean, hex: string }}
 */
function extractPartialMacHex(macInput) {
    if (typeof macInput !== "string") {
        return { validChars: false, hex: "" };
    }
    const trimmed = macInput.trim();
    if (trimmed.length === 0) {
        return { validChars: true, hex: "" };
    }
    // Allow only hex digits and standard MAC separators (: - .)
    if (!/^[0-9a-fA-F:.\-]+$/.test(trimmed)) {
        return { validChars: false, hex: "" };
    }
    const hex = trimmed.replace(/[:.\-]/g, "").toUpperCase();
    return { validChars: true, hex };
}

/**
 * Formats a 6+ character uppercase hex string's first 3 octets as XX:XX:XX.
 *
 * @param {string} hex
 * @returns {string}
 */
function formatOuiFromHex(hex) {
    return `${hex.slice(0, 2)}:${hex.slice(2, 4)}:${hex.slice(4, 6)}`;
}

// ============================================================================
// 5. PUBLIC API IMPLEMENTATION
// ============================================================================

/**
 * Validates an IPv4 address strictly in dotted-decimal notation.
 * Rejects non-strings, wrong octet counts, non-numeric octets, out-of-range
 * octets (>255 or <0), and leading-zero representations (e.g., 192.168.01.1).
 *
 * @param {string} ip
 * @returns {{ valid: boolean, ip: string, octets?: number[], code?: string, message: string }}
 */
function validateIPv4(ip) {
    if (typeof ip !== "string") {
        return {
            valid: false,
            ip: "",
            code: "INVALID_IP_TYPE",
            message: "Invalid IPv4 address: input must be a string."
        };
    }

    const trimmed = ip.trim();
    if (trimmed.length === 0) {
        return {
            valid: false,
            ip: "",
            code: "EMPTY_IP",
            message: "Invalid IPv4 address: address cannot be empty."
        };
    }

    const parts = trimmed.split(".");
    if (parts.length !== 4) {
        return {
            valid: false,
            ip: trimmed,
            code: "INVALID_OCTET_COUNT",
            message: "Invalid IPv4 address: must contain exactly four octets separated by periods."
        };
    }

    const octets = [];
    for (let i = 0; i < parts.length; i += 1) {
        const part = parts[i];

        if (!/^\d+$/.test(part)) {
            return {
                valid: false,
                ip: trimmed,
                code: "INVALID_OCTET_FORMAT",
                message: `Invalid IPv4 address: octet "${part}" must contain decimal digits only.`
            };
        }

        if (part.length > 1 && part.startsWith("0")) {
            return {
                valid: false,
                ip: trimmed,
                code: "LEADING_ZERO_OCTET",
                message: `Invalid IPv4 address: leading zeros are not allowed in octet "${part}".`
            };
        }

        const numericValue = Number(part);
        if (numericValue < 0 || numericValue > 255) {
            return {
                valid: false,
                ip: trimmed,
                code: "INVALID_OCTET_VALUE",
                message: `Invalid IPv4 address: octet "${part}" must be between 0 and 255.`
            };
        }

        octets.push(numericValue);
    }

    return {
        valid: true,
        ip: trimmed,
        octets,
        message: "Valid IPv4 address"
    };
}

/**
 * Normalizes a structurally valid 48-bit MAC address into uppercase
 * colon-separated format (AA:BB:CC:DD:EE:FF).
 *
 * Supported input formats:
 * - AA:BB:CC:DD:EE:FF
 * - AA-BB-CC-DD-EE-FF
 * - AABB.CCDD.EEFF
 * - AABBCCDDEEFF
 *
 * Returns null if the input does not match a valid 48-bit MAC format.
 *
 * @param {string} mac
 * @returns {string|null}
 */
function normalizeMAC(mac) {
    if (typeof mac !== "string") {
        return null;
    }

    const trimmed = mac.trim();
    const colonPattern = /^[0-9a-fA-F]{2}(:[0-9a-fA-F]{2}){5}$/;
    const hyphenPattern = /^[0-9a-fA-F]{2}(-[0-9a-fA-F]{2}){5}$/;
    const ciscoPattern = /^[0-9a-fA-F]{4}(\.[0-9a-fA-F]{4}){2}$/;
    const barePattern = /^[0-9a-fA-F]{12}$/;

    if (
        !colonPattern.test(trimmed) &&
        !hyphenPattern.test(trimmed) &&
        !ciscoPattern.test(trimmed) &&
        !barePattern.test(trimmed)
    ) {
        return null;
    }

    const hex = trimmed.replace(/[:.\-]/g, "").toUpperCase();
    return hex.match(/.{2}/g).join(":");
}

/**
 * Validates a 48-bit unicast device MAC address.
 * Normalizes valid addresses to AA:BB:CC:DD:EE:FF.
 * Rejects malformed strings, all-zero (00:00:00:00:00:00), broadcast
 * (FF:FF:FF:FF:FF:FF), and multicast/group MAC addresses (LSB of first octet = 1).
 *
 * @param {string} mac
 * @returns {{ valid: boolean, normalized: string|null, isLocallyAdministered?: boolean, code?: string, message: string }}
 */
function validateMAC(mac) {
    if (typeof mac !== "string") {
        return {
            valid: false,
            normalized: null,
            code: "INVALID_MAC_TYPE",
            message: "Invalid MAC address: input must be a string."
        };
    }

    const trimmed = mac.trim();
    if (trimmed.length === 0) {
        return {
            valid: false,
            normalized: null,
            code: "EMPTY_MAC",
            message: "Invalid MAC address: address cannot be empty."
        };
    }

    const normalized = normalizeMAC(trimmed);
    if (!normalized) {
        return {
            valid: false,
            normalized: null,
            code: "INVALID_MAC_FORMAT",
            message:
                "Invalid MAC address format. Expected 48-bit hex (e.g., AA:BB:CC:DD:EE:FF, AA-BB-CC-DD-EE-FF, AABB.CCDD.EEFF, or AABBCCDDEEFF)."
        };
    }

    if (normalized === "00:00:00:00:00:00") {
        return {
            valid: false,
            normalized: null,
            code: "ALL_ZERO_MAC",
            message: "Invalid MAC address: the all-zero MAC address (00:00:00:00:00:00) is not allowed."
        };
    }

    if (normalized === "FF:FF:FF:FF:FF:FF") {
        return {
            valid: false,
            normalized: null,
            code: "BROADCAST_MAC",
            message: "Invalid MAC address: the broadcast MAC address (FF:FF:FF:FF:FF:FF) cannot be assigned to a device."
        };
    }

    const firstOctet = parseInt(normalized.slice(0, 2), 16);
    const isMulticast = (firstOctet & 0x01) === 0x01;
    if (isMulticast) {
        return {
            valid: false,
            normalized: null,
            code: "MULTICAST_MAC",
            message: "Invalid MAC address: multicast/group MAC addresses cannot be assigned to unicast device records."
        };
    }

    const isLocallyAdministered = (firstOctet & 0x02) === 0x02;

    return {
        valid: true,
        normalized,
        isLocallyAdministered,
        message: isLocallyAdministered
            ? "Valid MAC address (locally administered / randomized)"
            : "Valid MAC address"
    };
}

/**
 * Looks up the hardware manufacturer from a full or partial MAC address using
 * the built-in local educational OUI dictionary.
 *
 * Supports real-time lookup as soon as the first 3 octets (6 hex characters)
 * are entered. Detects locally administered (randomized) MAC addresses and
 * avoids falsely attributing a hardware manufacturer.
 *
 * @param {string} mac
 * @returns {{
 *   found: boolean,
 *   vendor: string,
 *   oui: string|null,
 *   normalizedMAC: string|null,
 *   isLocallyAdministered: boolean,
 *   isPartial?: boolean,
 *   message: string
 * }}
 */
function lookupVendor(mac) {
    if (typeof mac !== "string" || mac.trim().length === 0) {
        return {
            found: false,
            vendor: "Unknown Vendor",
            oui: null,
            normalizedMAC: null,
            isLocallyAdministered: false,
            isPartial: true,
            message: "Enter at least the first 3 octets of a MAC address to identify the manufacturer."
        };
    }

    const fullNormalized = normalizeMAC(mac);
    const { validChars, hex } = extractPartialMacHex(mac);

    if (!validChars || hex.length > 12) {
        return {
            found: false,
            vendor: "Unknown Vendor",
            oui: null,
            normalizedMAC: null,
            isLocallyAdministered: false,
            message: "Invalid MAC address characters."
        };
    }

    if (hex.length < 6) {
        return {
            found: false,
            vendor: "Unknown Vendor",
            oui: null,
            normalizedMAC: null,
            isLocallyAdministered: false,
            isPartial: true,
            message: "Incomplete MAC address: enter at least 6 hexadecimal characters (3 octets) for OUI lookup."
        };
    }

    const oui = formatOuiFromHex(hex);
    const firstOctet = parseInt(hex.slice(0, 2), 16);
    const isMulticast = (firstOctet & 0x01) === 0x01;
    const isLocallyAdministered = (firstOctet & 0x02) === 0x02;

    if (fullNormalized === "00:00:00:00:00:00" || fullNormalized === "FF:FF:FF:FF:FF:FF" || isMulticast) {
        return {
            found: false,
            vendor: "Unknown Vendor",
            oui,
            normalizedMAC: fullNormalized,
            isLocallyAdministered: false,
            message: "Reserved, broadcast, or multicast MAC addresses do not correspond to a unicast hardware manufacturer."
        };
    }

    if (isLocallyAdministered) {
        return {
            found: false,
            vendor: "Locally Administered / Randomized MAC",
            oui,
            normalizedMAC: fullNormalized,
            isLocallyAdministered: true,
            isPartial: fullNormalized === null,
            message:
                "Locally administered MAC address detected (commonly caused by OS MAC randomization). Manufacturer cannot be reliably identified."
        };
    }

    const vendor = OUI_DATABASE[oui];
    if (vendor) {
        return {
            found: true,
            vendor,
            oui,
            normalizedMAC: fullNormalized,
            isLocallyAdministered: false,
            isPartial: fullNormalized === null,
            message: "Manufacturer identified"
        };
    }

    return {
        found: false,
        vendor: "Unknown Vendor",
        oui,
        normalizedMAC: fullNormalized,
        isLocallyAdministered: false,
        isPartial: fullNormalized === null,
        message: "No matching manufacturer found in local OUI database"
    };
}

/**
 * Alias for {@link lookupVendor} provided for API ergonomics.
 *
 * @param {string} mac
 * @returns {ReturnType<typeof lookupVendor>}
 */
function getVendorFromMAC(mac) {
    return lookupVendor(mac);
}

/**
 * Checks whether an IPv4 address is valid, belongs to the configured host
 * range (192.168.1.2–192.168.1.254), and is not already assigned to another
 * device in the provided collection.
 *
 * @param {string} ip
 * @param {Array<Object>} [devices=[]]
 * @param {string|number|null} [excludeId=null]
 * @returns {{
 *   available: boolean,
 *   ip: string,
 *   code: string,
 *   conflictingDevice: { id: *, name: string, ip: string }|null,
 *   message: string
 * }}
 */
function isIPAvailable(ip, devices = [], excludeId = null) {
    const hostCheck = validateSubnetHostIP(ip);
    if (!hostCheck.valid) {
        return {
            available: false,
            ip: hostCheck.ip,
            code: hostCheck.code,
            conflictingDevice: null,
            message: hostCheck.message
        };
    }

    const sanitizedDevices = sanitizeDeviceArray(devices);
    for (const existing of sanitizedDevices) {
        if (isSameDeviceId(existing, excludeId)) {
            continue;
        }
        if (typeof existing.ip === "string" && existing.ip.trim() === hostCheck.ip) {
            return {
                available: false,
                ip: hostCheck.ip,
                code: "IP_CONFLICT",
                conflictingDevice: {
                    id: existing.id ?? null,
                    name: existing.name || "Unnamed Device",
                    ip: existing.ip.trim()
                },
                message: "This IP address is already assigned to another device."
            };
        }
    }

    return {
        available: true,
        ip: hostCheck.ip,
        code: "AVAILABLE",
        conflictingDevice: null,
        message: `IP address ${hostCheck.ip} is available.`
    };
}

/**
 * Checks whether a MAC address is valid and not already assigned to another
 * device in the provided collection (case-insensitive, format-normalized).
 *
 * @param {string} mac
 * @param {Array<Object>} [devices=[]]
 * @param {string|number|null} [excludeId=null]
 * @returns {{
 *   available: boolean,
 *   mac: string|null,
 *   code: string,
 *   conflictingDevice: { id: *, name: string, mac: string }|null,
 *   message: string
 * }}
 */
function isMACAvailable(mac, devices = [], excludeId = null) {
    const macCheck = validateMAC(mac);
    if (!macCheck.valid) {
        return {
            available: false,
            mac: null,
            code: macCheck.code,
            conflictingDevice: null,
            message: macCheck.message
        };
    }

    const sanitizedDevices = sanitizeDeviceArray(devices);
    for (const existing of sanitizedDevices) {
        if (isSameDeviceId(existing, excludeId)) {
            continue;
        }
        const existingNormalized = normalizeMAC(existing.mac);
        if (existingNormalized && existingNormalized === macCheck.normalized) {
            return {
                available: false,
                mac: macCheck.normalized,
                code: "MAC_CONFLICT",
                conflictingDevice: {
                    id: existing.id ?? null,
                    name: existing.name || "Unnamed Device",
                    mac: existingNormalized
                },
                message: "This MAC address is already assigned to another device."
            };
        }
    }

    return {
        available: true,
        mac: macCheck.normalized,
        code: "AVAILABLE",
        conflictingDevice: null,
        message: `MAC address ${macCheck.normalized} is available.`
    };
}

/**
 * Validates a device object against all networking rules (name, IPv4 format,
 * subnet membership, reserved IP blocking, IP conflicts, MAC format, MAC
 * conflicts) and returns a new enriched device object without mutating input.
 *
 * @param {Object} device
 * @param {Array<Object>} [existingDevices=[]]
 * @returns {{
 *   valid: boolean,
 *   errors: Array<{ field: string, code: string, message: string }>,
 *   warnings: Array<{ field: string, code: string, message: string }>,
 *   device: Object|null
 * }}
 */
function validateAndEnrich(device, existingDevices = []) {
    const errors = [];
    const warnings = [];

    if (!device || typeof device !== "object" || Array.isArray(device)) {
        return {
            valid: false,
            errors: [
                {
                    field: "device",
                    code: "INVALID_DEVICE_OBJECT",
                    message: "Device payload must be a valid object."
                }
            ],
            warnings,
            device: null
        };
    }

    // 1. Validate device name
    const trimmedName = typeof device.name === "string" ? device.name.trim() : "";
    if (trimmedName.length === 0) {
        errors.push({
            field: "name",
            code: "INVALID_DEVICE_NAME",
            message: "Device name is required and must be a non-empty string."
        });
    }

    const excludeId = device.id ?? null;

    // 2. Validate IPv4, subnet membership, reserved addresses, and IP conflicts
    const ipAvailability = isIPAvailable(device.ip, existingDevices, excludeId);
    if (!ipAvailability.available) {
        errors.push({
            field: "ip",
            code: ipAvailability.code,
            message: ipAvailability.message
        });
    }

    // 3. Validate MAC address, normalize, and check MAC conflicts
    const macAvailability = isMACAvailable(device.mac, existingDevices, excludeId);
    if (!macAvailability.available) {
        errors.push({
            field: "mac",
            code: macAvailability.code,
            message: macAvailability.message
        });
    }

    if (errors.length > 0) {
        return {
            valid: false,
            errors,
            warnings,
            device: null
        };
    }

    // 4. Lookup manufacturer & check for locally administered MAC advisory
    const vendorInfo = lookupVendor(macAvailability.mac);
    if (vendorInfo.isLocallyAdministered) {
        warnings.push({
            field: "mac",
            code: "LOCALLY_ADMINISTERED_MAC",
            message: vendorInfo.message
        });
    } else if (!vendorInfo.found) {
        warnings.push({
            field: "mac",
            code: "UNKNOWN_OUI_VENDOR",
            message: vendorInfo.message
        });
    }

    // 5. Compute allocation method and simulated connection telemetry
    const lastOctet = Number(ipAvailability.ip.split(".")[3]);
    const allocationMethod = getAllocationMethod(lastOctet);

    const connectionStatus =
        device.connectionStatus === "Offline" ? "Offline" : "Online";

    let latency = null;
    if (connectionStatus === "Online") {
        if (
            typeof device.latency === "number" &&
            Number.isFinite(device.latency) &&
            device.latency >= 0
        ) {
            latency = Math.round(device.latency);
        } else {
            latency = generateDeterministicLatency(ipAvailability.ip);
        }
    }

    const connectionQuality = classifyConnectionQuality(latency, connectionStatus);

    // 6. Build new enriched device object without mutating original input
    const enrichedDevice = {
        ...device,
        name: trimmedName,
        type:
            typeof device.type === "string" && device.type.trim().length > 0
                ? device.type.trim()
                : "Unknown",
        ip: ipAvailability.ip,
        mac: macAvailability.mac,

        vendor: vendorInfo.vendor,
        oui: vendorInfo.oui,
        isLocallyAdministeredMAC: vendorInfo.isLocallyAdministered,

        ipClass: "Private IPv4 - Class C",
        ipType: "Private IPv4",
        allocationMethod,

        gateway: CONFIG.gateway,
        subnetMask: CONFIG.subnetMask,
        cidr: CONFIG.cidr,

        connectionStatus,
        latency,
        connectionQuality,
        isSimulated: true,

        lastSeen:
            typeof device.lastSeen === "string" && device.lastSeen.trim().length > 0
                ? device.lastSeen
                : new Date().toISOString()
    };

    return {
        valid: true,
        errors: [],
        warnings,
        device: enrichedDevice
    };
}

/**
 * Simulates an ARP-based LAN discovery scan across the configured 192.168.1.0/24
 * subnet. Because browser-only JavaScript cannot access raw ARP tables or send
 * Layer 2 ARP frames, this function operates as a transparent educational
 * simulator.
 *
 * @param {Object} [options={}]
 * @param {boolean} [options.includeOffline=true] - Include simulated offline devices
 * @param {boolean} [options.simulatedDelay=true] - Simulate progressive scan latency
 * @param {Array<Object>} [options.existingDevices=[]] - Existing devices to avoid duplicating
 * @param {Function} [options.onProgress] - Optional callback invoked per discovered device
 * @returns {Promise<Object>} Structured scan result
 */
async function scanLAN(options = {}) {
    if (options !== null && (typeof options !== "object" || Array.isArray(options))) {
        return {
            success: false,
            mode: "SIMULATED_ARP_SCAN",
            isSimulated: true,
            error: {
                code: "INVALID_OPTIONS",
                message: "Scan options must be an object."
            }
        };
    }

    const safeOptions = options || {};
    const includeOffline = safeOptions.includeOffline !== false;
    const simulatedDelay = safeOptions.simulatedDelay !== false;
    const existingDevices = sanitizeDeviceArray(safeOptions.existingDevices);
    const onProgress =
        typeof safeOptions.onProgress === "function" ? safeOptions.onProgress : null;

    const startTime = Date.now();

    // Index existing IPs and normalized MACs to prevent duplicate entries
    const existingIPs = new Set();
    const existingMACs = new Set();
    for (const dev of existingDevices) {
        if (typeof dev.ip === "string") {
            existingIPs.add(dev.ip.trim());
        }
        const normMac = normalizeMAC(dev.mac);
        if (normMac) {
            existingMACs.add(normMac);
        }
    }

    const candidates = SIMULATED_LAN_DEVICES.filter(
        (dev) => includeOffline || dev.connectionStatus === "Online"
    );

    const discoveredDevices = [];
    let skippedDuplicates = 0;

    for (let i = 0; i < candidates.length; i += 1) {
        const candidate = candidates[i];

        if (simulatedDelay) {
            await delay(120);
        }

        const isDuplicate =
            existingIPs.has(candidate.ip) || existingMACs.has(candidate.mac);

        if (isDuplicate) {
            skippedDuplicates += 1;
            if (onProgress) {
                onProgress({
                    processed: i + 1,
                    total: candidates.length,
                    percentage: Math.round(((i + 1) / candidates.length) * 100),
                    latestDevice: null,
                    skipped: true
                });
            }
            continue;
        }

        const enrichment = validateAndEnrich(
            {
                id: candidate.id,
                name: candidate.name,
                type: candidate.type,
                ip: candidate.ip,
                mac: candidate.mac,
                connectionStatus: candidate.connectionStatus,
                latency: candidate.baseLatency
            },
            []
        );

        if (enrichment.valid) {
            const discoveredRecord = {
                ...enrichment.device,
                discoveredAt: new Date().toISOString()
            };
            discoveredDevices.push(discoveredRecord);

            if (onProgress) {
                onProgress({
                    processed: i + 1,
                    total: candidates.length,
                    percentage: Math.round(((i + 1) / candidates.length) * 100),
                    latestDevice: discoveredRecord,
                    skipped: false
                });
            }
        }
    }

    const elapsed = Date.now() - startTime;

    return {
        success: true,
        mode: "SIMULATED_ARP_SCAN",
        isSimulated: true,
        network: `${CONFIG.networkAddress}${CONFIG.cidr}`,
        gateway: CONFIG.gateway,
        gatewayDevice: { ...SIMULATED_GATEWAY },
        scannedAt: new Date().toISOString(),
        duration: elapsed,
        discoveredCount: discoveredDevices.length,
        skippedDuplicates,
        devices: discoveredDevices,
        message: "Simulated LAN scan completed successfully."
    };
}

/**
 * Simulates an ICMP Echo Request (ping) diagnostic against an IPv4 address
 * within the configured 192.168.1.0/24 LAN.
 *
 * NOTE: Standard browser JavaScript cannot send real ICMP packets. This
 * function is an educational simulator that produces realistic ICMP-style
 * reply and timeout logs.
 *
 * @param {string} ip - Target IPv4 address
 * @param {Object} [options={}]
 * @param {number} [options.count=4] - Number of echo requests (1–20)
 * @param {Array<Object>} [options.devices] - Optional current device list to check reachability against
 * @param {boolean} [options.simulatedDelay=false] - Add small async delay per packet
 * @returns {Promise<Object>} Structured ping result
 */
async function pingDevice(ip, options = {}) {
    if (options !== null && (typeof options !== "object" || Array.isArray(options))) {
        return {
            success: false,
            mode: "SIMULATED_ICMP",
            isSimulated: true,
            error: {
                code: "INVALID_OPTIONS",
                message: "Ping options must be an object."
            }
        };
    }

    const safeOptions = options || {};
    const ipValidation = validateIPv4(ip);
    if (!ipValidation.valid) {
        return {
            success: false,
            mode: "SIMULATED_ICMP",
            isSimulated: true,
            error: {
                code: ipValidation.code,
                message: ipValidation.message
            }
        };
    }

    const count = safeOptions.count === undefined ? 4 : safeOptions.count;
    if (
        typeof count !== "number" ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > 20
    ) {
        return {
            success: false,
            mode: "SIMULATED_ICMP",
            isSimulated: true,
            error: {
                code: "INVALID_PACKET_COUNT",
                message: "Packet count must be an integer between 1 and 20."
            }
        };
    }

    const [o1, o2, o3, o4] = ipValidation.octets;
    const targetIP = ipValidation.ip;

    if (o1 !== 192 || o2 !== 168 || o3 !== 1) {
        return {
            success: false,
            mode: "SIMULATED_ICMP",
            isSimulated: true,
            error: {
                code: "OUT_OF_SUBNET",
                message: `Target IP ${targetIP} is outside the configured LAN subnet (${CONFIG.networkAddress}${CONFIG.cidr}).`
            }
        };
    }

    if (o4 === 0 || o4 === 255) {
        return {
            success: false,
            mode: "SIMULATED_ICMP",
            isSimulated: true,
            error: {
                code: o4 === 0 ? "RESERVED_NETWORK_ID" : "RESERVED_BROADCAST",
                message:
                    o4 === 0
                        ? `Cannot ping reserved Network ID (${CONFIG.networkAddress}).`
                        : `Cannot ping reserved Broadcast Address (${CONFIG.broadcastAddress}).`
            }
        };
    }

    const simulatedDelay = safeOptions.simulatedDelay === true;

    // Resolve target host: check gateway first, then caller-supplied devices, then built-in sample devices
    let targetHost = null;
    let isGatewayTarget = false;

    if (targetIP === CONFIG.gateway) {
        targetHost = SIMULATED_GATEWAY;
        isGatewayTarget = true;
    } else {
        const providedDevices = sanitizeDeviceArray(safeOptions.devices);
        targetHost =
            providedDevices.find(
                (dev) => typeof dev.ip === "string" && dev.ip.trim() === targetIP
            ) || null;

        if (!targetHost) {
            targetHost =
                SIMULATED_LAN_DEVICES.find((dev) => dev.ip === targetIP) || null;
        }
    }

    const isReachable =
        targetHost !== null && targetHost.connectionStatus !== "Offline";

    const logs = [];
    const latencies = [];
    let received = 0;

    const baseLatency = isReachable
        ? typeof targetHost.latency === "number" && Number.isFinite(targetHost.latency)
            ? targetHost.latency
            : typeof targetHost.baseLatency === "number"
              ? targetHost.baseLatency
              : generateDeterministicLatency(targetIP)
        : null;

    for (let seq = 1; seq <= count; seq += 1) {
        if (simulatedDelay) {
            await delay(120);
        }

        if (isReachable) {
            // Add realistic small jitter (+/- 3 ms, minimum 1 ms)
            const jitter = Math.floor(Math.random() * 7) - 3;
            const rtt = Math.max(1, Math.round(baseLatency + jitter));
            latencies.push(rtt);
            received += 1;
            const ttl = isGatewayTarget ? 64 : 64;
            logs.push(`Reply from ${targetIP}: bytes=32 time=${rtt}ms TTL=${ttl}`);
        } else {
            logs.push("Request timed out.");
        }
    }

    const lost = count - received;
    const packetLoss = Number(((lost / count) * 100).toFixed(2));

    const minLatency = latencies.length > 0 ? Math.min(...latencies) : null;
    const maxLatency = latencies.length > 0 ? Math.max(...latencies) : null;
    const averageLatency =
        latencies.length > 0
            ? Math.round(
                  latencies.reduce((sum, val) => sum + val, 0) / latencies.length
              )
            : null;

    return {
        success: true,
        ip: targetIP,
        targetName: targetHost ? targetHost.name || "Unknown Host" : "Unassigned Host",
        isGateway: isGatewayTarget,
        reachable: isReachable,
        transmitted: count,
        received,
        lost,
        packetLoss,
        minLatency,
        maxLatency,
        averageLatency,
        logs,
        mode: "SIMULATED_ICMP",
        isSimulated: true
    };
}

/**
 * Computes real-time networking statistics for the dashboard from a device
 * collection. Ignores invalid, reserved, out-of-subnet, and duplicate IP
 * addresses so telemetry cannot be skewed by malformed records.
 *
 * @param {Array<Object>} [devices=[]]
 * @returns {Object} Structured network telemetry statistics
 */
function getStats(devices = []) {
    const sanitized = sanitizeDeviceArray(devices);
    const seenValidIPs = new Set();

    let totalDevices = 0;
    let onlineDevices = 0;
    let offlineDevices = 0;

    for (const dev of sanitized) {
        const hostCheck = validateSubnetHostIP(dev.ip);
        if (!hostCheck.valid) {
            continue;
        }
        if (seenValidIPs.has(hostCheck.ip)) {
            continue;
        }

        seenValidIPs.add(hostCheck.ip);
        totalDevices += 1;

        if (dev.connectionStatus === "Offline") {
            offlineDevices += 1;
        } else {
            onlineDevices += 1;
        }
    }

    const allocatedIPs = seenValidIPs.size;
    const availableIPs = Math.max(0, CONFIG.totalUsableHosts - allocatedIPs);
    const utilizationPercentage = Number(
        ((allocatedIPs / CONFIG.totalUsableHosts) * 100).toFixed(2)
    );

    return {
        totalDevices,
        onlineDevices,
        offlineDevices,

        availableIPs,
        allocatedIPs,
        totalUsableHosts: CONFIG.totalUsableHosts,

        networkAddress: CONFIG.networkAddress,
        broadcastAddress: CONFIG.broadcastAddress,

        gateway: CONFIG.gateway,
        subnetMask: CONFIG.subnetMask,
        cidr: CONFIG.cidr,

        networkRange: `${CONFIG.ipRangeStart} - ${CONFIG.ipRangeEnd}`,
        utilizationPercentage
    };
}

/**
 * Returns the active simulated LAN configuration along with a clear simulation
 * indicator and educational metadata.
 *
 * @returns {Object}
 */
function getNetworkInfo() {
    return {
        ...CONFIG,
        staticRange: { ...CONFIG.staticRange },
        dhcpRange: { ...CONFIG.dhcpRange },
        networkCidr: `${CONFIG.networkAddress}${CONFIG.cidr}`,
        ipClassLabel: "Private IPv4 - Class C (RFC 1918 /24 CIDR)",
        isSimulated: true,
        mode: "SIMULATED_PRIVATE_LAN",
        note: "Simulated private IPv4 /24 LAN running locally in the browser. ARP discovery and ICMP ping are educational simulations."
    };
}

/**
 * General-purpose IPv4 CIDR subnet calculator for educational demonstration.
 * Supports any valid prefix length from /0 to /32 and clearly indicates
 * whether the calculated subnet matches the application's enforced /24 LAN.
 *
 * @param {string} ip - Any valid IPv4 address
 * @param {number} [prefixLength=24] - CIDR prefix length (0–32)
 * @returns {Object} Structured subnet calculation result
 */
function calculateSubnet(ip, prefixLength = 24) {
    const ipValidation = validateIPv4(ip);
    if (!ipValidation.valid) {
        return {
            success: false,
            error: {
                code: ipValidation.code,
                message: ipValidation.message
            }
        };
    }

    const prefix = Number(prefixLength);
    if (
        typeof prefixLength === "boolean" ||
        prefixLength === null ||
        prefixLength === "" ||
        !Number.isInteger(prefix) ||
        prefix < 0 ||
        prefix > 32
    ) {
        return {
            success: false,
            error: {
                code: "INVALID_PREFIX_LENGTH",
                message: "Prefix length must be an integer between 0 and 32."
            }
        };
    }

    const ipUint = octetsToUint32(ipValidation.octets);
    const maskUint = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    const networkUint = (ipUint & maskUint) >>> 0;
    const hostBits = 32 - prefix;
    const totalAddresses = Math.pow(2, hostBits);
    const broadcastUint =
        prefix === 0 ? 0xffffffff : (networkUint | (~maskUint >>> 0)) >>> 0;

    const networkAddress = uint32ToIPv4(networkUint);
    const broadcastAddress = uint32ToIPv4(broadcastUint);
    const subnetMask = uint32ToIPv4(maskUint);

    let firstUsableHost;
    let lastUsableHost;
    let totalUsableHosts;

    if (prefix === 32) {
        firstUsableHost = networkAddress;
        lastUsableHost = networkAddress;
        totalUsableHosts = 1;
    } else if (prefix === 31) {
        // RFC 3021 point-to-point link
        firstUsableHost = networkAddress;
        lastUsableHost = broadcastAddress;
        totalUsableHosts = 2;
    } else {
        firstUsableHost = uint32ToIPv4((networkUint + 1) >>> 0);
        lastUsableHost = uint32ToIPv4((broadcastUint - 1) >>> 0);
        totalUsableHosts = totalAddresses - 2;
    }

    return {
        success: true,
        inputIP: ipValidation.ip,
        networkAddress,
        broadcastAddress,
        subnetMask,
        cidr: `/${prefix}`,
        prefixLength: prefix,
        firstUsableHost,
        lastUsableHost,
        totalAddresses,
        totalUsableHosts,
        matchesApplicationLAN:
            networkAddress === CONFIG.networkAddress && prefix === CONFIG.prefixLength
    };
}

// ============================================================================
// 6. PUBLIC MODULE EXPORT
// ============================================================================

/**
 * Public Networking Module API for "Who's on My Network?"
 */
export const NetworkModule = Object.freeze({
    CONFIG,
    validateIPv4,
    validateMAC,
    normalizeMAC,
    lookupVendor,
    getVendorFromMAC,
    validateAndEnrich,
    scanLAN,
    pingDevice,
    getStats,
    getNetworkInfo,
    isIPAvailable,
    isMACAvailable,
    calculateSubnet
});
