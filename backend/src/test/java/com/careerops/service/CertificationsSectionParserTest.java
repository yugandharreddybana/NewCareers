package com.careerops.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CertificationsSectionParserTest {

    @Test
    void parseEntries_extractsUniqueCertificationNames() {
        var entries = CertificationsSectionParser.parseEntries("""
            • AWS Certified Cloud Practitioner
            • Meta Front-End Developer
            • IBM Java Developer Professional Certificate
            • Google Prompting Essentials Specialisation
            • AWS Certified Cloud Practitioner
            """);
        assertThat(entries).containsExactly(
            "AWS Certified Cloud Practitioner",
            "Meta Front-End Developer",
            "IBM Java Developer Professional Certificate",
            "Google Prompting Essentials Specialisation"
        );
    }
}
