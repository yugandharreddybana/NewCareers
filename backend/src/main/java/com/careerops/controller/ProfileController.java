package com.careerops.controller;

import com.careerops.dto.ProfileEditorDtos.*;
import com.careerops.dto.ProfileDtos.*;
import com.careerops.exception.ApiException;
import com.careerops.model.UserProfile;
import com.careerops.service.CvService;
import com.careerops.service.LinkedInImportService;
import com.careerops.service.PdfExportService;
import com.careerops.service.ProfileCvImportService;
import com.careerops.ratelimit.RateLimited;
import com.careerops.service.ProfileEditorService;
import com.careerops.service.ProfileService;
import com.careerops.util.AuthUtil;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/profile")
@io.micrometer.core.annotation.Timed
public class ProfileController {

    private final ProfileService profile;
    private final CvService cv;
    private final LinkedInImportService linkedIn;
    private final ProfileCvImportService cvImport;
    private final ProfileEditorService profileEditor;
    private final PdfExportService pdfExport;
    private final com.careerops.service.VirusScannerService scanner;

    public ProfileController(ProfileService p, CvService c, LinkedInImportService li,
                             ProfileCvImportService cvImport,
                             ProfileEditorService profileEditor,
                             PdfExportService pdfExport,
                             com.careerops.service.VirusScannerService s) {
        this.profile = p;
        this.cv = c;
        this.linkedIn = li;
        this.cvImport = cvImport;
        this.profileEditor = profileEditor;
        this.pdfExport = pdfExport;
        this.scanner = s;
    }

    @GetMapping
    @RateLimited(capacity = 300, requestsPerMinute = 300)
    public ProfileResponse get() {
        return profile.get(AuthUtil.currentUserId());
    }

    @PutMapping
    @RateLimited(capacity = 30, requestsPerMinute = 30)
    public ProfileResponse upsert(
            @RequestHeader(value = "If-Match", required = false) Long ifMatch,
            @jakarta.validation.Valid @RequestBody ProfileRequest req) {
        return profile.upsert(AuthUtil.currentUserId(), req, ifMatch);
    }

    @PostMapping(value = "/cv", consumes = "multipart/form-data")
    @RateLimited(capacity = 30, requestsPerMinute = 30)
    public CvImportResponse uploadCv(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "applyProfile", defaultValue = "false") boolean applyProfile) {
        scanner.scan(file);
        try {
            return cvImport.importAndParse(AuthUtil.currentUserId(), file, applyProfile);
        } catch (IOException e) {
            throw ApiException.badRequest("Could not read uploaded file: " + e.getMessage());
        } catch (org.springframework.web.reactive.function.client.WebClientResponseException e) {
            throw ApiException.internalError("Storage service failure: " + e.getStatusText());
        }
    }

    @GetMapping("/cv/download")
    public Map<String, String> downloadUrl() {
        String url = cv.activeCvDownloadUrl(AuthUtil.currentUserId());
        if (url == null || url.isBlank()) {
            throw ApiException.notFound("No active CV");
        }
        return Map.of("url", url);
    }

    @GetMapping(value = "/cv/download/{cvId}/content", produces = org.springframework.http.MediaType.APPLICATION_OCTET_STREAM_VALUE)
    public org.springframework.http.ResponseEntity<byte[]> downloadLocalContent(@PathVariable UUID cvId) {
        UUID userId = AuthUtil.currentUserId();
        var cvDoc = cv.requireCv(userId, cvId);
        byte[] data = cv.downloadContent(userId, cvId);
        String fileName = cvDoc.getFileName() != null ? cvDoc.getFileName() : "cv.pdf";
        String contentType = cvDoc.getFileType() != null && !cvDoc.getFileType().isBlank()
                ? cvDoc.getFileType()
                : "application/octet-stream";
        return org.springframework.http.ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_TYPE, contentType)
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"" + fileName.replace("\"", "") + "\"")
                .body(data);
    }

    @GetMapping("/stats")
    public StatsResponse stats() {
        return profile.stats(AuthUtil.currentUserId());
    }

    @PostMapping("/portfolio")
    @RateLimited(capacity = 30, requestsPerMinute = 30)
    public ProfileResponse addPortfolioItem(
            @RequestHeader(value = "If-Match", required = false) Long ifMatch,
            @jakarta.validation.Valid @RequestBody PortfolioItemRequest req) {
        return profile.addPortfolioItem(AuthUtil.currentUserId(), req, ifMatch);
    }

    @PutMapping("/portfolio/{itemId}")
    @RateLimited(capacity = 30, requestsPerMinute = 30)
    public ProfileResponse updatePortfolioItem(
            @RequestHeader(value = "If-Match", required = false) Long ifMatch,
            @PathVariable String itemId,
            @jakarta.validation.Valid @RequestBody PortfolioItemRequest req) {
        return profile.updatePortfolioItem(AuthUtil.currentUserId(), itemId, req, ifMatch);
    }

    @DeleteMapping("/portfolio/{itemId}")
    @RateLimited(capacity = 10, requestsPerMinute = 10)
    public ProfileResponse deletePortfolioItem(
            @RequestHeader(value = "If-Match", required = false) Long ifMatch,
            @PathVariable String itemId) {
        return profile.deletePortfolioItem(AuthUtil.currentUserId(), itemId, ifMatch);
    }

    @GetMapping(value = "/resume/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @RateLimited(capacity = 20, requestsPerMinute = 20)
    public ResponseEntity<byte[]> downloadBaseResumePdf() {
        UUID userId = AuthUtil.currentUserId();
        byte[] pdf = pdfExport.generateBaseResumePdf(userId);
        String filename = pdfExport.resumeAttachmentName(userId, "pdf");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    @GetMapping("/editor")
    @RateLimited(capacity = 300, requestsPerMinute = 300)
    public ProfileEditorResponse getProfileEditor() {
        return profileEditor.get(AuthUtil.currentUserId());
    }

    @PutMapping("/editor")
    @RateLimited(capacity = 60, requestsPerMinute = 60)
    public ProfileEditorResponse saveProfileEditor(
            @RequestHeader(value = "If-Match", required = false) Long ifMatch,
            @jakarta.validation.Valid @RequestBody ProfileEditorRequest req) {
        return profileEditor.save(AuthUtil.currentUserId(), req, ifMatch);
    }

    @PostMapping(value = "/editor/import", consumes = "multipart/form-data")
    @RateLimited(capacity = 10, requestsPerMinute = 10)
    public ImportStartResponse importResume(@RequestParam("file") MultipartFile file) {
        scanner.scan(file);
        try {
            return profileEditor.startImport(AuthUtil.currentUserId(), file);
        } catch (IOException e) {
            throw ApiException.badRequest("Could not read uploaded file: " + e.getMessage());
        }
    }

    @PostMapping("/editor/import/{jobId}/apply")
    @RateLimited(capacity = 20, requestsPerMinute = 20)
    public ProfileEditorResponse applyImport(
            @PathVariable String jobId,
            @RequestBody(required = false) ImportApplyRequest req) {
        return profileEditor.applyImport(
                AuthUtil.currentUserId(),
                jobId,
                req != null ? req : new ImportApplyRequest("merge", null, null));
    }

    @DeleteMapping("/editor/import/{jobId}")
    @RateLimited(capacity = 20, requestsPerMinute = 20)
    public Map<String, String> discardImport(@PathVariable String jobId) {
        profileEditor.discardImport(AuthUtil.currentUserId(), jobId);
        return Map.of("status", "discarded");
    }

    @PostMapping(value = "/import/linkedin", consumes = "multipart/form-data")
    @RateLimited(capacity = 5, requestsPerMinute = 5)
    public ImportSummary importLinkedIn(
            @RequestPart("file") MultipartFile file) {
        scanner.scan(file);
        try {
            return linkedIn.importZip(AuthUtil.currentUserId(), file);
        } catch (IOException e) {
            throw ApiException.badRequest("Could not read uploaded ZIP: " + e.getMessage());
        } catch (org.springframework.web.reactive.function.client.WebClientResponseException e) {
            throw ApiException.internalError("LinkedIn import failed (storage issue): " + e.getStatusText());
        }
    }
}
