package com.careerops.repository;

import com.careerops.model.PlanTier;
import com.careerops.model.UserProfile;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserProfileRepository extends JpaRepository<UserProfile, UUID> {
    /** Not @Cacheable - caching JPA entities breaks optimistic locking on profile writes. */
    Optional<UserProfile> findByUserId(UUID userId);
    List<UserProfile> findAllByOnboardedTrue();

    /** Updates onboarding_delivery without loading a cached/detached entity (avoids optimistic-lock races). */
    @CacheEvict(value = "user-profile", key = "#userId")
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
        UPDATE careerops.user_profiles
        SET onboarding_delivery = CAST(:json AS JSON)
        WHERE user_id = :userId
        """, nativeQuery = true)
    int patchOnboardingDelivery(@Param("userId") UUID userId, @Param("json") String json);

    @Query(value = """
        SELECT onboarding_delivery
        FROM careerops.user_profiles
        WHERE user_id = :userId
        """, nativeQuery = true)
    String findOnboardingDeliveryJson(@Param("userId") UUID userId);

    /**
     * Onboarding check without loading the entity: @PostLoad decryption dirties encrypted
     * fields, and a flush in a login/refresh transaction rewrote the whole row and bumped
     * @Version, causing editor/import saves to 409.
     */
    @Query(value = """
        SELECT CASE
                 WHEN p.onboarded = TRUE THEN TRUE
                 WHEN p.onboarded = FALSE THEN FALSE
                 WHEN COALESCE(CARDINALITY(p.target_roles), 0) > 0 THEN TRUE
                 WHEN p.goal_title IS NOT NULL THEN TRUE
                 ELSE p.location IS NOT NULL AND p.min_match_percent IS NOT NULL
               END
        FROM careerops.user_profiles p
        WHERE p.user_id = :userId
        """, nativeQuery = true)
    Boolean findOnboardedByUserId(@Param("userId") UUID userId);

    @Query(value = "SELECT version FROM careerops.user_profiles WHERE user_id = :userId", nativeQuery = true)
    Long findVersionByUserId(@Param("userId") UUID userId);

    /**
     * Patches plan_tier only. Never rewrites profile content or bumps @Version, so
     * a quota poll cannot clobber a concurrent editor/import save.
     */
    @CacheEvict(value = "user-profile", key = "#userId")
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE UserProfile p SET p.planTier = :tier WHERE p.userId = :userId AND p.planTier <> :tier")
    int patchPlanTier(@Param("userId") UUID userId, @Param("tier") PlanTier tier);
}

