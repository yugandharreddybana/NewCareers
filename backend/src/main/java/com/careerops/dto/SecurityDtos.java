package com.careerops.dto;

import java.util.UUID;

public class SecurityDtos {

    public record SsoProviderResponse(
        UUID id,
        String providerType,
        String metadataUrl,
        boolean enabled
    ) {}

    public record UpdateSsoProviderRequest(
        String providerType,
        String metadataUrl,
        String clientId,
        String clientSecret,
        boolean enabled
    ) {}
}
