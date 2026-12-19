package com.brewspace.product;

import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
class ApiErrors {
    record Failure(String code, String message, Map<String, String> fieldErrors, UUID traceId) {}

    @ExceptionHandler(CatalogService.ProductMissing.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    Failure missing() {
        return new Failure("PRODUCT_NOT_FOUND", "ไม่พบสินค้า กรุณาเลือกใหม่จากเมนู", Map.of(), UUID.randomUUID());
    }

    @ExceptionHandler({ProductController.InvalidField.class, MethodArgumentTypeMismatchException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Failure invalid(Exception ex) {
        String field = ex instanceof ProductController.InvalidField error
                ? error.field : ((MethodArgumentTypeMismatchException) ex).getName();
        String hint = switch (field) {
            case "size" -> "ระบุจำนวนเต็ม 1 ถึง 100";
            case "page" -> "ระบุหน้าตั้งแต่ 0 โดย page × size ไม่เกิน 2147483647";
            default -> "ระบุ UUID ของสินค้าจากเมนู";
        };
        return new Failure("INVALID_ARGUMENT", "กรุณาตรวจสอบข้อมูล", Map.of(field, hint), UUID.randomUUID());
    }
}
