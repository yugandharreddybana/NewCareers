package com.careerops.service;

import com.careerops.model.ProfileData;
import com.careerops.model.ProfileData.Basics;
import com.careerops.model.ProfileData.ExperienceItem;
import org.springframework.stereotype.Service;

import java.util.List;

/** Profile-style profile strength: basics 40 + paid role 30 + education 15 + skills 15. */
@Service
public class ProfileStrengthService {

    private static final List<String> REQUIRED = List.of("name", "headline", "email", "city", "country", "summary");

    public int score(ProfileData data) {
        if (data == null) return 0;
        Basics b = data.getBasics() != null ? data.getBasics() : new Basics();
        int filled = 0;
        if (nonBlank(b.getName())) filled++;
        if (nonBlank(b.getHeadline())) filled++;
        if (nonBlank(b.getEmail())) filled++;
        if (nonBlank(b.getCity())) filled++;
        if (nonBlank(b.getCountry())) filled++;
        if (nonBlank(b.getSummary())) filled++;
        int paid = 0;
        if (data.getExperience() != null) {
            for (ExperienceItem e : data.getExperience()) {
                if (!e.isVolunteering()) paid++;
            }
        }
        int edu = data.getEducation() != null ? data.getEducation().size() : 0;
        int skills = data.getSkills() != null ? data.getSkills().size() : 0;
        return (int) Math.round(
                (filled / (double) REQUIRED.size()) * 40
                        + (paid > 0 ? 30 : 0)
                        + (edu > 0 ? 15 : 0)
                        + (skills > 0 ? 15 : 0)
        );
    }

    private static boolean nonBlank(String v) {
        return v != null && !v.isBlank();
    }
}
