package com.homeserve.catalog.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank(message = "Category name is required")
        @Size(min = 2, max = 100, message = "Category name must be between 2 and 100 characters")
        String name,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        @Size(max = 500, message = "Icon URL must be at most 500 characters")
        String iconUrl,

        Boolean active
) {
    public CategoryRequest {
        name = name == null ? null : name.trim();
        description = description == null || description.isBlank() ? null : description.trim();
        iconUrl = iconUrl == null || iconUrl.isBlank() ? null : iconUrl.trim();
    }
}
