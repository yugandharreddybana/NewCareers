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
        assertEquals(-1, ExperienceBand.ofJob("Software Engineer", "you will lead a team"));
        assertEquals(-1, ExperienceBand.ofJob("Software Engineer", "the staff and principal report to the head of engineering"));
        assertEquals(-1, ExperienceBand.ofJob("Software Engineer", "build APIs"));
        assertEquals(-1, ExperienceBand.ofJob("Software Engineer", "internal platform team"));
        assertEquals(-1, ExperienceBand.ofJob("Engineering Manager", "leadership across squads"));
        assertEquals(0, ExperienceBand.ofJob("Software Engineer", "This internship is paid"));
        assertEquals(1, ExperienceBand.ofJob("Analyst", "graduates welcome"));
        assertEquals(0, ExperienceBand.ofJob("Software Engineer", "paid internships"));
        assertEquals(1, ExperienceBand.ofJob("Analyst", "juniors welcome"));
        assertEquals(-1, ExperienceBand.ofJob("Engineering Manager", "leading the squad"));
        assertEquals(-1, ExperienceBand.ofJob("Software Engineer", "seniority is unstated"));
    }

    @Test
    void rejectsATwoBandGap() {
        assertTrue(ExperienceBand.compatible(1, 2));
        assertFalse(ExperienceBand.compatible(1, 3));
        assertTrue(ExperienceBand.compatible(-1, 4));
    }
}
