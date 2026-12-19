package com.brewspace.product;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "products")
class Product {
    @Id private UUID id;
    private String name;
    private String description;
    @Column(precision = 10, scale = 2) private BigDecimal price;
    private boolean available;
    private String sku;
    private String ingredients;
    private String allergens;
    private String imageUrl;
    UUID categoryId;

    ProductView view(String categoryName, List<ProductView.Variant> variants, List<ProductView.OptionGroup> groups) {
        return new ProductView(id,name,description,price,available,sku,ingredients,allergens,imageUrl,
            categoryId,categoryName,variants,groups);
    }
}
