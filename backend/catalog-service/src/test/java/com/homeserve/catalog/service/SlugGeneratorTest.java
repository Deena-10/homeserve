package com.homeserve.catalog.service;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class SlugGeneratorTest {

    @Test
    void convertsNamesToCleanHyphenatedSlugs() {
        assertThat(SlugGenerator.toBaseSlug("AC Repair & Servicing")).isEqualTo("ac-repair-servicing");
        assertThat(SlugGenerator.toBaseSlug("  Pest   Control! ")).isEqualTo("pest-control");
        assertThat(SlugGenerator.toBaseSlug("Café Cleaning")).isEqualTo("cafe-cleaning");
        assertThat(SlugGenerator.toBaseSlug("   ")).isEqualTo("category");
    }

    @Test
    void disambiguatesDuplicateSlugsWithNumericSuffix() {
        Set<String> existing = Set.of("ac-repair", "ac-repair-2");
        String unique = SlugGenerator.generateUniqueSlug("AC Repair", existing::contains);
        assertThat(unique).isEqualTo("ac-repair-3");
    }
}
