package com.careerops.service;

import com.careerops.dto.ProfileDtos.CvImportResponse;
import com.careerops.dto.ProfileDtos.ProfileResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProfileCvImportServiceTest {

    @Mock
    private CvService cv;
    @Mock
    private OnboardingCvParseService parser;
    @Mock
    private ProfileService profiles;

    @InjectMocks
    private ProfileCvImportService service;

    @Test
    void applyProfileFalseUploadsWithoutMutatingFields() throws Exception {
        UUID userId = UUID.randomUUID();
        ProfileResponse existing = org.mockito.Mockito.mock(ProfileResponse.class);
        when(profiles.get(userId)).thenReturn(existing);
        MockMultipartFile file = new MockMultipartFile("file", "cv.pdf", "application/pdf", new byte[]{1, 2, 3});

        CvImportResponse result = service.importAndParse(userId, file, false);

        verify(cv).upload(userId, file);
        verify(parser, never()).parse(any(), any());
        verify(profiles, never()).applyCvParse(any(), any());
        assertThat(result.profile()).isSameAs(existing);
        assertThat(result.parseSource()).isEqualTo("upload_only");
        assertThat(result.rolesFound()).isZero();
    }
}
