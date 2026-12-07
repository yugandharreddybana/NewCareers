package com.careerops.db;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Flyway refuses to migrate when two scripts share a version. Postgres boot
 * (dev/prod) depends on this; the H2 test profile turns Flyway off, so a
 * filename check is what actually guards the clash.
 */
class FlywayMigrationVersionUniquenessTest {

    private static final Pattern VERSIONED = Pattern.compile("^V(\\d+(?:[._]\\d+)*)__.+\\.sql$");

    /** Version already recorded on GitHub main / deployed databases. Do not renumber. */
    private static final String DEPLOYED_V100 = "V100__permit_analytics_full.sql";

    /** The script that collided with the deployed V100. It was never applied there. */
    private static final String RENUMBERED_INDEXES = "V142__additional_performance_indexes.sql";

    @Test
    void versionedMigrationsHaveUniqueVersions() throws IOException {
        Map<String, List<String>> byVersion = versions(migrationDir());
        List<String> duplicates = byVersion.entrySet().stream()
                .filter(e -> e.getValue().size() > 1)
                .map(e -> "V" + e.getKey() + " -> " + e.getValue())
                .toList();
        assertTrue(duplicates.isEmpty(), "Flyway rejects duplicate versions: " + duplicates);
    }

    @Test
    void deployedV100StaysPermitAnalyticsAndIndexesWereRenumbered() throws IOException {
        Path dir = migrationDir();
        assertTrue(Files.isRegularFile(dir.resolve(DEPLOYED_V100)),
                "GitHub main already applied " + DEPLOYED_V100 + "; renaming it would checksum-fail prod");
        try (Stream<Path> files = Files.list(dir)) {
            List<String> v100 = files.map(p -> p.getFileName().toString())
                    .filter(name -> name.startsWith("V100__"))
                    .sorted()
                    .toList();
            assertEquals(List.of(DEPLOYED_V100), v100);
        }
        assertTrue(Files.isRegularFile(dir.resolve(RENUMBERED_INDEXES)),
                "additional performance indexes must be V142, the next free version after V141");
    }

    private static Map<String, List<String>> versions(Path dir) throws IOException {
        Map<String, List<String>> byVersion = new TreeMap<>();
        try (Stream<Path> files = Files.list(dir)) {
            for (Path file : files.toList()) {
                String name = file.getFileName().toString();
                Matcher matcher = VERSIONED.matcher(name);
                if (matcher.matches()) {
                    byVersion.computeIfAbsent(matcher.group(1), key -> new ArrayList<>()).add(name);
                }
            }
        }
        return byVersion;
    }

    private static Path migrationDir() {
        Path direct = Path.of("src/main/resources/db/migration");
        if (Files.isDirectory(direct)) {
            return direct;
        }
        Path nested = Path.of("backend/src/main/resources/db/migration");
        assertTrue(Files.isDirectory(nested),
                "migration directory not found from " + Path.of("").toAbsolutePath());
        return nested;
    }
}
