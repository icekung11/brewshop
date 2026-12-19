package com.brewspace.store;

import java.util.Map;
import java.util.UUID;
import org.springframework.boot.web.error.ErrorAttributeOptions;
import org.springframework.boot.web.servlet.error.DefaultErrorAttributes;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.WebRequest;

@Component
class JsonErrorAttributes extends DefaultErrorAttributes {
    @Override
    public Map<String,Object> getErrorAttributes(WebRequest request, ErrorAttributeOptions options) {
        var attributes = super.getErrorAttributes(request, ErrorAttributeOptions.defaults());
        int status = (int) attributes.get("status");
        attributes.put("code", switch (status) {
            case 403 -> "FORBIDDEN";
            case 404 -> "NOT_FOUND";
            case 405 -> "METHOD_NOT_ALLOWED";
            default -> status >= 500 ? "INTERNAL_ERROR" : "INVALID_REQUEST";
        });
        attributes.put("message", status >= 500 ? "ระบบขัดข้อง กรุณาลองใหม่" : "กรุณาตรวจสอบคำขอ");
        attributes.put("fieldErrors", Map.of());
        attributes.put("traceId", UUID.randomUUID());
        return attributes;
    }
}
