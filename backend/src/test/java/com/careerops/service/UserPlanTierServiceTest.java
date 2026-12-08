package com.careerops.service;

import com.careerops.model.OrgMember;
import com.careerops.model.PlanTier;
import com.careerops.model.Subscription;
import com.careerops.model.SubscriptionPlan;
import com.careerops.model.SubscriptionStatus;
import com.careerops.model.UserProfile;
import com.careerops.repository.OrgMemberRepository;
import com.careerops.repository.SubscriptionRepository;
import com.careerops.repository.UserProfileRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserPlanTierServiceTest {

    @Mock OrganizationSubscriptionResolver subscriptionResolver;
    @Mock SubscriptionRepository subscriptionRepository;
    @Mock OrgMemberRepository orgMemberRepository;
    @Mock UserProfileRepository userProfileRepository;

    @InjectMocks UserPlanTierService service;

    @Test
    void resolveForUser_usesSubscriptionPlanAndPatchesProfileWithoutEntitySave() {
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        SubscriptionContext ctx = new SubscriptionContext(
                orgId, UUID.randomUUID(), SubscriptionPlan.FREE, SubscriptionStatus.ACTIVE, null);

        when(subscriptionResolver.resolveForUser(userId)).thenReturn(ctx);
        when(userProfileRepository.patchPlanTier(userId, PlanTier.FREE)).thenReturn(1);

        PlanTier tier = service.resolveForUser(userId);

        assertThat(tier).isEqualTo(PlanTier.FREE);
        verify(userProfileRepository).patchPlanTier(userId, PlanTier.FREE);
        // Full-entity save bumped @Version and made editor saves 409.
        verify(userProfileRepository, never()).save(any());
    }

    @Test
    void syncOrgMembersFromSubscription_mapsEnterpriseToPremium() {
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Subscription subscription = new Subscription();
        subscription.setId(UUID.randomUUID());
        subscription.setOrganizationId(orgId);
        subscription.setPlan(SubscriptionPlan.ENTERPRISE);
        subscription.setStatus(SubscriptionStatus.ACTIVE);

        when(subscriptionRepository.findByOrganizationId(orgId)).thenReturn(Optional.of(subscription));
        when(orgMemberRepository.findByOrgId(orgId))
                .thenReturn(List.of(OrgMember.builder().orgId(orgId).userId(userId).status("active").build()));
        when(userProfileRepository.patchPlanTier(userId, PlanTier.PREMIUM)).thenReturn(1);

        service.syncOrgMembersFromSubscription(orgId);

        verify(userProfileRepository).patchPlanTier(userId, PlanTier.PREMIUM);
    }
}
