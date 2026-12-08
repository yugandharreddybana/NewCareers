package com.careerops.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;

import java.io.IOException;
import java.io.StringWriter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Reconstructs PDF text by Y-line groups with X-gap separation so right-aligned
 * dates/locations stay on their row instead of bleeding into neighboring fields.
 */
final class LayoutAwarePdfTextStripper extends PDFTextStripper {

    private static final float Y_TOLERANCE = 2.5f;
    private static final float WORD_GAP = 2.0f;
    private static final float COLUMN_GAP = 18.0f;

    private final List<List<TextPosition>> pages = new ArrayList<>();
    private List<TextPosition> currentPage = new ArrayList<>();

    LayoutAwarePdfTextStripper() throws IOException {
        setSortByPosition(true);
    }

    String extract(PDDocument doc) throws IOException {
        pages.clear();
        currentPage = new ArrayList<>();
        setStartPage(1);
        setEndPage(doc.getNumberOfPages());
        writeText(doc, new StringWriter());
        if (!currentPage.isEmpty()) {
            pages.add(currentPage);
            currentPage = new ArrayList<>();
        }
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < pages.size(); i++) {
            if (i > 0) {
                out.append("\n\n");
            }
            out.append(rebuildPage(pages.get(i)));
        }
        return out.toString().trim();
    }

    @Override
    protected void startPage(org.apache.pdfbox.pdmodel.PDPage page) throws IOException {
        if (!currentPage.isEmpty()) {
            pages.add(currentPage);
        }
        currentPage = new ArrayList<>();
        super.startPage(page);
    }

    @Override
    protected void writeString(String text, List<TextPosition> textPositions) {
        if (textPositions != null && !textPositions.isEmpty()) {
            currentPage.addAll(textPositions);
        }
    }

    private static String rebuildPage(List<TextPosition> positions) {
        if (positions == null || positions.isEmpty()) {
            return "";
        }
        // getYDirAdj(): origin at UPPER-LEFT, Y grows downward (AWT-style).
        // Ascending Y = top-of-page → bottom-of-page. Negating Y was flipping pages upside-down.
        List<TextPosition> sorted = new ArrayList<>(positions);
        sorted.sort(Comparator
                .comparing(TextPosition::getYDirAdj)
                .thenComparing(TextPosition::getXDirAdj));

        List<List<TextPosition>> lines = new ArrayList<>();
        List<TextPosition> current = new ArrayList<>();
        float currentY = Float.NaN;
        for (TextPosition tp : sorted) {
            float y = tp.getYDirAdj();
            if (current.isEmpty()) {
                current.add(tp);
                currentY = y;
                continue;
            }
            if (Math.abs(y - currentY) <= Y_TOLERANCE) {
                current.add(tp);
                currentY = (currentY * (current.size() - 1) + y) / current.size();
            } else {
                lines.add(current);
                current = new ArrayList<>();
                current.add(tp);
                currentY = y;
            }
        }
        if (!current.isEmpty()) {
            lines.add(current);
        }

        StringBuilder page = new StringBuilder();
        for (List<TextPosition> line : lines) {
            line.sort(Comparator.comparing(TextPosition::getXDirAdj));
            String rebuilt = rebuildLine(line);
            if (!rebuilt.isBlank()) {
                if (page.length() > 0) {
                    page.append('\n');
                }
                page.append(rebuilt);
            }
        }
        return rejoinWrappedBullets(page.toString());
    }

    /** Merge wrapped continuation lines into the preceding bullet while keeping bullet boundaries. */
    private static String rejoinWrappedBullets(String pageText) {
        if (pageText == null || pageText.isBlank()) {
            return "";
        }
        String[] raw = pageText.split("\n", -1);
        StringBuilder out = new StringBuilder();
        String pending = null;
        for (String line : raw) {
            String t = line.strip();
            if (t.isEmpty()) {
                if (pending != null) {
                    appendLine(out, pending);
                    pending = null;
                }
                if (out.length() > 0) {
                    out.append('\n');
                }
                continue;
            }
            boolean bullet = t.matches("^[•\\-*▪►]\\s+.+");
            if (bullet) {
                if (pending != null) {
                    appendLine(out, pending);
                }
                pending = t;
                continue;
            }
            if (pending != null && looksLikeBulletContinuation(t)) {
                pending = pending + " " + t;
                continue;
            }
            if (pending != null) {
                appendLine(out, pending);
                pending = null;
            }
            appendLine(out, t);
        }
        if (pending != null) {
            appendLine(out, pending);
        }
        return out.toString().trim();
    }

    private static boolean looksLikeBulletContinuation(String line) {
        if (line == null || line.isBlank()) {
            return false;
        }
        // New role/section headers are not wrap continuations.
        if (line.matches("^[A-Z][A-Za-z0-9 &/\\-]{2,60}$")) {
            return false;
        }
        if (line.matches("(?i).*\\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?\\s+\\d{4}\\b.*")) {
            return false;
        }
        return Character.isLowerCase(line.charAt(0))
                || line.matches("(?i)^(and|or|with|to|for|of|in|on|at|from|by|that|which|using)\\b.*");
    }

    private static void appendLine(StringBuilder out, String line) {
        if (out.length() > 0) {
            out.append('\n');
        }
        out.append(line);
    }

    private static String rebuildLine(List<TextPosition> line) {
        StringBuilder sb = new StringBuilder();
        TextPosition prev = null;
        for (TextPosition tp : line) {
            String unicode = tp.getUnicode();
            if (unicode == null || unicode.isEmpty()) {
                continue;
            }
            if (prev != null) {
                float gap = tp.getXDirAdj() - (prev.getXDirAdj() + prev.getWidthDirAdj());
                if (gap > COLUMN_GAP) {
                    sb.append("    ");
                } else if (gap > WORD_GAP) {
                    sb.append(' ');
                } else if (gap > 0.8f && sb.length() > 0 && !Character.isWhitespace(sb.charAt(sb.length() - 1))) {
                    sb.append(' ');
                }
            }
            sb.append(unicode);
            prev = tp;
        }
        return sb.toString().replaceAll("[ \\t]+", " ").trim();
    }
}
