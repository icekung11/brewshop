package com.brewspace.product;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record ProductView(UUID id, String name, String description, BigDecimal price, boolean available,
                          String sku, String ingredients, String allergens, String imageUrl, UUID categoryId,
                          String categoryName, List<Variant> variants, List<OptionGroup> optionGroups) {
    record Variant(UUID id, String name, BigDecimal price, boolean available) {}
    record OptionValue(UUID id, String name, BigDecimal extraPrice) {}
    record OptionGroup(UUID id, String name, int minChoices, int maxChoices, List<OptionValue> values) {}
}
