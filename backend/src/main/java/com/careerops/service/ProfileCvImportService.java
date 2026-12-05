package com.careerops.service;

import com.careerops.dto.ProfileDtos.CvImportResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProfileCvImportService {

    private final CvService cv;
    private final OnboardingCvParseService parser;
    private final ProfileService profiles;

    public CvImportResponse importAndParse(UUID userId, MultipartFile file, boolean applyProfile) throws IOException {
        // ponytail: upload first so a parse failure still leaves the CV on file; upgrade = transactional outbox
        cv.upload(userId, file);
        if (!applyProfile) {
            return new CvImportResponse(
                    profiles.get(userId),
                    0,
                    0,
                    0,
                    "upload_only",
                    java.util.List.of());
        }
        try {
            var parsed = parser.parse(file, OnboardingCvParseService.ParseOptions.withAi());
            var profile = profiles.applyCvParse(userId, parsed);
            return new CvImportResponse(
                    profile,
                    parsed.rolesFound(),
                    parsed.educationFound(),
                    parsed.projectsFound(),
                    parsed.parseSource(),
                    parsed.parseWarnings() == null ? java.util.List.of() : parsed.parseWarnings());
        } catch (Exception e) {
            var profile = profiles.get(userId);
            return new CvImportResponse(
                    profile,
                    0,
                    0,
                    0,
                    "upload_only",
                    java.util.List.of("CV saved, but automatic profile fill failed. You can edit fields manually."));
        }
    }
}
