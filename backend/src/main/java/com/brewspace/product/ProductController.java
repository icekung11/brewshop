package com.brewspace.product;

import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/products")
class ProductController {
    private final CatalogService catalog;

    ProductController(CatalogService catalog) {
        this.catalog = catalog;
    }

    @GetMapping
    CatalogService.Menu menu(@RequestParam(defaultValue = "0") int page,
                             @RequestParam(defaultValue = "20") int size) {
        if (size < 1 || size > 100) throw new InvalidField("size");
        if (page < 0 || (long) page * size > Integer.MAX_VALUE) throw new InvalidField("page");
        return catalog.menu(page, size);
    }

    @GetMapping("/{id}")
    ProductView detail(@PathVariable String id) {
        UUID key;
        try {
            key = UUID.fromString(id);
        } catch (IllegalArgumentException ex) {
            throw new InvalidField("id");
        }
        if (!key.toString().equalsIgnoreCase(id)) throw new InvalidField("id");
        return catalog.detail(key);
    }

    static class InvalidField extends RuntimeException {
        final String field;

        InvalidField(String field) {
            this.field = field;
        }
    }
}
