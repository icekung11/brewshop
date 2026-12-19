package com.brewspace.product;

import com.brewspace.cache.RedisCacheClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
class CatalogService {
    private final ProductRepository products;
    private final JdbcTemplate db;
    private final RedisCacheClient redis;
    private final ObjectMapper json;

    @Autowired
    CatalogService(ProductRepository products, JdbcTemplate db, RedisCacheClient redis, ObjectMapper json) {
        this.products = products;
        this.db = db;
        this.redis = redis;
        this.json = json;
    }

    CatalogService(ProductRepository products, JdbcTemplate db) {
        this(products, db, null, null);
    }

    record Menu(List<ProductView> content, int page, int size, long totalElements) {}

    Menu menu(int page, int size) {
        String cacheKey = null;
        if (redis != null && json != null) {
            cacheKey = "brewspace:catalog:v" + redis.catalogVersion() + ":menu:" + page + ":" + size;
            String cached = redis.get(cacheKey);
            if (cached != null) {
                try {
                    return json.readValue(cached, Menu.class);
                } catch (Exception ignored) {
                    // fall through to PostgreSQL on deserialization mismatch
                }
            }
        }

        var result = products.findAll(PageRequest.of(page, size, Sort.by("id")));
        var categories = new HashMap<UUID,String>();
        db.query("select id,name from categories", rs -> {
            categories.put(rs.getObject("id",UUID.class),rs.getString("name"));
        });
        Menu fresh = new Menu(result.map(p -> p.view(categories.get(p.categoryId), List.of(), List.of())).getContent(),
            page,size,result.getTotalElements());

        if (cacheKey != null && redis != null && json != null) {
            try {
                redis.setEx(cacheKey, redis.ttlSeconds(), json.writeValueAsString(fresh));
            } catch (Exception ignored) {
                // ignore cache write failure
            }
        }
        return fresh;
    }

    ProductView detail(UUID id) {
        String cacheKey = null;
        if (redis != null && json != null) {
            cacheKey = "brewspace:catalog:v" + redis.catalogVersion() + ":product:" + id;
            String cached = redis.get(cacheKey);
            if (cached != null) {
                try {
                    return json.readValue(cached, ProductView.class);
                } catch (Exception ignored) {
                    // fall through to PostgreSQL
                }
            }
        }
        var p = products.findById(id).orElseThrow(ProductMissing::new);
        String category = p.categoryId == null ? null :
            db.queryForObject("select name from categories where id=?",String.class,p.categoryId);
        var variants = db.query("select id,name,price,available from product_variants where product_id=? order by price,name,id",
            (rs,i) -> new ProductView.Variant(rs.getObject(1,UUID.class),rs.getString(2),rs.getBigDecimal(3),rs.getBoolean(4)),id);
        var groups = new LinkedHashMap<UUID,ProductView.OptionGroup>();
        db.query("""
            select g.id,g.name,g.min_choices,g.max_choices,v.id,v.name,v.extra_price
            from product_option_groups pg join option_groups g on g.id=pg.group_id
            left join option_values v on v.group_id=g.id where pg.product_id=?
            order by g.name,length(v.name),v.name
            """,rs -> {
                UUID key=rs.getObject(1,UUID.class);
                var group=groups.get(key);
                if(group==null) {
                    group=new ProductView.OptionGroup(key,rs.getString(2),rs.getInt(3),rs.getInt(4),new ArrayList<>());
                    groups.put(key,group);
                }
                UUID valueId=rs.getObject(5,UUID.class);
                if(valueId!=null) group.values().add(new ProductView.OptionValue(valueId,rs.getString(6),rs.getBigDecimal(7)));
            },id);
        ProductView fresh = p.view(category,variants,List.copyOf(groups.values()));
        if (cacheKey != null && redis != null && json != null) {
            try {
                redis.setEx(cacheKey, redis.ttlSeconds(), json.writeValueAsString(fresh));
            } catch (Exception ignored) {
                // ignore cache write failure
            }
        }
        return fresh;
    }

    static class ProductMissing extends RuntimeException {}
}
