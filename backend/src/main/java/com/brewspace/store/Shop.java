package com.brewspace.store;

import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class Shop {
    record Line(UUID productId, UUID variantId, Integer quantity, List<UUID> optionIds) {}
    record Checkout(UUID cartId, String pickupType, String note) {}
    record Page(List<Map<String,Object>> content, int page, int size, long totalElements) {}
    static final Set<String> ORDER_STATUSES = Set.of("PENDING_PAYMENT","CONFIRMED","PREPARING",
        "READY_FOR_PICKUP","COMPLETED","CANCELLED");

    private final JdbcTemplate db;
    Shop(JdbcTemplate db) { this.db = db; }

    JdbcTemplate jdbc() { return db; }

    Map<String,Object> one(String sql, Object... args) {
        var result = db.queryForList(sql, args);
        if (result.isEmpty()) throw StoreFailure.missing();
        return result.getFirst();
    }

    UUID lockCart(UUID user) {
        db.update("insert into carts(user_id) values (?) on conflict (user_id) do nothing", user);
        return (UUID) one("select id from carts where user_id=? for update", user).get("id");
    }

    List<Map<String,Object>> lines(UUID cart) {
        return db.queryForList("""
            select ci.id,ci.product_id,ci.variant_id,ci.quantity,p.name as product_name,p.sku,
              v.name as variant_name,p.available and v.available as available,
              v.price + coalesce((select sum(o.extra_price) from cart_item_options co
                join option_values o on o.id=co.option_id where co.cart_item_id=ci.id),0) as unit_price
            from cart_items ci join products p on p.id=ci.product_id
            join product_variants v on v.id=ci.variant_id where ci.cart_id=? order by ci.id
            """, cart);
    }

    Map<String,Object> cart(UUID user) {
        UUID id = lockCart(user);
        var items = lines(id);
        items.forEach(item -> {
            item.put("line_total",((BigDecimal)item.get("unit_price")).multiply(BigDecimal.valueOf((Integer)item.get("quantity"))));
            item.put("options", camelRows(db.queryForList("""
                select o.id as option_id,g.id as group_id,g.name as group_name,o.name as option_name,o.extra_price
                from cart_item_options co join option_values o on o.id=co.option_id
                join option_groups g on g.id=co.group_id where co.cart_item_id=? order by o.id
                """,item.get("id"))));
        });
        var amount=total(items);
        return Map.of("cartId",id,"items",camelRows(items),"subtotal",amount,"total",amount,"currency","THB");
    }

    private static BigDecimal total(List<Map<String,Object>> lines) {
        return lines.stream().map(line -> ((BigDecimal)line.get("unit_price")).multiply(
            BigDecimal.valueOf((Integer)line.get("quantity")))).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    Map<String,Object> add(UUID user, Line input) {
        int qty = quantity(input.quantity());
        if (input.productId()==null) throw StoreFailure.bad("ระบุ productId");
        UUID cart = lockCart(user);
        if (lines(cart).size() >= 100) throw StoreFailure.conflict("ตะกร้าเต็ม");
        UUID variant = input.variantId();
        if (variant == null) variant = (UUID) one("""
            select id from product_variants where product_id=? and available order by price,name,id limit 1
            """, input.productId()).get("id");
        var sale = one("""
            select p.available and v.available as available from product_variants v
            join products p on p.id=v.product_id where v.id=? and p.id=?
            """, variant, input.productId());
        if (!Boolean.TRUE.equals(sale.get("available"))) throw StoreFailure.conflict("สินค้าไม่พร้อมขาย");
        List<UUID> choices = input.optionIds()==null ? List.of() : input.optionIds();
        if (choices.size()>50 || choices.stream().anyMatch(Objects::isNull) || new HashSet<>(choices).size()!=choices.size())
            throw StoreFailure.bad("ตัวเลือกไม่ถูกต้อง");
        UUID item = UUID.randomUUID();
        db.update("insert into cart_items(id,cart_id,product_id,variant_id,quantity) values (?,?,?,?,?)",
            item, cart, input.productId(), variant, qty);
        for (UUID choice : choices) {
            int inserted = db.update("""
                insert into cart_item_options(cart_item_id,product_id,group_id,option_id)
                select ?,pg.product_id,o.group_id,o.id from option_values o
                join product_option_groups pg on pg.group_id=o.group_id
                where pg.product_id=? and o.id=?
                """, item, input.productId(), choice);
            if (inserted==0) throw StoreFailure.bad("ตัวเลือกไม่ตรงกับสินค้า");
        }
        validateChoices(item, input.productId());
        return cart(user);
    }

    private void validateChoices(Object item, Object product) {
        Integer invalid = db.queryForObject("""
            select count(*) from product_option_groups pg join option_groups g on g.id=pg.group_id
            where pg.product_id=? and (select count(*) from cart_item_options co
                where co.cart_item_id=? and co.group_id=g.id) not between g.min_choices and g.max_choices
            """, Integer.class, product, item);
        if (invalid != null && invalid>0) throw StoreFailure.bad("จำนวนตัวเลือกไม่ตรงกับกติกา");
    }

    Map<String,Object> change(UUID user, UUID item, Integer qty, boolean remove) {
        UUID cart = lockCart(user);
        int changed = remove
            ? db.update("delete from cart_items where id=? and cart_id=?", item, cart)
            : db.update("update cart_items set quantity=? where id=? and cart_id=?", quantity(qty), item, cart);
        if (changed==0) throw StoreFailure.missing();
        return cart(user);
    }

    static int quantity(Integer qty) {
        if (qty==null || qty<1 || qty>99) throw StoreFailure.bad("ระบุจำนวน 1 ถึง 99");
        return qty;
    }

    Map<String,Object> checkout(UUID user, String rawKey, Checkout input) {
        String key = StoreController.required(rawKey, 128);
        UUID cart = lockCart(user);
        var previous = db.queryForList("select id,note from orders where user_id=? and idempotency_key=?", user, key);
        if (!previous.isEmpty()) {
            var saved = previous.getFirst();
            if (!cart.equals(input.cartId()) || !"ASAP".equals(input.pickupType())
                || !Objects.equals(saved.get("note"),input.note()))
                throw StoreFailure.conflict("คีย์นี้ใช้กับคำสั่งซื้ออื่นแล้ว");
            return detail((UUID)saved.get("id"), user);
        }
        if (!cart.equals(input.cartId()) || !"ASAP".equals(input.pickupType())
            || input.note()!=null && input.note().length()>500) throw StoreFailure.bad("ตรวจสอบ cartId, pickupType และ note");
        var lines = lines(cart);
        if (lines.isEmpty()) throw StoreFailure.conflict("ตะกร้าว่าง");
        for (var line : lines) {
            if (!Boolean.TRUE.equals(line.get("available"))) throw StoreFailure.conflict("สินค้าไม่พร้อมขาย");
            validateChoices(line.get("id"), line.get("product_id"));
        }
        UUID order = UUID.randomUUID();
        var total = total(lines);
        db.update("""
            insert into orders(id,order_number,user_id,idempotency_key,subtotal,total,note,expires_at)
            values (?,?,?,?,?,?,?,now()+interval '10 minutes')
            """, order, "BS-"+order, user, key, total, total, input.note());
        for (var line : lines) snapshot(order, line);
        reserve(order);
        history(order, user, "PENDING_PAYMENT");
        db.update("delete from cart_items where cart_id=?", cart);
        return detail(order, user);
    }

    private void snapshot(UUID order, Map<String,Object> line) {
        UUID item = UUID.randomUUID();
        db.update("""
            insert into order_items(id,order_id,variant_id,product_name,variant_name,quantity,unit_price,unit_cost,recipe_snapshot)
            select ?,?,?,?,?,?,?,coalesce(sum(ri.amount*i.unit_cost),0)::numeric(16,4),
                coalesce(jsonb_agg(jsonb_build_object('ingredientId',i.id,'amount',ri.amount))
                  filter (where i.id is not null),'[]'::jsonb)
            from recipes r join recipe_items ri on ri.recipe_id=r.id join ingredients i on i.id=ri.ingredient_id
            where r.variant_id=? or r.option_id in (select option_id from cart_item_options where cart_item_id=?)
            """, item, order, line.get("variant_id"), line.get("product_name"), line.get("variant_name"),
            line.get("quantity"), line.get("unit_price"), line.get("variant_id"), line.get("id"));
        db.update("""
            insert into order_item_options(order_item_id,option_id,group_name,option_name,extra_price)
            select ?,o.id,g.name,o.name,o.extra_price from cart_item_options co
            join option_values o on o.id=co.option_id join option_groups g on g.id=o.group_id where co.cart_item_id=?
            """, item, line.get("id"));
    }

    private void reserve(UUID order) {
        var demand = db.queryForList("""
            select (r->>'ingredientId')::uuid as id,sum((r->>'amount')::numeric*oi.quantity) as amount
            from order_items oi cross join lateral jsonb_array_elements(oi.recipe_snapshot) r
            where oi.order_id=? group by 1 order by 1
            """, order);
        for (var need : demand) {
            var stock = one("select available from ingredients where id=? for update", need.get("id"));
            if (((BigDecimal)stock.get("available")).compareTo((BigDecimal)need.get("amount"))<0)
                throw StoreFailure.conflict("วัตถุดิบไม่พอ");
            db.update("insert into inventory_reservations(order_id,ingredient_id,amount) values (?,?,?)",
                order, need.get("id"), need.get("amount"));
        }
    }

    Map<String,Object> detail(UUID id, UUID user) {
        var order = one("""
            select id as order_id,order_number,status,subtotal,discount,total,note,created_at,expires_at,completed_at
            ,case when exists (select 1 from payments p join refunds r on r.payment_id=p.id
                where p.order_id=orders.id and r.status='REFUNDED') then 'REFUNDED'
              when exists (select 1 from payments p where p.order_id=orders.id and p.status='PAID')
                then 'PAID' else 'UNPAID' end as payment_status
            from orders where id=? and (?::uuid is null or user_id=?)
            """, id,user,user);
        var items = db.queryForList("""
            select oi.id,oi.variant_id,oi.product_name,oi.variant_name,oi.quantity,oi.unit_price,p.sku
            from order_items oi join product_variants v on v.id=oi.variant_id join products p on p.id=v.product_id
            where oi.order_id=? order by oi.id
            """, id);
        items.forEach(item -> item.put("options", camelRows(db.queryForList("""
            select option_id,group_name,option_name,extra_price from order_item_options where order_item_id=?
            order by option_id
            """, item.get("id")))));
        order.put("items", camelRows(items));
        order.put("history",camelRows(db.queryForList("""
            select id,status,reason,created_at from order_status_history where order_id=? order by id
            """,id)));
        order.put("currency","THB");
        order.put("pickup_type","ASAP");
        return camel(order);
    }

    static void validatePage(int page, int size) {
        if (page<0 || size<1 || size>100) throw StoreFailure.bad("ตรวจสอบ page หรือ size");
    }

    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    Page list(UUID user, boolean staff, String status, int page, int size) {
        validatePage(page,size);
        if (status!=null && !ORDER_STATUSES.contains(status)) throw StoreFailure.bad("ตรวจสอบสถานะออเดอร์");
        String filter=staff
            ? status==null ? "status in ('CONFIRMED','PREPARING','READY_FOR_PICKUP')" : "status=?"
            : "user_id=?";
        Object[] filterArgs=staff && status==null ? new Object[0] : new Object[]{staff ? status : user};
        long count=db.queryForObject("select count(*) from orders where "+filter,Long.class,filterArgs);
        var args=new ArrayList<>(Arrays.asList(filterArgs));
        args.add(size);
        args.add((long)page*size);
        var rows=db.queryForList("""
            select id as order_id,order_number,status,total,created_at,expires_at,completed_at,note,
              'THB' as currency,'ASAP' as pickup_type from orders where
            """+" "+filter+" order by created_at "+(staff ? "asc" : "desc")+",id limit ? offset ?",args.toArray());
        if (staff && !rows.isEmpty()) {
            var ids=rows.stream().map(row -> row.get("order_id")).toList();
            var named=new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(db);
            var items=named.queryForList("""
                select oi.order_id,oi.id,oi.variant_id,oi.product_name,oi.variant_name,oi.quantity,oi.unit_price,p.sku
                from order_items oi join product_variants v on v.id=oi.variant_id join products p on p.id=v.product_id
                where oi.order_id in (:ids) order by oi.id
                """,Map.of("ids",ids));
            var itemIds=items.stream().map(item -> item.get("id")).toList();
            var optionsByItem=new HashMap<Object,List<Map<String,Object>>>();
            if (!itemIds.isEmpty()) {
                var optionRows=named.queryForList("""
                    select order_item_id,option_id,group_name,option_name,extra_price
                    from order_item_options where order_item_id in (:itemIds) order by option_id
                    """,Map.of("itemIds",itemIds));
                for (var opt : optionRows) {
                    Object itemId=opt.remove("order_item_id");
                    optionsByItem.computeIfAbsent(itemId,key -> new ArrayList<>()).add(camel(opt));
                }
            }
            var byOrder=new HashMap<Object,List<Map<String,Object>>>();
            for (var item : items) {
                Object orderId=item.remove("order_id");
                item.put("options",optionsByItem.getOrDefault(item.get("id"),List.of()));
                byOrder.computeIfAbsent(orderId,key -> new ArrayList<>()).add(camel(item));
            }
            rows.forEach(row -> row.put("items",byOrder.getOrDefault(row.get("order_id"),List.of())));
        }
        return new Page(camelRows(rows),page,size,count);
    }

    Map<String,Object> pay(UUID user, UUID id, String rawKey) {
        String key = id+":"+StoreController.required(rawKey,128);
        var order = lockedOrder(id,user);
        String projection="select id as payment_id,order_id,amount,status,paid_at from payments where ";
        var existing = db.queryForList(projection+"idempotency_key=?", key);
        if (!existing.isEmpty()) return camel(existing.getFirst());
        if (!"PENDING_PAYMENT".equals(order.get("status")) || Boolean.TRUE.equals(order.get("expired")))
            throw StoreFailure.conflict("ออเดอร์ไม่สามารถชำระเงินได้");
        UUID payment = UUID.randomUUID();
        db.update("""
            insert into payments(id,order_id,idempotency_key,provider_reference,amount,status,paid_at)
            values (?,?,?,?,?,'PAID',now())
            """, payment,id,key,"MOCK-"+payment,order.get("total"));
        transition(id,user,"CONFIRMED");
        return camel(one(projection+"id=?", payment));
    }

    Map<String,Object> lockedOrder(UUID order, UUID user) {
        return one("""
            select status,total,expires_at<=clock_timestamp() as expired from orders
            where id=? and (?::uuid is null or user_id=?) for update
            """, order,user,user);
    }

    Map<String,Object> cancel(UUID id, UUID actor, boolean staff) {
        UUID owner = staff ? null : actor;
        String current = (String)lockedOrder(id,owner).get("status");
        if ("CANCELLED".equals(current)) return detail(id,owner);
        if (!"PENDING_PAYMENT".equals(current) && !"CONFIRMED".equals(current))
            throw StoreFailure.conflict("ออเดอร์อยู่ในขั้นตอนที่ยกเลิกไม่ได้");
        db.update("""
            insert into refunds(payment_id,idempotency_key,amount,status,refunded_at)
            select id,?,amount,'REFUNDED',now() from payments where order_id=? and status='PAID' and amount>0
            on conflict (idempotency_key) do nothing
            """, "MOCK-CANCEL-"+id,id);
        finalizeStock(id,"RELEASED");
        transition(id,actor,"CANCELLED");
        return detail(id,owner);
    }

    Map<String,Object> staffStatus(UUID actor, UUID id, String next) {
        String current = (String)lockedOrder(id,null).get("status");
        if (!canAdvance(current,next)) throw StoreFailure.conflict("เปลี่ยนสถานะนี้ไม่ได้");
        if ("PREPARING".equals(next)) finalizeStock(id,"CONSUMED");
        transition(id,actor,next);
        return detail(id,null);
    }

    static boolean canAdvance(String current, String next) {
        return switch (current) {
            case "CONFIRMED" -> "PREPARING".equals(next);
            case "PREPARING" -> "READY_FOR_PICKUP".equals(next);
            case "READY_FOR_PICKUP" -> "COMPLETED".equals(next);
            default -> false;
        };
    }

    private void finalizeStock(UUID id,String status) {
        var rows = db.queryForList("""
            select ingredient_id from inventory_reservations where order_id=? and status='RESERVED' order by ingredient_id
            """, UUID.class,id);
        for (UUID ingredient : rows) db.update("""
            update inventory_reservations set status=? where order_id=? and ingredient_id=? and status='RESERVED'
            """, status,id,ingredient);
    }

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay=30000, initialDelay=30000)
    public void expire() {
        var expired = db.queryForList("""
            select id from orders where status='PENDING_PAYMENT' and expires_at<=now()
            order by expires_at,id limit 50 for update skip locked
            """, UUID.class);
        for (UUID id : expired) {
            finalizeStock(id,"RELEASED");
            transition(id,null,"CANCELLED");
        }
    }

    private void transition(UUID id, UUID actor, String status) {
        db.update("update orders set status=?, completed_at=case when ?='COMPLETED' then now() else null end where id=?",
            status,status,id);
        history(id,actor,status);
    }

    private void history(UUID id, UUID actor, String status) {
        db.update("insert into order_status_history(order_id,status,actor_id) values (?,?,?)",id,status,actor);
    }

    static List<Map<String,Object>> camelRows(List<Map<String,Object>> rows) {
        return rows.stream().map(Shop::camel).toList();
    }

    static Map<String,Object> camel(Map<String,Object> row) {
        var result=new LinkedHashMap<String,Object>();
        row.forEach((column,value) -> {
            var parts=column.split("_");
            var name=new StringBuilder(parts[0]);
            for (int i=1;i<parts.length;i++) name.append(Character.toUpperCase(parts[i].charAt(0))).append(parts[i].substring(1));
            result.put(name.toString(),value);
        });
        return result;
    }
}
