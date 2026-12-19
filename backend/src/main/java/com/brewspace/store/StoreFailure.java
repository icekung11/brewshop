package com.brewspace.store;

record ErrorBody(String code, String message, java.util.Map<String,String> fieldErrors, java.util.UUID traceId) {
    static ErrorBody of(String code, String message) {
        return new ErrorBody(code, message, java.util.Map.of(), java.util.UUID.randomUUID());
    }
}

final class StoreFailure extends RuntimeException {
    final int status;
    final String code;

    StoreFailure(int status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    static StoreFailure bad(String message) { return new StoreFailure(400, "INVALID_ARGUMENT", message); }
    static StoreFailure missing() { return new StoreFailure(404, "NOT_FOUND", "ไม่พบข้อมูล"); }
    static StoreFailure conflict(String message) { return new StoreFailure(409, "CONFLICT", message); }
    static StoreFailure unauthorized() { return new StoreFailure(401, "UNAUTHENTICATED", "กรุณาเข้าสู่ระบบ"); }
}
