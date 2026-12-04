package com.careerops.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ExperienceBandTest {

    @Test
    void mapsProfileAndJob() {
        assertEquals(1, ExperienceBand.ofProfile("Entry"));
        assertEquals(3, ExperienceBand.ofProfile("Senior"));
        assertEquals(4, ExperienceBand.ofJob("Staff Engineer", "lead a team"));
        assertEquals(-1, ExperienceBand.ofJob("Software Engineer", "build APIs"));
        assertEquals(-1, ExperienceBand.ofJob("Software Engineer", "internal platform team"));
        assertEquals(-1, ExperienceBand.ofJob("Engineering Manager", "leadership across squads"));
    }

    @Test
    void rejectsATwoBandGap() {
        assertTrue(ExperienceBand.compatible(1, 2));
        assertFalse(ExperienceBand.compatible(1, 3));
        assertTrue(ExperienceBand.compatible(-1, 4));
    }
}
