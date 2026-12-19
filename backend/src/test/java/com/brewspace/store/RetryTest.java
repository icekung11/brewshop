package com.brewspace.store;

import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.*;

class RetryTest {
    final UUID user=UUID.randomUUID(), cart=UUID.randomUUID();
    final UUID ingredient=UUID.randomUUID();
    UUID order=UUID.randomUUID(), payment;
    BigDecimal available=BigDecimal.ONE;
    final List<String> writes=new ArrayList<>();
    boolean ordered,paid;
    final Shop shop=new Shop(new JdbcTemplate() {
        @Override public int update(String sql,Object... args) {
            writes.add(sql.strip());
            if (sql.contains("insert into orders(")) { ordered=true; order=(UUID)args[0]; }
            if (sql.contains("insert into payments(")) { paid=true; payment=(UUID)args[0]; }
            return 1;
        }
        @Override public <T> T queryForObject(String sql,Class<T> type,Object... args) {
            return type.cast(0);
        }
        @Override public List<Map<String,Object>> queryForList(String sql,Object... args) {
            if (sql.contains("from carts")) return List.of(Map.of("id",cart));
            if (sql.contains("from orders where user_id")) {
                assertArrayEquals(new Object[]{user,"key"},args);
                return ordered ? List.of(Map.of("id",order,"note","test")) : List.of();
            }
            if (sql.contains("from cart_items ci")) return List.of(Map.of("available",true,
                "unit_price",BigDecimal.TEN,"quantity",1,"id",cart,"product_id",ingredient));
            if (sql.contains("jsonb_array_elements")) return List.of(Map.of("id",ingredient,"amount",BigDecimal.ONE));
            if (sql.contains("from ingredients")) return List.of(Map.of("available",available));
            if (sql.contains("as expired")) {
                assertArrayEquals(new Object[]{order,user,user},args);
                return List.of(Map.of("status",paid ? "CONFIRMED" : "PENDING_PAYMENT","total",BigDecimal.TEN));
            }
            if (sql.contains("as payment_id")) {
                if (sql.contains("idempotency_key")) assertEquals(order+":key",args[0]);
                else assertEquals(payment,args[0]);
                return paid ? List.of(Map.of("payment_id",payment)) : List.of();
            }
            if (sql.contains("as order_id")) {
                assertArrayEquals(new Object[]{order,user,user},args);
                return List.of(new HashMap<>(Map.of("order_id",order)));
            }
            return List.of();
        }
    });

    @Test void checkoutReservesOnceAndRejectsChangedNote() {
        var input=new Shop.Checkout(cart,"ASAP","test");
        assertEquals(shop.checkout(user,"key",input),shop.checkout(user,"key",input));
        assertEquals(409,assertThrows(StoreFailure.class,()->shop.checkout(user,"key",
            new Shop.Checkout(cart,"ASAP","changed"))).status);
        for (String table : List.of("orders","order_items","inventory_reservations","order_status_history"))
            assertEquals(1,writes.stream().filter(s->s.startsWith("insert into "+table+"(")).count(),table);
    }

    @Test void paymentConfirmsOnce() {
        assertEquals(shop.pay(user,order,"key"),shop.pay(user,order,"key"));
        assertEquals(1,writes.stream().filter(s->s.startsWith("insert into payments")).count());
        assertEquals(1,writes.stream().filter(s->s.startsWith("update orders")).count());
        assertEquals(1,writes.stream().filter(s->s.startsWith("insert into order_status_history")).count());
    }

    @Test void insufficientStockStopsReservationAndCartClearing() {
        available=BigDecimal.ZERO;
        assertEquals(409,assertThrows(StoreFailure.class,()->shop.checkout(user,"key",
            new Shop.Checkout(cart,"ASAP",null))).status);
        assertFalse(writes.stream().anyMatch(s->s.contains("inventory_reservations") || s.startsWith("delete")));
    }

    @Test void rolesAreExplicit() {
        var customer=new Sessions.Account(user,Set.of("CUSTOMER"));
        assertEquals(403,assertThrows(StoreFailure.class,()->customer.require("ADMIN","BARISTA")).status);
        assertEquals(403,assertThrows(StoreFailure.class,()->customer.require("OWNER")).status);
        assertEquals(user,customer.require("CUSTOMER"));
    }
}
