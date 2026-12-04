package com.careerops.service;

import com.careerops.model.UserProfile;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RoleQueryCatalogTest {

    @Test
    void oneQueryPerFamilyEvenWhenManyUsersShareIt() {
        UserProfile fe = profile("Frontend Developer");
        UserProfile fe2 = profile("Front-End Engineer");
        UserProfile be = profile("Backend Developer");
        UserProfile fs = profile("Full Stack Developer");

        assertEquals(
                List.of("Frontend Developer", "Backend Developer", "Full Stack Developer"),
                RoleQueryCatalog.queries(List.of(fe, fe2, be, fs)));
    }

    private static UserProfile profile(String role) {
        UserProfile p = new UserProfile();
        p.setOnboarded(true);
        p.setTargetRoles(new String[]{role});
        return p;
    }
}
