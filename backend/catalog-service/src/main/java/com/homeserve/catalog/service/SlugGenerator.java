package com.homeserve.catalog.service;

import java.text.Normalizer;
import java.util.Locale;
import java.util.function.Predicate;

public final class SlugGenerator {

    private SlugGenerator() {
    }

    public static String toBaseSlug(String name) {
        if (name == null || name.isBlank()) {
            return "category";
        }
        String normalized = Normalizer.normalize(name.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (normalized.isEmpty()) {
            return "category";
        }
        return normalized.length() > 100 ? normalized.substring(0, 100).replaceAll("-+$", "") : normalized;
    }

    public static String generateUniqueSlug(String name, Predicate<String> slugExists) {
        String base = toBaseSlug(name);
        if (!slugExists.test(base)) {
            return base;
        }
        int suffix = 2;
        while (true) {
            String suffixPart = "-" + suffix;
            int maxBaseLen = 120 - suffixPart.length();
            String truncatedBase = base.length() > maxBaseLen ? base.substring(0, maxBaseLen) : base;
            String candidate = truncatedBase + suffixPart;
            if (!slugExists.test(candidate)) {
                return candidate;
            }
            suffix++;
        }
    }
}
