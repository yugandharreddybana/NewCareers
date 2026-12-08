package com.careerops.service;

import com.careerops.model.JobWatchlist;
import com.careerops.repository.JobWatchlistRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class WatchlistScheduler {

    private static final Logger log = LoggerFactory.getLogger(WatchlistScheduler.class);

    private final JobWatchlistRepository watchlistRepo;
    private final WatchlistService       watchlistService;

    public WatchlistScheduler(JobWatchlistRepository watchlistRepo,
                               WatchlistService watchlistService) {
        this.watchlistRepo    = watchlistRepo;
        this.watchlistService = watchlistService;
    }

    // Run all active watchlists every 6 hours
    public void runActiveWatchlists() {
        // Matching is paused until watchlist filters are backed by real job data.
        // Existing watchlist and run rows are retained for audit/history.
        log.info("Watchlist matching is paused; no alerts generated");
    }
}
