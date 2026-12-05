package com.careerops.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RoleFamilyTest {

    @Test
    void classifiesTheThreeProductFamilies() {
        assertEquals("frontend", RoleFamily.classify("Senior Frontend Developer"));
        assertEquals("backend", RoleFamily.classify("Back-End Engineer"));
        assertEquals("fullstack", RoleFamily.classify("Full Stack Developer"));
    }

    @Test
    void frontendTargetDoesNotMatchBackendTitle() {
        assertFalse(RoleFamily.matches("Backend Developer", new String[]{"Frontend Developer"}));
        assertTrue(RoleFamily.matches("React Frontend Developer", new String[]{"Frontend Developer"}));
    }

    @Test
    void fullstackDoesNotSwallowFrontendOnlyTitles() {
        assertFalse(RoleFamily.matches("Frontend Developer", new String[]{"Full Stack Developer"}));
        assertTrue(RoleFamily.matches("Full-Stack Engineer", new String[]{"Full Stack Developer"}));
    }

    @Test
    void stopWordTargetMatchesWhenEveryTokenIsInTheTitle() {
        assertTrue(RoleFamily.matches("Software Engineer", new String[]{"Software Engineer"}));
        assertTrue(RoleFamily.matches("Senior Software Engineer", new String[]{"Software Engineer"}));
        assertFalse(RoleFamily.matches("Frontend Developer", new String[]{"Software Engineer"}));
    }
}
