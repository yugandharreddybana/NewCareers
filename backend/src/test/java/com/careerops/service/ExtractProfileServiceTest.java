package com.careerops.service;

import com.careerops.dto.ProfileEditorDtos.ImportedProfile;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ExtractProfileServiceTest {

    private final ExtractProfileService service = new ExtractProfileService(null);

    @Test
    void dropsLiteralBasicsNotInResume() throws Exception {
        String resume = "Yugandhar Reddy Bana\nDublin, Ireland\nFull Stack Engineer summary that create real value for customers and businesses.\n";
        ObjectMapper mapper = new ObjectMapper();
        ObjectNode root = mapper.createObjectNode();
        ObjectNode basics = root.putObject("basics");
        basics.put("name", "Yugandhar Reddy Bana");
        basics.put("city", "Dublin");
        basics.put("country", "Ireland");
        basics.put("email", "not-in-file@example.com");
        basics.put("summary", "Full Stack Engineer summary that create real value for customers and businesses.");
        root.putArray("skills").add("React");
        root.putArray("experience");
        root.putArray("projects");
        root.putArray("education");
        root.putArray("certifications");
        root.putArray("publications");
        root.putArray("references");
        root.putArray("languages");

        ImportedProfile profile = service.checkedProfileForTest(root, resume);

        assertEquals("Yugandhar Reddy Bana", profile.basics().getName());
        assertEquals("Dublin", profile.basics().getCity());
        assertTrue(profile.basics().getEmail() == null || profile.basics().getEmail().isBlank());
        assertTrue(profile.leftOut().stream().anyMatch(s -> s.toLowerCase().contains("email")));
        assertTrue(profile.basics().getSummary().contains("create real value"));
    }

    @Test
    void keepsRoleWhenPresentInFile() throws Exception {
        String resume = "Software Engineer\nIncedo Technologies Solutions Limited\n2022 - Present\nBuilt APIs with Spring Boot\n";
        ObjectMapper mapper = new ObjectMapper();
        ObjectNode root = mapper.createObjectNode();
        root.putObject("basics");
        root.putArray("skills");
        var exp = root.putArray("experience").addObject();
        exp.put("role", "Software Engineer");
        exp.put("company", "Incedo Technologies Solutions Limited");
        exp.put("current", true);
        exp.put("startYear", 2022);
        exp.putArray("bullets").add("Built APIs with Spring Boot");
        exp.putArray("skills");
        root.putArray("projects");
        root.putArray("education");
        root.putArray("certifications");
        root.putArray("publications");
        root.putArray("references");
        root.putArray("languages");

        ImportedProfile profile = service.checkedProfileForTest(root, resume);
        assertEquals(1, profile.experience().size());
        assertEquals("Software Engineer", profile.experience().get(0).role());
        assertTrue(profile.experience().get(0).unverified().isEmpty());
    }

    @Test
    void remapsCityCountryAddressWithoutStreetWarning() throws Exception {
        String resume = """
            Yugandhar Reddy Bana
            Dublin, Ireland
            +353 83 123 4567
            PROFESSIONAL SUMMARY
            Full Stack Software Engineer with hands-on experience building scalable web applications.
            """;
        ObjectMapper mapper = new ObjectMapper();
        ObjectNode root = mapper.createObjectNode();
        ObjectNode basics = root.putObject("basics");
        basics.put("name", "Yugandhar Reddy Bana");
        basics.put("address", "Dublin, Ireland");
        basics.put("summary", "Full Stack Software Engineer with hands-on experience building scalable web applications.");
        root.putArray("skills");
        root.putArray("experience");
        root.putArray("projects");
        root.putArray("education");
        root.putArray("certifications");
        root.putArray("publications");
        root.putArray("references");
        root.putArray("languages");

        ImportedProfile profile = service.checkedProfileForTest(root, resume);

        assertEquals("Dublin", profile.basics().getCity());
        assertEquals("Ireland", profile.basics().getCountry());
        assertTrue(profile.basics().getAddress() == null || profile.basics().getAddress().isBlank());
        assertTrue(profile.leftOut().stream().noneMatch(s -> s.toLowerCase().contains("street address")));
        assertTrue(profile.basics().getSummary().startsWith("Full Stack Software Engineer"));
    }

    @Test
    void doesNotUseSummaryFragmentAsHeadline() throws Exception {
        String resume = """
            Yugandhar Reddy Bana
            PROFESSIONAL SUMMARY
            Full Stack Software Engineer with hands-on experience building scalable web applications
            using React, Node.js, and cloud platforms. Passionate about shipping reliable products
            that create real value for customers and businesses.
            """;
        ObjectMapper mapper = new ObjectMapper();
        ObjectNode root = mapper.createObjectNode();
        ObjectNode basics = root.putObject("basics");
        basics.put("name", "Yugandhar Reddy Bana");
        basics.put("headline", "that create real value for customers and businesses.");
        basics.put("summary", "");
        root.putArray("skills");
        root.putArray("experience");
        root.putArray("projects");
        root.putArray("education");
        root.putArray("certifications");
        root.putArray("publications");
        root.putArray("references");
        root.putArray("languages");

        ImportedProfile profile = service.checkedProfileForTest(root, resume);
        assertFalse(profile.basics().getHeadline().toLowerCase().startsWith("that create"));
    }
}
