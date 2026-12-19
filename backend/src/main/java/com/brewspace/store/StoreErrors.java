package com.brewspace.store;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice(basePackageClasses = StoreController.class)
class StoreErrors {
    @ExceptionHandler(StoreFailure.class)
    ResponseEntity<ErrorBody> failure(StoreFailure ex) {
        return ResponseEntity.status(ex.status).body(ErrorBody.of(ex.code, ex.getMessage()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class,
        org.springframework.web.bind.ServletRequestBindingException.class,
        org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class})
    ResponseEntity<ErrorBody> invalid(Exception ex) {
        return failure(StoreFailure.bad("กรุณาตรวจสอบรูปแบบข้อมูล"));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ErrorBody> constraint(DataIntegrityViolationException ex) {
        return failure(StoreFailure.conflict("ข้อมูลขัดกับสถานะปัจจุบัน"));
    }
}
