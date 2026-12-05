package com.careerops.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tests that {@code X-Forwarded-For} is only honored when the immediate peer
 * is a trusted proxy (loopback or configured CIDR). Clients must not be able
 * to forge {@code X-Forwarded-For} to spoof their IP and bypass IP-based
 * rate limiting or corrupt refresh-token binding.
 */
class TrustedProxyIpResolverTest {

    @Test
    @DisplayName("loopback remote addr trusts X-Forwarded-For")
    void loopbackTrustsForwardedFor() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr("127.0.0.1");
        req.addHeader("X-Forwarded-For", "203.0.113.5, 10.0.0.1");

        String ip = TrustedProxyIpResolver.resolveClientIp(req);
        assertThat(ip).isEqualTo("203.0.113.5");
        assertThat(TrustedProxyIpResolver.trustForwardedFor(req)).isTrue();
    }

    @Test
    @DisplayName("non-loopback remote addr without configured CIDR ignores X-Forwarded-For")
    void untrustedPeerIgnoresForwardedFor() throws UnknownHostException {
        // Use a public IP that is definitely not loopback and not in any
        // TRUSTED_PROXY_CIDRS (none are configured by default).
        InetAddress publicIp = InetAddress.getByName("203.0.113.10");
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr(publicIp.getHostAddress());
        req.addHeader("X-Forwarded-For", "1.2.3.4, 5.6.7.8");

        String ip = TrustedProxyIpResolver.resolveClientIp(req);
        assertThat(ip).isEqualTo(publicIp.getHostAddress());
        assertThat(TrustedProxyIpResolver.trustForwardedFor(req)).isFalse();
    }

    @Test
    @DisplayName("TRUSTED_PROXY_CIDRS allows configured proxy range")
    void configuredCidrTrustsForwardedFor() {
        // Inject a trusted CIDR covering 10.0.0.0/8 for this test
        TrustedProxyIpResolver.setTrustedCidrsForTesting(List.of("10.0.0.0/8"));
        try {
            MockHttpServletRequest req = new MockHttpServletRequest();
            req.setRemoteAddr("10.0.0.1");
            req.addHeader("X-Forwarded-For", "203.0.113.99, 10.0.0.1");

            String ip = TrustedProxyIpResolver.resolveClientIp(req);
            assertThat(ip).isEqualTo("203.0.113.99");
            assertThat(TrustedProxyIpResolver.trustForwardedFor(req)).isTrue();
        } finally {
            TrustedProxyIpResolver.resetTrustedCidrsForTesting();
        }
    }

    @Test
    @DisplayName("IPv6 loopback trusts X-Forwarded-For")
    void ipv6LoopbackTrustsForwardedFor() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr("0:0:0:0:0:0:0:1");
        req.addHeader("X-Forwarded-For", "2001:db8::1");

        String ip = TrustedProxyIpResolver.resolveClientIp(req);
        assertThat(ip).isEqualTo("2001:db8::1");
    }

    @Test
    @DisplayName("missing X-Forwarded-For falls back to remoteAddr")
    void noForwardedForFallsBackToRemote() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr("192.168.1.50");

        String ip = TrustedProxyIpResolver.resolveClientIp(req);
        assertThat(ip).isEqualTo("192.168.1.50");
    }

    @Test
    @DisplayName("empty X-Forwarded-For falls back to remoteAddr")
    void emptyForwardedForFallsBackToRemote() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr("192.168.1.50");
        req.addHeader("X-Forwarded-For", "");

        String ip = TrustedProxyIpResolver.resolveClientIp(req);
        assertThat(ip).isEqualTo("192.168.1.50");
    }
}
