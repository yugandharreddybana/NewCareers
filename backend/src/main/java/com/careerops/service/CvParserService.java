package com.careerops.service;

import org.apache.pdfbox.Loader;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Service;

@Service
public class CvParserService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(CvParserService.class);

    public String extract(java.io.InputStream is, String contentType, String fileName) {
        try {
            String lc = (fileName == null ? "" : fileName.toLowerCase());
            String raw;
            if ((contentType != null && contentType.contains("pdf")) || lc.endsWith(".pdf")) {
                try (var doc = Loader.loadPDF(new org.apache.pdfbox.io.RandomAccessReadBuffer(is))) {
                    raw = new LayoutAwarePdfTextStripper().extract(doc);
                    if (raw == null || raw.isBlank()) {
                        // ponytail: fall back to default stripper if layout rebuild yields nothing
                        org.apache.pdfbox.text.PDFTextStripper plain = new org.apache.pdfbox.text.PDFTextStripper();
                        plain.setSortByPosition(true);
                        raw = plain.getText(doc);
                    }
                }
            } else if (lc.endsWith(".docx") || (contentType != null && contentType.contains("officedocument"))) {
                try (XWPFDocument doc = new XWPFDocument(is);
                     XWPFWordExtractor ex = new XWPFWordExtractor(doc)) {
                    raw = ex.getText();
                }
            } else if (lc.endsWith(".md") || lc.endsWith(".txt")
                    || (contentType != null && (contentType.contains("text") || contentType.contains("markdown")))) {
                raw = new String(is.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
            } else {
                throw new com.careerops.exception.ApiException(
                        org.springframework.http.HttpStatus.BAD_REQUEST,
                        "Unsupported file type. Only PDF, DOCX, and Markdown (.md) are supported.");
            }
            return CvResumeTextNormalizer.normalize(raw);
        } catch (com.careerops.exception.ApiException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to extract text from file '{}' (type={}): {}", fileName, contentType, e.getMessage());
            throw new com.careerops.exception.ApiException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "Could not parse the document. Please ensure it is not password protected and is a valid PDF/DOCX file.");
        }
    }
}
