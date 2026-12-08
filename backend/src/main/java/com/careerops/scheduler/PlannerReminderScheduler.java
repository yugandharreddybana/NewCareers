package com.careerops.scheduler;

import com.careerops.model.DeadlineEvent;
import com.careerops.repository.DeadlineEventRepository;
import com.careerops.service.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;

/**
 * Deadline email reminders (Tasks 28, 29).
 * Runs daily at 08:00 Europe/Dublin.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class PlannerReminderScheduler {

    private final DeadlineEventRepository deadlineRepo;
    private final EmailService emailService;

    /**
     * Tasks 28, 29 - Email reminders for deadlines within 24 hours.
     * This is the CANONICAL and sole source-of-truth scheduler for DeadlineEvent reminders (08:00 Europe/Dublin).
     */
    @Scheduled(cron = "0 0 8 * * *", zone = "Europe/Dublin") // Every day at 08:00
    @org.springframework.transaction.annotation.Transactional
    public void sendDeadlineEmailReminders() {
        // 3.090 - Add jitter
        try { Thread.sleep(new java.util.Random().nextInt(30000)); }
        catch (InterruptedException e) { Thread.currentThread().interrupt(); }

        Instant now = Instant.now();
        Instant in24 = now.plus(java.time.Duration.ofHours(24));

        List<DeadlineEvent> upcoming = deadlineRepo
                .findByEventDateBetweenAndReminderSentFalse(now, in24);

        for (DeadlineEvent event : upcoming) {
            emailService.sendDeadlineReminder(
                    event.getUserId(),
                    event.getTitle(),
                    event.getEventType(),
                    event.getEventDate()
            );

            event.setReminderSent(true);
            deadlineRepo.save(event);
            log.info("Deadline reminder email sent for eventId={}", event.getId());
        }
    }
}
