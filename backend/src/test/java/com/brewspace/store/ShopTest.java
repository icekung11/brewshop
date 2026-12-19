package com.brewspace.store;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class ShopTest {
    @Test
    void permitsOnlySequentialStaffTransitions() {
        assertThat(Shop.canAdvance("CONFIRMED", "PREPARING")).isTrue();
        assertThat(Shop.canAdvance("PREPARING", "READY_FOR_PICKUP")).isTrue();
        assertThat(Shop.canAdvance("READY_FOR_PICKUP", "COMPLETED")).isTrue();
        assertThat(Shop.canAdvance("CONFIRMED", "COMPLETED")).isFalse();
        assertThat(Shop.canAdvance("COMPLETED", "PREPARING")).isFalse();
        assertThat(Shop.canAdvance("PENDING_PAYMENT", "PREPARING")).isFalse();
    }

    @Test
    void quantityHasFiniteBounds() {
        assertThat(Shop.quantity(1)).isEqualTo(1);
        assertThat(Shop.quantity(99)).isEqualTo(99);
        assertThatThrownBy(() -> Shop.quantity(0)).isInstanceOf(StoreFailure.class);
        assertThatThrownBy(() -> Shop.quantity(100)).isInstanceOf(StoreFailure.class);
        assertThatThrownBy(() -> Shop.quantity(null)).isInstanceOf(StoreFailure.class);
    }
}
