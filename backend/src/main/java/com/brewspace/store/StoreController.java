package com.brewspace.store;

import com.brewspace.cache.RedisCacheClient;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.regex.Pattern;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
class StoreController {
    private static final String REFRESH_COOKIE = "brewspace_refresh";
    private static final long MAX_IMAGE_BYTES = 5L * 1024L * 1024L;
    private static final Pattern SAFE_MEDIA_FILE = Pattern.compile("^[0-9a-fA-F-]{36}\\.(jpg|png|webp|gif)$");
    record Refresh(String refreshToken) {}
    record Profile(String displayName) {}
    record Quantity(Integer quantity) {}
    record Status(String status) {}
    record Ingredient(String name, String unit, BigDecimal unitCost, BigDecimal lowStockThreshold) {}
    record Adjustment(UUID ingredientId, String kind, BigDecimal amount, String reason) {}
    record ProductInput(String name, String description, BigDecimal price, Boolean available,
                        String ingredients, String allergens, String categoryName, String imageUrl) {}

    private final Sessions sessions;
    private final Shop shop;
    private final ObjectMapper json;
    private final RedisCacheClient redis;
    private final Path uploadDir;

    @Autowired
    StoreController(Sessions sessions, Shop shop, ObjectMapper json,
                    @Autowired(required = false) RedisCacheClient redis,
                    @Value("${brewspace.upload.dir:uploads}") String uploadPath) {
        this.sessions=sessions;
        this.shop=shop;
        this.json=json;
        this.redis=redis;
        this.uploadDir=Path.of(uploadPath == null || uploadPath.isBlank() ? "uploads" : uploadPath.strip()).toAbsolutePath().normalize();
    }

    @PostMapping("/auth/register") @ResponseStatus(HttpStatus.CREATED)
    Sessions.Tokens register(@RequestBody Sessions.Credentials input, HttpServletRequest request, HttpServletResponse response) {
        return authenticated(sessions.register(input),request,response);
    }
    @PostMapping("/auth/login")
    Sessions.Tokens login(@RequestBody Sessions.Credentials input, HttpServletRequest request, HttpServletResponse response) {
        return authenticated(sessions.login(input),request,response);
    }
    @GetMapping("/auth/google/config")
    GoogleAuthVerifier.Config googleConfig() {
        return sessions.googleConfig();
    }
    @PostMapping("/auth/google")
    Sessions.Tokens googleLogin(@RequestBody GoogleAuthVerifier.Input input, HttpServletRequest request, HttpServletResponse response) {
        return authenticated(sessions.loginWithGoogle(input),request,response);
    }
    @PostMapping("/auth/refresh")
    Sessions.Tokens refresh(@RequestBody(required=false) Refresh input,
                           @CookieValue(name=REFRESH_COOKIE,required=false) String cookie,
                           HttpServletRequest request,HttpServletResponse response) {
        return authenticated(sessions.refresh(input==null ? cookie : input.refreshToken()),request,response);
    }
    @PostMapping("/auth/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(@RequestBody(required=false) Refresh input,
                @CookieValue(name=REFRESH_COOKIE,required=false) String cookie,
                HttpServletRequest request,HttpServletResponse response) {
        sessions.logout(input==null ? cookie : input.refreshToken());
        refreshCookie("",0,request,response);
    }

    @GetMapping("/users/me")
    Sessions.User profile(@RequestHeader(name="Authorization",required=false) String auth) {
        return sessions.profile(sessions.account(auth).id());
    }

    @PatchMapping("/users/me")
    Sessions.User updateProfile(@RequestHeader(name="Authorization",required=false) String auth,@RequestBody Profile input) {
        return sessions.updateProfile(sessions.account(auth).id(),input.displayName());
    }

    private static Sessions.Tokens authenticated(Sessions.Tokens tokens,HttpServletRequest request,HttpServletResponse response) {
        refreshCookie(tokens.refreshToken(),604800,request,response);
        response.setHeader(HttpHeaders.CACHE_CONTROL,"no-store");
        return tokens;
    }

    private static void refreshCookie(String value,int seconds,HttpServletRequest request,HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE,ResponseCookie.from(REFRESH_COOKIE,value)
            .httpOnly(true).secure(request.isSecure()).sameSite("Strict").path("/api/v1/auth").maxAge(seconds).build().toString());
    }

    @GetMapping("/categories")
    Object categories() { return shop.jdbc().queryForList("select id,name from categories order by name,id"); }

    @GetMapping("/cart")
    Object cart(@RequestHeader(name="Authorization",required=false) String auth) { return shop.cart(customer(auth)); }
    @PostMapping("/cart/items") @ResponseStatus(HttpStatus.CREATED)
    Object add(@RequestHeader(name="Authorization",required=false) String auth,@RequestBody Shop.Line input) {
        return shop.add(customer(auth),input);
    }
    @PatchMapping("/cart/items/{id}")
    Object change(@RequestHeader(name="Authorization",required=false) String auth,@PathVariable UUID id,@RequestBody Quantity input) {
        return shop.change(customer(auth),id,input.quantity(),false);
    }
    @DeleteMapping("/cart/items/{id}")
    Object remove(@RequestHeader(name="Authorization",required=false) String auth,@PathVariable UUID id) {
        return shop.change(customer(auth),id,null,true);
    }

    @PostMapping("/orders") @ResponseStatus(HttpStatus.CREATED)
    Object checkout(@RequestHeader(name="Authorization",required=false) String auth,
                    @RequestHeader("Idempotency-Key") String key,@RequestBody Shop.Checkout input) {
        return shop.checkout(customer(auth),key,input);
    }
    @GetMapping("/orders")
    Object orders(@RequestHeader(name="Authorization",required=false) String auth,
                  @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        return shop.list(customer(auth),false,null,page,size);
    }
    @GetMapping("/orders/{id}")
    Object order(@RequestHeader(name="Authorization",required=false) String auth,@PathVariable UUID id) {
        var account=sessions.account(auth);
        return shop.detail(id,staff(account) ? null : account.require("CUSTOMER"));
    }
    @PostMapping("/orders/{id}/cancel")
    Object cancel(@RequestHeader(name="Authorization",required=false) String auth,@PathVariable UUID id) {
        var account=sessions.account(auth);
        boolean staff=staff(account);
        return shop.cancel(id,staff ? account.id() : account.require("CUSTOMER"),staff);
    }
    @PostMapping("/orders/{id}/payments/mock")
    Object pay(@RequestHeader(name="Authorization",required=false) String auth,
               @RequestHeader("Idempotency-Key") String key,@PathVariable UUID id) {
        return shop.pay(customer(auth),id,key);
    }

    @GetMapping("/staff/orders")
    Object queue(@RequestHeader(name="Authorization",required=false) String auth,
                 @RequestParam(required=false) String status,
                 @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        sessions.account(auth).require("BARISTA","ADMIN");
        return shop.list(null,true,status,page,size);
    }
    @PatchMapping("/staff/orders/{id}/status")
    Object advance(@RequestHeader(name="Authorization",required=false) String auth,@PathVariable UUID id,@RequestBody Status input) {
        return shop.staffStatus(sessions.account(auth).require("BARISTA","ADMIN"),id,input.status());
    }

    @GetMapping("/system/cache-status")
    RedisCacheClient.Status cacheStatus(@RequestHeader(name="Authorization",required=false) String auth) {
        sessions.account(auth).require("ADMIN","OWNER");
        if (redis == null) {
            return new RedisCacheClient.Status("REDIS","127.0.0.1:6379",false,"POSTGRES_DIRECT_FALLBACK",120,1L);
        }
        return redis.status();
    }

    @PostMapping(value="/admin/media", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    Map<String,String> uploadMedia(@RequestHeader(name="Authorization",required=false) String auth,
                                   @RequestParam("file") MultipartFile file) {
        UUID actor=sessions.account(auth).require("ADMIN");
        if (file==null || file.isEmpty()) throw StoreFailure.bad("กรุณาเลือกไฟล์รูปภาพ");
        if (file.getSize()>MAX_IMAGE_BYTES) throw StoreFailure.bad("ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB");
        byte[] bytes;
        try {
            bytes=file.getBytes();
        } catch (IOException ex) {
            throw StoreFailure.bad("ไม่สามารถอ่านไฟล์รูปภาพได้");
        }
        String ext=detectImageExtension(bytes);
        if (ext==null) throw StoreFailure.bad("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ GIF");
        UUID mediaId=UUID.randomUUID();
        String filename=mediaId+"."+ext;
        try {
            Files.createDirectories(uploadDir);
            Path target=uploadDir.resolve(filename).normalize();
            if (!target.startsWith(uploadDir)) throw StoreFailure.bad("ชื่อไฟล์ไม่ถูกต้อง");
            Files.write(target,bytes);
        } catch (IOException ex) {
            throw new IllegalStateException("ไม่สามารถบันทึกรูปภาพได้",ex);
        }
        String imageUrl="/api/v1/media/"+filename;
        audit(actor,"UPLOAD","media",mediaId,Map.of("imageUrl",imageUrl,"bytes",bytes.length));
        return Map.of("imageUrl",imageUrl);
    }

    @GetMapping("/media/{filename}")
    ResponseEntity<byte[]> readMedia(@PathVariable String filename) {
        if (filename==null || !SAFE_MEDIA_FILE.matcher(filename).matches()) throw StoreFailure.missing();
        Path target=uploadDir.resolve(filename).normalize();
        if (!target.startsWith(uploadDir) || !Files.isRegularFile(target)) throw StoreFailure.missing();
        byte[] bytes;
        try {
            bytes=Files.readAllBytes(target);
        } catch (IOException ex) {
            throw StoreFailure.missing();
        }
        MediaType type=filename.endsWith(".png") ? MediaType.IMAGE_PNG
            : filename.endsWith(".gif") ? MediaType.IMAGE_GIF
            : filename.endsWith(".webp") ? MediaType.parseMediaType("image/webp")
            : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok()
            .contentType(type)
            .cacheControl(CacheControl.maxAge(java.time.Duration.ofHours(1)).cachePublic())
            .body(bytes);
    }

    @PostMapping("/admin/products") @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Object createProduct(@RequestHeader(name="Authorization",required=false) String auth,@RequestBody ProductInput input) {
        UUID actor=sessions.account(auth).require("ADMIN");
        UUID id=UUID.randomUUID();
        String name=required(input.name(),120);
        BigDecimal price=productPrice(input.price());
        String description=required(input.description(),2000);
        boolean available=Boolean.TRUE.equals(input.available());
        String ingredients=optionalText(input.ingredients(),1000);
        String allergens=optionalText(input.allergens(),500);
        String imageUrl=validateImageUrl(input.imageUrl());
        UUID categoryId=resolveCategoryId(input.categoryName(),true);
        shop.jdbc().update("""
            insert into products(id,name,description,price,available,ingredients,allergens,image_url,category_id)
            values (?,?,?,?,?,?,?,?,?)
            """, id,name,description,price,available,ingredients,allergens,imageUrl,categoryId);
        shop.jdbc().update("insert into product_variants(product_id,name,price,available) values (?,'ปกติ 450 มล.',?,?)",
            id,price,available);
        shop.jdbc().update("insert into product_variants(product_id,name,price,available) values (?,'ใหญ่ 650 มล.',?,?)",
            id,price.add(new BigDecimal("15.00")),available);
        shop.jdbc().update("""
            insert into product_option_groups(product_id,group_id)
            select ?,id from option_groups where name in ('ความหวาน','น้ำแข็ง') on conflict do nothing
            """, id);
        var details=new LinkedHashMap<String,Object>();
        details.put("name",name);
        details.put("price",price);
        if (imageUrl!=null) details.put("imageUrl",imageUrl);
        audit(actor,"CREATE","product",id,details);
        bumpCatalogCache();
        return product(id);
    }

    @PatchMapping("/admin/products/{id}")
    @Transactional
    Object patchProduct(@RequestHeader(name="Authorization",required=false) String auth,@PathVariable UUID id,
                        @RequestBody ProductInput input) {
        UUID actor=sessions.account(auth).require("ADMIN");
        BigDecimal oldPrice=(BigDecimal) shop.one("select price from products where id=? for update",id).get("price");
        BigDecimal price=input.price()==null ? null : productPrice(input.price());
        boolean updateIngredients=input.ingredients()!=null;
        String ingredients=optionalText(input.ingredients(),1000);
        boolean updateAllergens=input.allergens()!=null;
        String allergens=optionalText(input.allergens(),500);
        boolean updateImage=input.imageUrl()!=null;
        String imageUrl=validateImageUrl(input.imageUrl());
        UUID categoryId=resolveCategoryId(input.categoryName(),false);
        shop.jdbc().update("""
            update products set name=coalesce(?,name),description=coalesce(?,description),
            price=coalesce(?,price),available=coalesce(?,available),
            ingredients=case when ? then ? else ingredients end,
            allergens=case when ? then ? else allergens end,
            image_url=case when ? then ? else image_url end,
            category_id=coalesce(?,category_id)
            where id=?
            """, input.name()==null ? null : required(input.name(),120),
            input.description()==null ? null : required(input.description(),2000),
            price,input.available(),
            updateIngredients,ingredients,
            updateAllergens,allergens,
            updateImage,imageUrl,
            categoryId,id);
        if (price!=null || input.available()!=null) shop.jdbc().update("""
            update product_variants set price=price+?,available=coalesce(?,available)
            where product_id=? and name in ('ปกติ','ปกติ 450 มล.','ใหญ่ 650 มล.')
            """,price==null ? BigDecimal.ZERO : price.subtract(oldPrice),input.available(),id);
        var details=new LinkedHashMap<String,Object>();
        if (input.name()!=null) details.put("name",input.name().strip());
        if (price!=null) details.put("price",price);
        if (input.available()!=null) details.put("available",input.available());
        audit(actor,"UPDATE","product",id,details);
        bumpCatalogCache();
        return product(id);
    }

    @DeleteMapping("/admin/products/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void deleteProduct(@RequestHeader(name="Authorization",required=false) String auth,@PathVariable UUID id) {
        UUID actor=sessions.account(auth).require("ADMIN");
        var existing=shop.one("select name from products where id=? for update",id);
        Long orderedCount=shop.jdbc().queryForObject("select count(*) from order_items where product_id=?",Long.class,id);
        if (orderedCount!=null && orderedCount>0) {
            throw StoreFailure.conflict("เมนูนี้มีประวัติการสั่งซื้อแล้ว กรุณากดระงับขายชั่วคราวแทนการลบ");
        }
        shop.jdbc().update("delete from cart_items where product_id=?",id);
        shop.jdbc().update("delete from product_option_groups where product_id=?",id);
        shop.jdbc().update("delete from recipes where variant_id in (select id from product_variants where product_id=?)",id);
        shop.jdbc().update("delete from product_variants where product_id=?",id);
        shop.jdbc().update("delete from products where id=?",id);
        audit(actor,"DELETE","product",id,Map.of("name",String.valueOf(existing.get("name"))));
        bumpCatalogCache();
    }

    private Object product(UUID id) {
        return Shop.camel(shop.one("""
            select p.id,p.sku,p.name,p.description,p.price,p.available,p.ingredients,p.allergens,
                   p.image_url,p.category_id,c.name as category_name
            from products p left join categories c on c.id=p.category_id where p.id=?
            """,id));
    }

    private UUID resolveCategoryId(String categoryName,boolean fallbackDefault) {
        if (categoryName!=null && !categoryName.isBlank()) {
            var rows=shop.jdbc().queryForList("select id from categories where name=? limit 1",UUID.class,categoryName.strip());
            if (!rows.isEmpty()) return rows.getFirst();
        }
        if (!fallbackDefault) return null;
        var fallback=shop.jdbc().queryForList("select id from categories where name='อื่น ๆ' limit 1",UUID.class);
        return fallback.isEmpty() ? null : fallback.getFirst();
    }

    static String optionalText(String value,int max) {
        if (value==null) return null;
        String trimmed=value.strip();
        if (trimmed.isEmpty()) return null;
        if (trimmed.length()>max) throw StoreFailure.bad("ข้อมูลยาวเกินกำหนด");
        return trimmed;
    }

    static String validateImageUrl(String value) {
        String url=optionalText(value,500);
        if (url==null) return null;
        if (url.startsWith("/images/") || url.startsWith("/api/v1/media/")
            || url.startsWith("https://") || url.startsWith("http://")) {
            return url;
        }
        throw StoreFailure.bad("ลิงก์รูปภาพต้องขึ้นต้นด้วย /images/, /api/v1/media/ หรือ https://");
    }

    static String detectImageExtension(byte[] bytes) {
        if (bytes==null || bytes.length<12) return null;
        if ((bytes[0]&0xFF)==0xFF && (bytes[1]&0xFF)==0xD8 && (bytes[2]&0xFF)==0xFF) return "jpg";
        if ((bytes[0]&0xFF)==0x89 && bytes[1]=='P' && bytes[2]=='N' && bytes[3]=='G') return "png";
        if (bytes[0]=='G' && bytes[1]=='I' && bytes[2]=='F' && bytes[3]=='8') return "gif";
        if (bytes[0]=='R' && bytes[1]=='I' && bytes[2]=='F' && bytes[3]=='F'
            && bytes[8]=='W' && bytes[9]=='E' && bytes[10]=='B' && bytes[11]=='P') return "webp";
        return null;
    }

    private void bumpCatalogCache() {
        if (redis!=null) redis.bumpCatalogVersion();
    }

    private static BigDecimal productPrice(BigDecimal price) {
        if (price==null || price.compareTo(new BigDecimal("100000000"))>=0) throw StoreFailure.bad("ระบุราคาสินค้า");
        return decimal(price,2);
    }

    record Part(UUID ingredientId, BigDecimal amount) {}
    record Recipe(List<Part> items) {}

    @PutMapping("/admin/recipes/{target}/{id}")
    @Transactional
    Object recipe(@RequestHeader(name="Authorization",required=false) String auth,
                  @PathVariable String target,@PathVariable UUID id,@RequestBody Recipe input) {
        UUID actor=sessions.account(auth).require("ADMIN");
        String column=switch (target) {
            case "variants" -> "variant_id";
            case "options" -> "option_id";
            default -> throw StoreFailure.bad("ระบุ variants หรือ options");
        };
        if (input.items()==null || input.items().isEmpty() || input.items().size()>100)
            throw StoreFailure.bad("ระบุส่วนผสม 1 ถึง 100 รายการ");
        Set<UUID> ids=new HashSet<>();
        for (Part part : input.items()) {
            if (part==null || part.ingredientId()==null || !ids.add(part.ingredientId())
                || part.amount()==null || part.amount().signum()<=0 || part.amount().scale()>4
                || part.amount().compareTo(new BigDecimal("1000000000000"))>=0)
                throw StoreFailure.bad("ตรวจสอบวัตถุดิบและปริมาณ");
        }
        UUID recipeId=(UUID)shop.one("insert into recipes("+column+") values (?) on conflict ("+column+
            ") do update set "+column+"=excluded."+column+" returning id",id).get("id");
        shop.jdbc().update("delete from recipe_items where recipe_id=?",recipeId);
        for (Part part : input.items())
            shop.jdbc().update("insert into recipe_items(recipe_id,ingredient_id,amount) values (?,?,?)",
                recipeId,part.ingredientId(),part.amount());
        audit(actor,"UPSERT","recipe",recipeId);
        return Map.of("recipeId",recipeId,"items",input.items());
    }

    @GetMapping("/admin/ingredients")
    Object ingredients(@RequestHeader(name="Authorization",required=false) String auth) {
        sessions.account(auth).require("ADMIN");
        return Shop.camelRows(shop.jdbc().queryForList("select * from ingredients order by name,id"));
    }
    @PostMapping("/admin/ingredients") @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Object ingredient(@RequestHeader(name="Authorization",required=false) String auth,@RequestBody Ingredient input) {
        UUID actor=sessions.account(auth).require("ADMIN");
        UUID id=UUID.randomUUID();
        shop.jdbc().update("insert into ingredients(id,name,unit,unit_cost,low_stock_threshold) values (?,?,?,?,?)",
            id,required(input.name(),120),required(input.unit(),32),
            decimal(input.unitCost(),6),decimal(input.lowStockThreshold(),4));
        audit(actor,"CREATE","ingredient",id);
        return Shop.camel(shop.one("select * from ingredients where id=?",id));
    }
    @PostMapping("/admin/inventory/adjustments") @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Object adjust(@RequestHeader(name="Authorization",required=false) String auth,@RequestBody Adjustment input) {
        UUID actor=sessions.account(auth).require("ADMIN");
        String kind=required(input.kind(),10);
        if (input.ingredientId()==null || input.amount()==null || input.amount().signum()==0
            || input.amount().scale()>4 || input.amount().abs().compareTo(new BigDecimal("1000000000000"))>=0
            || !Set.of("RECEIVE","ADJUST").contains(kind) || ("RECEIVE".equals(kind) && input.amount().signum()<0))
            throw StoreFailure.bad("ตรวจสอบรายการเคลื่อนไหววัตถุดิบ");
        String reason="ADJUST".equals(kind) ? required(input.reason(),500) : input.reason();
        var stock=shop.one("select available from ingredients where id=? for update",input.ingredientId());
        if (((BigDecimal)stock.get("available")).add(input.amount()).signum()<0)
            throw StoreFailure.conflict("ยอดปรับเกินสต็อกที่ไม่ได้สำรอง");
        shop.jdbc().update("""
            insert into inventory_transactions(ingredient_id,kind,amount,actor_id,reason) values (?,?,?,?,?)
            """,input.ingredientId(),kind,input.amount(),actor,reason);
        audit(actor,kind,"ingredient",input.ingredientId());
        return Shop.camel(shop.one("select * from ingredients where id=?",input.ingredientId()));
    }
    @GetMapping("/owner/reports/sales")
    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    Object sales(@RequestHeader(name="Authorization",required=false) String auth,
                 @RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to,
                 @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        sessions.account(auth).require("OWNER");
        Shop.validatePage(page,size);
        LocalDate today=LocalDate.now(ZoneId.of("Asia/Bangkok"));
        if (to==null) to=from!=null && from.isAfter(today) ? from : today;
        if (from==null) from=to.minusDays(29);
        if (from.isAfter(to) || to.toEpochDay()-from.toEpochDay()>366) throw StoreFailure.bad("ระบุช่วงรายงานไม่เกินหนึ่งปี");
        String completed="""
            where o.status='COMPLETED'
              and o.completed_at >= (?::date::timestamp at time zone 'Asia/Bangkok')
              and o.completed_at < ((?::date + 1)::timestamp at time zone 'Asia/Bangkok')
              and exists (select from payments p where p.order_id=o.id and p.status='PAID')
            """;
        var totals=Shop.camel(shop.one("""
            select count(*) as order_count,coalesce(sum(o.total),0) as gross_sales,
              coalesce(sum(o.total-coalesce((select sum(r.amount) from refunds r
                 join payments p on p.id=r.payment_id where p.order_id=o.id and r.status='REFUNDED'),0)),0) as total_sales
            from orders o
            """+completed,from,to));
        String menus="""
            from orders o join order_items i on i.order_id=o.id
            """+completed+" group by i.product_name";
        long totalMenus=shop.jdbc().queryForObject("select count(*) from (select i.product_name "+menus+") m",
            Long.class,from,to);
        var topMenus=Shop.camelRows(shop.jdbc().queryForList("""
            select i.product_name,sum(i.quantity) as quantity,sum(i.quantity*i.unit_price) as revenue
            """+menus+" order by revenue desc,i.product_name limit ? offset ?",from,to,size,(long)page*size));
        totals.put("topMenus",topMenus);
        totals.put("content",topMenus);
        totals.put("page",page);
        totals.put("size",size);
        totals.put("totalElements",totalMenus);
        totals.put("lowStockIngredients",Shop.camelRows(shop.jdbc().queryForList("""
            select * from ingredients where available<=low_stock_threshold order by available,id
            """)));
        return totals;
    }
    @GetMapping("/owner/audit-logs")
    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    Object auditLogs(@RequestHeader(name="Authorization",required=false) String auth,
                     @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        sessions.account(auth).require("OWNER");
        Shop.validatePage(page,size);
        var rows=Shop.camelRows(shop.jdbc().queryForList("""
            select l.id,l.actor_id,coalesce(u.display_name,u.email) as actor_name,u.email as actor_email,
                   l.action,l.entity_type,l.entity_id,l.details::text as details,l.created_at
            from audit_logs l left join users u on u.id=l.actor_id
            order by l.id desc limit ? offset ?
            """,size,(long)page*size));
        for (var row : rows) {
            try {
                row.put("details",json.readTree((String)row.get("details")));
            } catch (JsonProcessingException ex) {
                throw new IllegalStateException("Invalid audit details",ex);
            }
        }
        long total=shop.jdbc().queryForObject("select count(*) from audit_logs",Long.class);
        return new Shop.Page(rows,page,size,total);
    }

    private void audit(UUID actor,String action,String type,UUID id) {
        audit(actor,action,type,id,Map.of());
    }

    private void audit(UUID actor,String action,String type,UUID id,Map<String,?> details) {
        String payload="{}";
        if (details!=null && !details.isEmpty()) {
            try {
                payload=json.writeValueAsString(details);
            } catch (JsonProcessingException ignored) {
                payload="{}";
            }
        }
        shop.jdbc().update("insert into audit_logs(actor_id,action,entity_type,entity_id,details) values (?,?,?,?,?::jsonb)",
            actor,action,type,id,payload);
    }
    private static boolean staff(Sessions.Account account) {
        return account.roles().contains("BARISTA") || account.roles().contains("ADMIN");
    }
    private UUID customer(String auth) { return sessions.account(auth).require("CUSTOMER"); }
    static String required(String value,int max) {
        if (value==null || value.isBlank() || value.length()>max) throw StoreFailure.bad("ข้อมูลจำเป็นหรือยาวเกินกำหนด");
        return value.strip();
    }
    private static BigDecimal decimal(BigDecimal value,int scale) {
        if (value==null) return BigDecimal.ZERO;
        if (value.signum()<0 || value.scale()>scale || value.precision()-value.scale()>10)
            throw StoreFailure.bad("จำนวนเกินขอบเขต");
        return value;
    }
}
