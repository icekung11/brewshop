import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="brew-state-box my-6">
      <h1 className="m-0 text-2xl font-bold text-[#241C18]">
        ไม่พบหน้าที่คุณต้องการ (404)
      </h1>
      <p className="brew-meta m-0 max-w-md">
        ตรวจสอบ URL อีกครั้ง หรือกลับไปยังหน้ารายการเมนูเพื่อเลือกชมสินค้า
      </p>
      <div className="mt-2">
        <Link to="/menu" className="brew-btn brew-btn--primary text-sm">
          ไปที่หน้าเมนู
        </Link>
      </div>
    </section>
  );
}
