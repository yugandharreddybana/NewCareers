package com.careerops.service;

import com.careerops.dto.ProfileEditorDtos.*;
import com.careerops.exception.ApiException;
import com.careerops.model.ProfileData;
import com.careerops.model.User;
import com.careerops.model.UserCv;
import com.careerops.model.UserProfile;
import com.careerops.repository.UserCvRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class ProfileEditorService {

    private static final List<String> DEFAULT_ORDER = List.of(
            "basics", "summary", "skills", "experience", "volunteering", "projects", "education",
            "certifications", "publications", "references", "languages"
    );

    private final UserProfileRepository profiles;
    private final UserRepository users;
    private final UserCvRepository cvs;
    private final ProfileHydrator hydrator;
    private final ExtractProfileService extractProfile;
    private final ProfileImportApplyService importApply;
    private final CvParserService cvParser;
    private final CvService cvService;
    private final ProfileStrengthService strength;
    private final OnboardingCvParseService onboardingParse;
    private final ImportedProfileAdapter importedAdapter;
    private final ImportProfileEnricher importEnricher;

    private final ConcurrentHashMap<String, CachedImport> imports = new ConcurrentHashMap<>();

    @Transactional
    public ProfileEditorResponse get(UUID userId) {
        UserProfile profile = profiles.findByUserId(userId).orElseGet(() -> {
            if (!users.existsById(userId)) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Profile not found");
            }
            UserProfile created = UserProfile.builder()
                    .userId(userId)
                    .version(0L)
                    .build();
            return profiles.saveAndFlush(created);
        });
        User user = users.findById(userId).orElse(null);
        ProfileData data = hydrator.ensure(profile, user);
        UserCv active = activeCv(userId);
        return toEditor(profile, data, active);
    }

    @Transactional
    public ProfileEditorResponse save(UUID userId, ProfileEditorRequest req, Long ifMatch) {
        Long currentVersion = profiles.findVersionByUserId(userId);
        UserProfile profile = require(userId);
        if (ifMatch != null && currentVersion != null && !currentVersion.equals(ifMatch)) {
            throw new ApiException(HttpStatus.CONFLICT, "Profile was updated elsewhere. Reload and try again.");
        }
        User user = users.findById(userId).orElseThrow();
        ProfileData data = req.data() != null ? req.data() : hydrator.ensure(profile, user);
        hydrator.syncLegacy(profile, data, user);
        if (req.sectionOrder() != null) profile.setSectionOrder(req.sectionOrder());
        if (req.levelsFrom() != null) profile.setLevelsFrom(blankToNull(req.levelsFrom()));
        if (req.levelsTo() != null) profile.setLevelsTo(blankToNull(req.levelsTo()));
        if (req.workplace() != null) profile.setWorkplace(req.workplace());
        applyPrefs(profile, req);
        users.save(user);
        profile = profiles.saveAndFlush(profile);
        return toEditor(profile, data, activeCv(userId));
    }

    public ImportStartResponse startImport(UUID userId, MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        if (bytes.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Empty file");
        }
        String contentType = file.getContentType();
        String fileName = file.getOriginalFilename();
        String text = cvParser.extract(new java.io.ByteArrayInputStream(bytes), contentType, fileName);
        if (text == null || text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Could not extract text from this resume. Try a text-based PDF or DOCX.");
        }
        cvService.upload(userId, new ByteArrayMultipartFile(fileName, contentType, bytes));

        var parsed = onboardingParse.parse(
                new ByteArrayMultipartFile(fileName, contentType, bytes),
                OnboardingCvParseService.ParseOptions.withAi());
        ImportedProfile profile = importedAdapter.fromOnboarding(parsed, text);
        ImportedProfile enriched = importEnricher.enrich(profile, text);
        String jobId = UUID.randomUUID().toString();
        String readWith = parsed.parseSource() != null ? parsed.parseSource() : "onboarding";
        ImportStartResponse extracted = new ImportStartResponse(jobId, enriched, readWith);
        imports.put(jobId, new CachedImport(userId, enriched, text));
        return extracted;
    }

    @Transactional
    public ProfileEditorResponse applyImport(UUID userId, String jobId, ImportApplyRequest req) {
        CachedImport cached = imports.get(jobId);
        if (cached == null || !cached.userId().equals(userId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Import reading not found. Upload the resume again.");
        }
        UserProfile profile = require(userId);
        User user = users.findById(userId).orElseThrow();
        ProfileData existing = hydrator.ensure(profile, user);
        String mode = req != null && req.mode() != null ? req.mode() : "merge";
        ProfileData applied = importApply.apply(existing, cached.profile(), mode);
        hydrator.syncLegacy(profile, applied, user);
        if (req != null) {
            if (req.levelsFrom() != null) profile.setLevelsFrom(blankToNull(req.levelsFrom()));
            if (req.levelsTo() != null) profile.setLevelsTo(blankToNull(req.levelsTo()));
        } else if (cached.profile().levels() != null) {
            profile.setLevelsFrom(cached.profile().levels().getFrom());
            profile.setLevelsTo(cached.profile().levels().getTo());
        }
        users.save(user);
        profile = profiles.saveAndFlush(profile);
        imports.remove(jobId);
        return toEditor(profile, applied, activeCv(userId));
    }

    private UserCv activeCv(UUID userId) {
        return cvs.findFirstByUserIdAndIsActiveTrueOrderByUploadedAtDesc(userId).orElse(null);
    }

    public void discardImport(UUID userId, String jobId) {
        CachedImport cached = imports.get(jobId);
        if (cached != null && cached.userId().equals(userId)) {
            imports.remove(jobId);
        }
    }

    private void applyPrefs(UserProfile profile, ProfileEditorRequest req) {
        if (req.targetRoles() != null) profile.setTargetRoles(req.targetRoles());
        if (req.techStack() != null) profile.setTechStack(req.techStack());
        if (req.workTypes() != null) profile.setWorkTypes(req.workTypes());
        if (req.salaryMin() != null) profile.setSalaryMin(req.salaryMin());
        if (req.salaryMax() != null) profile.setSalaryMax(req.salaryMax());
        if (req.salaryCurrency() != null) profile.setSalaryCurrency(req.salaryCurrency());
        if (req.remotePolicy() != null) profile.setRemotePolicy(req.remotePolicy());
        if (req.hybridOnsiteDays() != null) profile.setHybridOnsiteDays(req.hybridOnsiteDays());
        if (req.availability() != null) profile.setAvailability(req.availability());
        if (req.sponsorshipRequired() != null) profile.setSponsorshipRequired(req.sponsorshipRequired());
        if (req.openToRemote() != null) profile.setOpenToRemote(req.openToRemote());
        if (req.experienceLevel() != null) profile.setExperienceLevel(req.experienceLevel());
        if (req.jobDomain() != null) profile.setJobDomain(req.jobDomain());
        if (req.goalLocation() != null) profile.setGoalLocation(req.goalLocation());
    }

    private ProfileEditorResponse toEditor(UserProfile p, ProfileData data, UserCv active) {
        List<String> order = p.getSectionOrder() != null && !p.getSectionOrder().isEmpty()
                ? p.getSectionOrder() : DEFAULT_ORDER;
        return new ProfileEditorResponse(
                data,
                order,
                p.getLevelsFrom(),
                p.getLevelsTo(),
                p.getWorkplace(),
                active != null ? active.getFileName() : null,
                active != null && active.getId() != null ? active.getId().toString() : null,
                p.getVersion() != null ? p.getVersion() : 0L,
                p.getTargetRoles() != null ? p.getTargetRoles() : new String[0],
                p.getTechStack() != null ? p.getTechStack() : new String[0],
                p.getWorkTypes() != null ? p.getWorkTypes() : new String[0],
                p.getSalaryMin(),
                p.getSalaryMax(),
                p.getSalaryCurrency(),
                p.getRemotePolicy(),
                p.getHybridOnsiteDays(),
                p.getAvailability(),
                p.getSponsorshipRequired(),
                p.getOpenToRemote(),
                p.getExperienceLevel(),
                p.getJobDomain(),
                p.getGoalLocation(),
                strength.score(data)
        );
    }

    private UserProfile require(UUID userId) {
        return profiles.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profile not found"));
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    private record CachedImport(UUID userId, ImportedProfile profile, String resumeText) {}
}
