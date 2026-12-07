package com.careerops.service;

import com.careerops.dto.DossierProfileDtos.*;
import com.careerops.model.DossierProfileData;
import com.careerops.model.DossierProfileData.Basics;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ProfileImportApplyServiceTest {

    private final ProfileImportApplyService apply = new ProfileImportApplyService();

    @Test
    void mergeKeepsExistingAndAddsImported() {
        DossierProfileData existing = DossierProfileData.builder()
                .basics(Basics.builder().name("Ada").city("Dublin").build())
                .skills(List.of())
                .experience(List.of())
                .build();

        ImportedProfile imported = new ImportedProfile(
                Basics.builder().name("Ada Lovelace").summary("Builder").build(),
                List.of(new ImportedSkill("Java", true)),
                List.of(),
                List.of(new ImportedExperience("Engineer", "Acme", "Dublin", "", false, "Shipped", List.of("Java"),
                        2020, 1, null, null, true, List.of())),
                List.of(),
                List.of(),
                List.of(new ImportedCertification("AWS CCP", "Amazon", 2024, null, null, null, "", "", List.of())),
                List.of(),
                List.of(),
                List.of(),
                null
        );

        DossierProfileData merged = apply.apply(existing, imported, "merge");
        assertEquals("Ada Lovelace", merged.getBasics().getName());
        assertEquals("Dublin", merged.getBasics().getCity());
        assertEquals(1, merged.getExperience().size());
        assertEquals(1, merged.getCertifications().size());
        assertEquals("AWS CCP", merged.getCertifications().get(0).getName());
    }

    @Test
    void replaceClearsCollectionsFirst() {
        DossierProfileData existing = DossierProfileData.builder()
                .basics(Basics.builder().name("Old").build())
                .experience(List.of(DossierProfileData.ExperienceItem.builder()
                        .id("1").role("Old role").company("X").volunteering(false).bullets("").build()))
                .build();

        ImportedProfile imported = new ImportedProfile(
                Basics.builder().name("New").build(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                null
        );

        DossierProfileData replaced = apply.apply(existing, imported, "replace");
        assertEquals("New", replaced.getBasics().getName());
        assertTrue(replaced.getExperience().isEmpty());
    }
}
