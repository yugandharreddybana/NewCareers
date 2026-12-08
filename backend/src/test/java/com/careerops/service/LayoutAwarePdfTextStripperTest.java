package com.careerops.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;

import static org.assertj.core.api.Assertions.assertThat;

class LayoutAwarePdfTextStripperTest {

    @Test
    void extract_readsTopOfPage1First_andBottomOfLastPageLast() throws Exception {
        byte[] pdf = buildTwoPageResumePdf();

        String text = new LayoutAwarePdfTextStripper().extract(
                org.apache.pdfbox.Loader.loadPDF(new org.apache.pdfbox.io.RandomAccessReadBuffer(pdf)));

        String[] lines = text.replace("\r\n", "\n").split("\n+");
        assertThat(lines[0]).isEqualTo("Candidate Name");
        assertThat(lines[lines.length - 1]).isEqualTo("Page 2 Footer");
        assertThat(text).doesNotStartWith("Page 1 Footer");
        assertThat(text.indexOf("Candidate Name"))
                .isLessThan(text.indexOf("Professional Summary"));
        assertThat(text.indexOf("Professional Summary"))
                .isLessThan(text.indexOf("Page 1 Footer"));
        assertThat(text.indexOf("Page 1 Footer"))
                .isLessThan(text.indexOf("Page 2 Header"));
    }

    @Test
    void cvParserService_keepsTopToBottomOrder() throws Exception {
        byte[] pdf = buildTwoPageResumePdf();
        String text = new CvParserService().extract(
                new ByteArrayInputStream(pdf),
                "application/pdf",
                "resume.pdf");

        assertThat(text.lines().findFirst()).contains("Candidate Name");
        assertThat(text.trim()).endsWith("Page 2 Footer");
    }

    private static byte[] buildTwoPageResumePdf() throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            PDPage page1 = new PDPage(PDRectangle.LETTER);
            doc.addPage(page1);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page1)) {
                // PDF user space: y=0 at bottom. Top ≈ 750, bottom ≈ 50.
                write(cs, font, 72, 750, "Candidate Name");
                write(cs, font, 72, 720, "Professional Summary");
                write(cs, font, 72, 50, "Page 1 Footer");
            }

            PDPage page2 = new PDPage(PDRectangle.LETTER);
            doc.addPage(page2);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page2)) {
                write(cs, font, 72, 750, "Page 2 Header");
                write(cs, font, 72, 50, "Page 2 Footer");
            }

            doc.save(out);
            return out.toByteArray();
        }
    }

    private static void write(PDPageContentStream cs, PDType1Font font, float x, float y, String text)
            throws Exception {
        cs.beginText();
        cs.setFont(font, 12);
        cs.newLineAtOffset(x, y);
        cs.showText(text);
        cs.endText();
    }
}
