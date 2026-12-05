package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.User;
import com.careerops.model.UserProfile;
import com.fasterxml.jackson.databind.JsonNode;
import org.apache.poi.xwpf.usermodel.ParagraphAlignment;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTBorder;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTInd;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPageMar;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPageSz;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPBdr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPPr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTSectPr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTTabStop;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.STBorder;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.STJc;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.STTabJc;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * DOCX export of a tailored CV using the same letter layout as the PDF.
 */
@Component
public class TailorResumeDocxExporter {

    private static final String FONT = "Times New Roman";
    private static final String BLUE = "0066CC";
    /** Content width on letter paper with 0.53in side margins, in twips. */
    private static final int RIGHT_TAB = 10714;

    public byte[] export(UserProfile profile, String summary, JsonNode sections) throws IOException {
        return export(null, profile, null, null, summary, sections);
    }

    public byte[] export(
            User user,
            UserProfile profile,
            Job job,
            String persistedJobTitle,
            String summary,
            JsonNode sections) throws IOException {
        try (XWPFDocument doc = new XWPFDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            applyPageSetup(doc);

            String headerText = extractHeaderSectionText(sections);
            CvHeaderParser.HeaderData headerData = CvHeaderParser.parse(headerText, user, profile);
            String name = CvHeaderParser.resolveName(user, headerData);

            addName(doc, name);
            addContactRows(doc, headerData);

            if (summary != null && !summary.isBlank()) {
                addSectionHeading(doc, "Professional Summary");
                addJustifiedBody(doc, summary);
            }

            if (sections != null && sections.isArray()) {
                for (JsonNode row : sections) {
                    String sectionName = row.path("name").asText("");
                    String lower = sectionName.toLowerCase(Locale.ROOT);
                    if (lower.equals("header") || lower.equals("contact")
                        || lower.equals("cv") || lower.equals("resume")) {
                        continue;
                    }
                    String rewritten = row.path("rewritten").asText("");
                    if (rewritten.isBlank()) continue;
                    if (lower.contains("summary") && summary != null && !summary.isBlank()) {
                        continue;
                    }
                    addSectionHeading(doc, sectionName);
                    if (lower.contains("experience") || lower.contains("employment")
                        || lower.contains("leadership") || lower.contains("activit")
                        || (lower.contains("education") && ExperienceSectionParser.hasRoleStructure(rewritten))) {
                        addExperienceBody(doc, rewritten);
                    } else if (lower.contains("skill")) {
                        addSkillsBody(doc, rewritten);
                    } else {
                        addJustifiedBody(doc, rewritten);
                    }
                }
            }

            doc.write(out);
            return out.toByteArray();
        }
    }

    private static void applyPageSetup(XWPFDocument doc) {
        CTSectPr sectPr = doc.getDocument().getBody().isSetSectPr()
            ? doc.getDocument().getBody().getSectPr()
            : doc.getDocument().getBody().addNewSectPr();
        CTPageSz sz = sectPr.isSetPgSz() ? sectPr.getPgSz() : sectPr.addNewPgSz();
        sz.setW(BigInteger.valueOf(12240));
        sz.setH(BigInteger.valueOf(15840));
        CTPageMar mar = sectPr.isSetPgMar() ? sectPr.getPgMar() : sectPr.addNewPgMar();
        mar.setTop(BigInteger.valueOf(475));
        mar.setBottom(BigInteger.valueOf(662));
        mar.setLeft(BigInteger.valueOf(763));
        mar.setRight(BigInteger.valueOf(763));
    }

    private static String extractHeaderSectionText(JsonNode sections) {
        if (sections == null || !sections.isArray()) {
            return "";
        }
        for (JsonNode row : sections) {
            String name = row.path("name").asText("").trim().toLowerCase(Locale.ROOT);
            if (name.equals("header") || name.equals("contact")) {
                String original = row.path("original").asText("").trim();
                return !original.isBlank() ? original : row.path("rewritten").asText("").trim();
            }
        }
        return "";
    }

    private static void addContactRows(XWPFDocument doc, CvHeaderParser.HeaderData data) {
        if (data == null) return;
        List<String> contact = new ArrayList<>();
        if (data.location() != null && !data.location().isBlank()) contact.add(data.location().trim());
        if (data.phone() != null && !data.phone().isBlank()) contact.add(data.phone().trim());
        if (data.email() != null && !data.email().isBlank()) contact.add(data.email().trim());
        if (!contact.isEmpty()) {
            addCenteredText(doc, String.join("   ", contact), 9, false, "111111");
        }
        List<String> links = new ArrayList<>();
        addDisplayUrl(links, data.linkedInUrl());
        addDisplayUrl(links, data.githubUrl());
        addDisplayUrl(links, data.portfolioUrl());
        if (!links.isEmpty()) {
            addCenteredText(doc, String.join("   ", links), 9, false, "111111");
        }
    }

    private static void addDisplayUrl(List<String> links, String url) {
        String shown = CvHeaderParser.displayUrl(url);
        if (!shown.isBlank()) {
            links.add(shown);
        }
    }

    private static void addExperienceBody(XWPFDocument doc, String body) {
        List<String> blocks = ExperienceSectionParser.splitIntoRoleBlocks(body);
        if (blocks.isEmpty()) {
            addJustifiedBody(doc, body);
            return;
        }
        for (String block : blocks) {
            if (block.isBlank()) continue;
            ExperienceSectionParser.ParsedRole role = ExperienceSectionParser.parseRoleBlock(block);
            XWPFParagraph header = doc.createParagraph();
            header.setSpacingAfter(0);
            setRightTab(header);
            XWPFRun titleRun = header.createRun();
            titleRun.setBold(true);
            titleRun.setFontSize(10);
            titleRun.setFontFamily(FONT);
            titleRun.setText(role.title());
            if (!role.dates().isBlank()) {
                titleRun.addTab();
                XWPFRun datesRun = header.createRun();
                datesRun.setBold(true);
                datesRun.setFontSize(10);
                datesRun.setFontFamily(FONT);
                datesRun.setText(role.dates());
            }
            if (!role.company().isBlank() || !role.location().isBlank()) {
                XWPFParagraph sub = doc.createParagraph();
                sub.setSpacingAfter(40);
                setRightTab(sub);
                XWPFRun companyRun = sub.createRun();
                companyRun.setItalic(true);
                companyRun.setFontSize(10);
                companyRun.setFontFamily(FONT);
                companyRun.setText(role.company());
                if (!role.location().isBlank()) {
                    companyRun.addTab();
                    XWPFRun locRun = sub.createRun();
                    locRun.setItalic(true);
                    locRun.setFontSize(10);
                    locRun.setFontFamily(FONT);
                    locRun.setText(role.location());
                }
            }
            for (String bullet : role.bullets()) {
                XWPFParagraph p = doc.createParagraph();
                p.setSpacingAfter(20);
                setJustified(p);
                XWPFRun run = p.createRun();
                run.setFontSize(10);
                run.setFontFamily(FONT);
                run.setText("• " + TailorResumeHtmlRenderer.normalizeBulletText(bullet));
            }
        }
    }

    private static void addSkillsBody(XWPFDocument doc, String body) {
        for (String line : body.split("\\r?\\n")) {
            String t = line.trim();
            if (t.isBlank()) continue;
            XWPFParagraph p = doc.createParagraph();
            p.setSpacingAfter(40);
            XWPFRun bullet = p.createRun();
            bullet.setFontSize(10);
            bullet.setFontFamily(FONT);
            bullet.setText("• ");
            int colon = t.indexOf(':');
            if (colon > 0) {
                XWPFRun label = p.createRun();
                label.setBold(true);
                label.setFontSize(10);
                label.setFontFamily(FONT);
                label.setText(t.substring(0, colon + 1));
                XWPFRun value = p.createRun();
                value.setFontSize(10);
                value.setFontFamily(FONT);
                value.setText(" " + t.substring(colon + 1).trim());
            } else {
                XWPFRun run = p.createRun();
                run.setFontSize(10);
                run.setFontFamily(FONT);
                run.setText(t);
            }
        }
    }

    private static void addJustifiedBody(XWPFDocument doc, String text) {
        for (String line : text.split("\\r?\\n")) {
            String t = line.trim();
            if (t.isBlank()) continue;
            XWPFParagraph p = doc.createParagraph();
            p.setSpacingAfter(60);
            setJustified(p);
            XWPFRun run = p.createRun();
            run.setFontSize(10);
            run.setFontFamily(FONT);
            if (t.startsWith("•") || t.startsWith("-") || t.startsWith("▪") || t.startsWith("#")) {
                run.setText("• " + TailorResumeHtmlRenderer.normalizeBulletText(t));
            } else {
                run.setText(t);
            }
        }
    }

    private static void addName(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        p.setAlignment(ParagraphAlignment.CENTER);
        p.setSpacingAfter(40);
        XWPFRun run = p.createRun();
        run.setFontSize(19);
        run.setFontFamily(FONT);
        run.setBold(false);
        run.setColor(BLUE);
        run.setSmallCaps(true);
        run.setText(text);
    }

    private static void addCenteredText(XWPFDocument doc, String text, int size, boolean bold, String color) {
        XWPFParagraph p = doc.createParagraph();
        p.setAlignment(ParagraphAlignment.CENTER);
        p.setSpacingAfter(0);
        XWPFRun run = p.createRun();
        run.setFontSize(size);
        run.setFontFamily(FONT);
        run.setBold(bold);
        run.setColor(color);
        run.setText(text);
    }

    private static void addSectionHeading(XWPFDocument doc, String title) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingBefore(160);
        p.setSpacingAfter(60);
        CTPPr ppr = p.getCTP().isSetPPr() ? p.getCTP().getPPr() : p.getCTP().addNewPPr();
        CTPBdr bdr = ppr.isSetPBdr() ? ppr.getPBdr() : ppr.addNewPBdr();
        CTBorder bottom = bdr.isSetBottom() ? bdr.getBottom() : bdr.addNewBottom();
        bottom.setVal(STBorder.SINGLE);
        bottom.setSz(BigInteger.valueOf(6));
        bottom.setSpace(BigInteger.ONE);
        bottom.setColor(BLUE);
        XWPFRun run = p.createRun();
        run.setBold(true);
        run.setFontSize(11);
        run.setFontFamily(FONT);
        run.setColor(BLUE);
        run.setText(title.toUpperCase(Locale.ROOT));
    }

    private static void setRightTab(XWPFParagraph p) {
        CTPPr ppr = p.getCTP().isSetPPr() ? p.getCTP().getPPr() : p.getCTP().addNewPPr();
        CTTabStop tab = ppr.isSetTabs() ? ppr.getTabs().addNewTab() : ppr.addNewTabs().addNewTab();
        tab.setVal(STTabJc.RIGHT);
        tab.setPos(BigInteger.valueOf(RIGHT_TAB));
    }

    private static void setJustified(XWPFParagraph p) {
        p.setAlignment(ParagraphAlignment.BOTH);
        CTPPr ppr = p.getCTP().isSetPPr() ? p.getCTP().getPPr() : p.getCTP().addNewPPr();
        if (!ppr.isSetJc()) {
            ppr.addNewJc().setVal(STJc.BOTH);
        } else {
            ppr.getJc().setVal(STJc.BOTH);
        }
        if (!ppr.isSetInd()) {
            CTInd ind = ppr.addNewInd();
            ind.setLeft(BigInteger.valueOf(360));
        }
    }
}
