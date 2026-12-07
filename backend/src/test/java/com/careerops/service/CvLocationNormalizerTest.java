package com.careerops.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CvLocationNormalizerTest {

    @Test
    void trailingCityCountry_stripsCompanyTagline() {
        assertThat(CvLocationNormalizer.trailingCityCountry("Shaping Success Stories Dublin, Ireland"))
            .isEqualTo("Dublin, Ireland");
    }

    @Test
    void normalizeProfileLocation_rejectsTaglineMashup() {
        assertThat(CvLocationNormalizer.normalizeProfileLocation("Shaping Success Stories Dublin, Ireland"))
            .isEqualTo("Dublin, Ireland");
    }
}
