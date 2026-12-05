package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.JobListing;
import com.careerops.model.UserProfile;
import com.careerops.repository.JobRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.service.sources.FirecrawlJobSource;
import com.careerops.service.sources.IndeedRssSource;
import com.careerops.service.sources.IrishJobsSource;
import com.careerops.service.sources.JobPostingFingerprint;
import com.careerops.service.sources.JobsIeSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UnifiedJobIngestServiceTest {

    @Mock UserProfileRepository profiles;
    @Mock JobRepository jobs;
    @Mock FirecrawlJobSource firecrawl;
    @Mock IrishJobsSource irishJobs;
    @Mock JobsIeSource jobsIe;
    @Mock IndeedRssSource indeed;

    @Test
    void twoProfilesSharingARoleFetchOnceAndSkipAStoredFingerprint() {
        when(profiles.findAllByOnboardedTrue()).thenReturn(List.of(
                profile("Frontend Developer"),
                profile("Frontend Developer")));

        Map<String, Job> stored = new LinkedHashMap<>();
        when(jobs.findByFingerprint(anyString())).thenAnswer(inv ->
                Optional.ofNullable(stored.get(inv.getArgument(0, String.class))));
        when(jobs.save(any(Job.class))).thenAnswer(inv -> {
            Job job = inv.getArgument(0);
            stored.put(job.getFingerprint(), job);
            return job;
        });

        String url = "https://www.irishjobs.ie/job/1";
        AtomicInteger fetches = new AtomicInteger();
        when(firecrawl.isEnabled()).thenReturn(true);
        when(firecrawl.fetch(anyString(), anyString(), anyInt())).thenAnswer(inv -> {
            fetches.incrementAndGet();
            return List.of(listing("Frontend Developer", "Ryanair", url, "Firecrawl"));
        });

        UnifiedJobIngestService service = newService();
        UnifiedJobIngestService.IngestResult first = service.run();

        assertEquals(1, fetches.get());
        assertEquals(1, first.roles());
        assertEquals(1, first.fetched());
        assertEquals(1, first.inserted());
        verify(firecrawl, times(1)).fetch(
                "Frontend Developer",
                JobFetchSettings.staticDeliveryLocation(),
                JobFetchSettings.staticMaxAgeDays());
        verify(profiles, times(1)).findAllByOnboardedTrue();
        verify(irishJobs, never()).fetch(anyString(), anyString(), anyInt());
        verify(jobsIe, never()).fetch(anyString(), anyString(), anyInt());
        verify(indeed, never()).fetch(anyString(), anyString(), anyInt());

        ArgumentCaptor<Job> saved = ArgumentCaptor.forClass(Job.class);
        verify(jobs, times(1)).save(saved.capture());
        Job row = saved.getValue();
        assertEquals("Firecrawl", row.getSourceName());
        assertNotNull(row.getScrapedAt());
        assertEquals(
                JobPostingFingerprint.fingerprint("Frontend Developer", "Ryanair", url),
                row.getFingerprint());

        UnifiedJobIngestService.IngestResult second = service.run();
        assertEquals(0, second.inserted());
        verify(jobs, times(1)).save(any(Job.class));
        assertEquals(2, fetches.get());
    }

    @Test
    void disabledFirecrawlMergesByCanonicalUrlAndCapsTen() {
        when(profiles.findAllByOnboardedTrue()).thenReturn(List.of(profile("Backend Developer")));
        when(firecrawl.isEnabled()).thenReturn(false);

        when(irishJobs.fetch(anyString(), anyString(), anyInt())).thenReturn(List.of(
                listing("Backend Developer", "AIB", "https://www.irishjobs.ie/job/1?utm=1", "IrishJobs"),
                listing("Backend Developer", "AIB", "https://www.irishjobs.ie/job/2", "IrishJobs")));
        when(jobsIe.fetch(anyString(), anyString(), anyInt())).thenReturn(List.of(
                listing("Backend Developer", "AIB", "https://www.irishjobs.ie/job/1", "Jobs.ie"),
                listing("Backend Developer", "NewCo", "https://www.jobs.ie/job/99", "Jobs.ie")));
        when(indeed.fetch(anyString(), anyString(), anyInt())).thenReturn(List.of(
                listing("Backend Developer", "IndeedCo", "https://ie.indeed.com/rc/clk/id/7", "Indeed")));

        Map<String, Job> stored = new LinkedHashMap<>();
        when(jobs.findByFingerprint(anyString())).thenAnswer(inv ->
                Optional.ofNullable(stored.get(inv.getArgument(0, String.class))));
        when(jobs.save(any(Job.class))).thenAnswer(inv -> {
            Job job = inv.getArgument(0);
            stored.put(job.getFingerprint(), job);
            return job;
        });

        UnifiedJobIngestService.IngestResult result = newService().run();

        assertEquals(1, result.roles());
        assertEquals(4, result.fetched());
        assertEquals(4, result.inserted());
        verify(firecrawl, never()).fetch(anyString(), anyString(), anyInt());
        verify(irishJobs, times(1)).fetch(
                "Backend Developer",
                JobFetchSettings.staticDeliveryLocation(),
                JobFetchSettings.staticMaxAgeDays());
        verify(jobsIe, times(1)).fetch(
                "Backend Developer",
                JobFetchSettings.staticDeliveryLocation(),
                JobFetchSettings.staticMaxAgeDays());
        verify(indeed, times(1)).fetch(
                "Backend Developer",
                JobFetchSettings.staticDeliveryLocation(),
                JobFetchSettings.staticMaxAgeDays());
        assertEquals("IrishJobs", stored.values().iterator().next().getSourceName());

        List<JobListing> many = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            many.add(listing("Backend Developer", "Co " + i, "https://www.irishjobs.ie/job/cap-" + i, "IrishJobs"));
        }
        when(irishJobs.fetch(anyString(), anyString(), anyInt())).thenReturn(many);
        when(jobsIe.fetch(anyString(), anyString(), anyInt())).thenReturn(List.of());
        when(indeed.fetch(anyString(), anyString(), anyInt())).thenReturn(List.of());
        stored.clear();

        UnifiedJobIngestService.IngestResult capped = newService().run();
        assertEquals(10, capped.fetched());
        assertEquals(10, capped.inserted());
    }

    @Test
    void twoIndeedJobKeysInsertTwoJobs() {
        when(profiles.findAllByOnboardedTrue()).thenReturn(List.of(profile("Frontend Developer")));
        when(firecrawl.isEnabled()).thenReturn(true);
        String first = "https://ie.indeed.com/viewjob?jk=abc123";
        String second = "https://ie.indeed.com/viewjob?jk=def456";
        when(firecrawl.fetch(anyString(), anyString(), anyInt())).thenReturn(List.of(
                listing("Frontend Developer", "Ryanair", first, "Firecrawl"),
                listing("Frontend Developer", "Ryanair", second, "Firecrawl")));

        Map<String, Job> stored = new LinkedHashMap<>();
        when(jobs.findByFingerprint(anyString())).thenAnswer(inv ->
                Optional.ofNullable(stored.get(inv.getArgument(0, String.class))));
        when(jobs.save(any(Job.class))).thenAnswer(inv -> {
            Job job = inv.getArgument(0);
            stored.put(job.getFingerprint(), job);
            return job;
        });

        UnifiedJobIngestService.IngestResult result = newService().run();

        assertEquals(2, result.inserted());
        ArgumentCaptor<Job> saved = ArgumentCaptor.forClass(Job.class);
        verify(jobs, times(2)).save(saved.capture());
        assertEquals(first, saved.getAllValues().get(0).getSourceUrl());
        assertEquals(second, saved.getAllValues().get(1).getSourceUrl());
        assertNotEquals(
                saved.getAllValues().get(0).getFingerprint(),
                saved.getAllValues().get(1).getFingerprint());
    }

    private UnifiedJobIngestService newService() {
        return new UnifiedJobIngestService(profiles, jobs, firecrawl, irishJobs, jobsIe, indeed);
    }

    private static UserProfile profile(String role) {
        return UserProfile.builder()
                .userId(UUID.randomUUID())
                .onboarded(true)
                .targetRoles(new String[]{role})
                .build();
    }

    private static JobListing listing(String title, String company, String url, String source) {
        JobListing listing = new JobListing();
        listing.setTitle(title);
        listing.setCompany(company);
        listing.setUrl(url);
        listing.setSource(source);
        listing.setLocation("Dublin");
        return listing;
    }
}
