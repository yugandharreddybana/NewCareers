package com.careerops.service;

import com.careerops.dto.ProfileEditorDtos.*;
import com.careerops.model.ProfileData;
import com.careerops.model.ProfileData.Basics;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ProfileImportApplyServiceTest {

    private final ProfileImportApplyService apply = new ProfileImportApplyService();

    @Test
    void mergeKeepsExistingAndAddsImported() {
        Basics existingBasics = new Basics();
        existingBasics.setName("Ada");
        existingBasics.setCity("Dublin");
        ProfileData existing = ProfileData.builder()
                .basics(existingBasics)
                .skills(List.of())
                .experience(List.of())
                .build();

        Basics importedBasics = new Basics();
        importedBasics.setName("Ada Lovelace");
        importedBasics.setSummary("Builder");
        ImportedProfile imported = new ImportedProfile(
                importedBasics,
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

        ProfileData merged = apply.apply(existing, imported, "merge");
        assertEquals("Ada Lovelace", merged.getBasics().getName());
        assertEquals("Dublin", merged.getBasics().getCity());
        assertEquals(1, merged.getExperience().size());
        assertEquals(1, merged.getCertifications().size());
        assertEquals("AWS CCP", merged.getCertifications().get(0).getName());
    }

    @Test
    void replaceClearsCollectionsFirst() {
        Basics existingBasics = new Basics();
        existingBasics.setName("Old");
        ProfileData existing = ProfileData.builder()
                .basics(existingBasics)
                .experience(List.of(ProfileData.ExperienceItem.builder()
                        .id("1").role("Old role").company("X").volunteering(false).bullets("").build()))
                .build();

        Basics importedBasics = new Basics();
        importedBasics.setName("New");
        ImportedProfile imported = new ImportedProfile(
                importedBasics,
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

        ProfileData replaced = apply.apply(existing, imported, "replace");
        assertEquals("New", replaced.getBasics().getName());
        assertTrue(replaced.getExperience().isEmpty());
    }

    @Test
    void mergeOverwritesPlaceholderEmail() {
        Basics existingBasics = new Basics();
        existingBasics.setEmail("dev@careerops.ie");
        ProfileData existing = ProfileData.builder().basics(existingBasics).build();

        Basics importedBasics = new Basics();
        importedBasics.setEmail("banayugandhar89@outlook.com");
        ImportedProfile imported = new ImportedProfile(
                importedBasics, List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), null);

        ProfileData merged = apply.apply(existing, imported, "merge");
        assertEquals("banayugandhar89@outlook.com", merged.getBasics().getEmail());
    }
}
