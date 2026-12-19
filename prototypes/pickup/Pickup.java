import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;

public class Pickup {
    static BigDecimal coordinate(String input, int limit) {
        if (!input.matches("-?[0-9]{1,3}([.][0-9]{1,12})?"))
            throw new IllegalArgumentException();
        var number = new BigDecimal(input);
        if (number.abs().compareTo(BigDecimal.valueOf(limit)) > 0)
            throw new IllegalArgumentException();
        return number;
    }

    public static void main(String[] args) {
        var display = new java.io.PrintStream(System.err, true, StandardCharsets.UTF_8);
        String store = "BrewSpace (สมมติ) · 1 ถนนตัวอย่าง กรุงเทพฯ";
        display.println("ข้อมูลร้าน · " + store + " · ทุกวัน 08:00–17:00 น. (Asia/Bangkok)");
        display.println("รับที่ร้านโดยเร็วที่สุด (ASAP) · " + store);
        String feature = "";
        try {
            if (args.length != 2) throw new IllegalArgumentException();
            var lon = coordinate(args[0], 180);
            var lat = coordinate(args[1], 90);
            feature = """
                {"type":"Feature","properties":{"name":"BrewSpace","demo":true,"pickup":"ASAP"},
                 "geometry":{"type":"Point","coordinates":[%s,%s]}}
                """.formatted(lon.toPlainString(), lat.toPlainString());
        } catch (IllegalArgumentException invalid) {
            display.println("ไม่มีพิกัดที่ใช้ได้ กรุณาดูที่อยู่ร้านด้านบน");
        }
        System.out.printf("{\"type\":\"FeatureCollection\",\"features\":[%s]}%n", feature);
    }
}