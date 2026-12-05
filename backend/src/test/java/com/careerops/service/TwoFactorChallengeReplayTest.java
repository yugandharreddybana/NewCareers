package com.careerops.service;

import com.careerops.exception.ApiException;
import com.careerops.model.UserTwoFactor;
import com.careerops.repository.UserTwoFactorRepository;
import com.careerops.security.AesGcmCodec;
import com.careerops.security.JwtService;
import dev.samstevens.totp.code.CodeVerifier;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Tests that two-factor challenge tokens are single-use: verifying a challenge
 * consumes its JTI via {@link JwtService#revokeTokenByJti(String)}, so a
 * second attempt with the same token is rejected because
 * {@link JwtService#parseTwoFactorChallenge(String)} rejects already-revoked
 * JTIs.
 */
@ExtendWith(MockitoExtension.class)
class TwoFactorChallengeReplayTest {

    @Mock UserTwoFactorRepository repo;
    @Mock PasswordEncoder encoder;
    @Mock JwtService jwt;
    @Mock CodeVerifier verifier;

    @InjectMocks TwoFactorService service;

    UUID userId = UUID.randomUUID();
    String challengeToken = "fake.challenge.token";
    String jti = "challenge-jti-123";

    @BeforeEach
    void setUp() throws Exception {
        // Fixed 32-byte test KEK (base64 of 32 zero bytes)
        Field kekField = TwoFactorService.class.getDeclaredField("masterKekEncoded");
        kekField.setAccessible(true);
        kekField.set(service, "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");

        // TwoFactorService verifier is final+inline, so @InjectMocks cannot
        // replace it. Inject the mock via reflection instead.
        ReflectionTestUtils.setField(service, "verifier", verifier);
    }

    private UserTwoFactor enabledRowWithSecret(String secret) {
        // Encrypt the secret with the test KEK so decrypt() in verifyLoginCode works
        var key = AesGcmCodec.decodeKey("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", "test-kek");
        String encrypted = AesGcmCodec.encryptUtf8(key, secret);
        UserTwoFactor row = new UserTwoFactor();
        row.setUserId(userId);
        row.setEnabledAt(Instant.now());
        row.setSecretEncrypted(encrypted);
        return row;
    }

    private void mockChallengeParsed() {
        Claims claims = mock(Claims.class);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(claims.get("rememberMe", Boolean.class)).thenReturn(false);
        when(claims.getId()).thenReturn(jti);
        when(jwt.parseTwoFactorChallenge(challengeToken)).thenReturn(claims);
    }

    @Test
    @DisplayName("first valid verification consumes challenge JTI")
    void firstVerificationConsumesJti() {
        mockChallengeParsed();
        when(repo.findById(userId)).thenReturn(Optional.of(enabledRowWithSecret("123456")));
        when(verifier.isValidCode(anyString(), eq("123456"))).thenReturn(true);

        service.verifyLoginCode(challengeToken, "123456");

        verify(jwt, times(1)).revokeTokenByJti(jti);
    }

    @Test
    @DisplayName("invalid code also consumes challenge JTI (no retry with different code)")
    void invalidCodeConsumesJti() {
        mockChallengeParsed();
        when(repo.findById(userId)).thenReturn(Optional.of(enabledRowWithSecret("123456")));
        lenient().when(verifier.isValidCode(anyString(), eq("000000"))).thenReturn(false);

        assertThatThrownBy(() -> service.verifyLoginCode(challengeToken, "000000"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Invalid verification code");

        verify(jwt, times(1)).revokeTokenByJti(jti);
    }

    @Test
    @DisplayName("replay with same challenge is rejected because JTI is revoked")
    void replayRejected() {
        mockChallengeParsed();
        when(repo.findById(userId)).thenReturn(Optional.of(enabledRowWithSecret("123456")));
        when(verifier.isValidCode(anyString(), eq("123456"))).thenReturn(true);

        // First verification succeeds
        service.verifyLoginCode(challengeToken, "123456");
        verify(jwt, times(1)).revokeTokenByJti(jti);

        // Second attempt: parseTwoFactorChallenge rejects revoked JTI
        when(jwt.parseTwoFactorChallenge(challengeToken))
                .thenThrow(new JwtException("Token has been revoked"));

        assertThatThrownBy(() -> service.verifyLoginCode(challengeToken, "123456"))
                .isInstanceOf(JwtException.class)
                .hasMessageContaining("revoked");
    }

    @Test
    @DisplayName("revokeTokenByJti is called with the challenge JTI")
    void revokeCalledWithChallengeJti() {
        ArgumentCaptor<String> captor = ArgumentCaptor.forClass(String.class);
        mockChallengeParsed();
        when(repo.findById(userId)).thenReturn(Optional.of(enabledRowWithSecret("123456")));
        when(verifier.isValidCode(anyString(), eq("123456"))).thenReturn(true);

        service.verifyLoginCode(challengeToken, "123456");

        verify(jwt).revokeTokenByJti(captor.capture());
        assertThat(captor.getValue()).isEqualTo(jti);
    }
}
