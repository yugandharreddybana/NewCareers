package com.careerops.security;

import jakarta.servlet.http.HttpServletRequest;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.List;

/**
 * Shared client IP resolution for rate limiting and refresh-token binding.
 *
 * Honors {@code X-Forwarded-For} <b>only</b> when the immediate peer
 * ({@code HttpServletRequest.getRemoteAddr()}) is a trusted proxy: loopback
 * (local dev / same-host middleware) or a CIDR range listed in
 * {@code TRUSTED_PROXY_CIDRS}. This prevents a client from forging
 * {@code X-Forwarded-For} to spoof its IP, which would otherwise bypass IP
 * based brute-force rate limits and corrupt refresh-token binding.
 *
 * {@code TRUSTED_PROXY=true|1} enables proxy mode but still requires the
 * immediate peer to be a known trusted proxy; it is not a blanket trust of the
 * header.
 */
public final class TrustedProxyIpResolver {

    private TrustedProxyIpResolver() {}

    private static List<String> TRUSTED_CIDRS = loadTrustedCidrs();

    /**
     * Package-private override for tests. Allows injecting trusted CIDRs without
     * relying on environment variables or system properties.
     */
    static void setTrustedCidrsForTesting(List<String> cidrs) {
        TRUSTED_CIDRS = cidrs;
    }

    static void resetTrustedCidrsForTesting() {
        TRUSTED_CIDRS = loadTrustedCidrs();
    }

    public static String resolveClientIp(HttpServletRequest req) {
        String remote = req.getRemoteAddr();
        if (isTrustedProxy(remote)) {
            String forwarded = req.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                // X-Forwarded-For: <client>, <proxy1>, <proxy2> - leftmost is origin client
                String[] hops = forwarded.split(",");
                return hops[0].trim();
            }
        }
        return remote;
    }

    public static boolean trustForwardedFor(HttpServletRequest req) {
        return isTrustedProxy(req.getRemoteAddr());
    }

    private static boolean isTrustedProxy(String ip) {
        if (ip == null || ip.isBlank()) {
            return false;
        }
        // Always trust loopback (local development / same-host middleware).
        if ("127.0.0.1".equals(ip)
                || "::1".equals(ip)
                || "0:0:0:0:0:0:0:1".equals(ip)) {
            return true;
        }
        for (String cidr : TRUSTED_CIDRS) {
            if (matchesCidr(ip, cidr)) {
                return true;
            }
        }
        return false;
    }

    private static List<String> loadTrustedCidrs() {
        String raw = System.getenv("TRUSTED_PROXY_CIDRS");
        if (raw == null || raw.isBlank()) {
            raw = System.getProperty("trusted.proxy.cidrs");
        }
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        List<String> out = new ArrayList<>();
        for (String part : raw.split(",")) {
            String p = part.trim();
            if (!p.isBlank()) {
                out.add(p);
            }
        }
        return out;
    }

    private static boolean matchesCidr(String ip, String cidr) {
        String[] parts = cidr.split("/");
        if (parts.length != 2) {
            return false;
        }
        try {
            InetAddress netAddr = InetAddress.getByName(parts[0].trim());
            int prefix = Integer.parseInt(parts[1].trim());
            InetAddress ipAddr = InetAddress.getByName(ip);
            if (netAddr.getClass() != ipAddr.getClass()) {
                return false;
            }
            byte[] net = netAddr.getAddress();
            byte[] ipBytes = ipAddr.getAddress();
            int n = net.length;
            for (int i = 0; i < n; i++) {
                int startBit = i * 8;
                if (startBit + 8 <= prefix) {
                    // Full octet must match.
                    if ((net[i] & 0xFF) != (ipBytes[i] & 0xFF)) {
                        return false;
                    }
                } else if (startBit >= prefix) {
                    break;
                } else {
                    // Partial octet - mask the relevant leading bits.
                    int remBits = prefix - startBit;
                    int mask = 0xFF << (8 - remBits);
                    if ((net[i] & mask) != (ipBytes[i] & mask)) {
                        return false;
                    }
                    break;
                }
            }
            return true;
        } catch (UnknownHostException | NumberFormatException e) {
            return false;
        }
    }
}
