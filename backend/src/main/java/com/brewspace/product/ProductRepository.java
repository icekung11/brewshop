package com.brewspace.product;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;

interface ProductRepository extends Repository<Product, UUID> {
    Page<Product> findAll(Pageable pageable);
    Optional<Product> findById(UUID id);
}
