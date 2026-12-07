package com.careerops.service;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JobDeliveryServiceDuplicateDetectTest {

    @Test
    void detectsPostgresUniqueNameAndH2UserJobsMessage() {
        assertTrue(JobDeliveryService.isDuplicateUserJob(
                new RuntimeException("ERROR: duplicate key value violates unique constraint \"user_jobs_user_id_job_id_key\"")));
        assertTrue(JobDeliveryService.isDuplicateUserJob(
                new RuntimeException("Unique index or primary key violation: \"CAREEROPS.CONSTRAINT_INDEX_B ON CAREEROPS.USER_JOBS(USER_ID NULLS FIRST, JOB_ID NULLS FIRST)\"")));
        assertTrue(JobDeliveryService.isDuplicateUserJob(
                new DataIntegrityViolationException("wrapped")));
        assertFalse(JobDeliveryService.isDuplicateUserJob(
                new RuntimeException("connection refused")));
    }
}
