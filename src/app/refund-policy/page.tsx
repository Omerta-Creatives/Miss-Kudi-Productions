import Link from "next/link";

export default function RefundPolicy() {
  return (
    <main>
      <section className="policy-section section-wrap" id="refund-policy">
        <div className="section-heading">
          <div>
            <h2>Refund Policy</h2>
          </div>
        </div>
        <p>All payments are non‑refundable once production has commenced. If a project is cancelled before any work starts, a full refund will be issued.</p>
        <p>
          For any disputes, please contact us within 14 days of invoicing at{" "}
          <Link href="mailto:misskudy@gmail.com">misskudy@gmail.com</Link>, call{" "}
          <a href="tel:+2348183477399">08183477399</a>, or visit 1, Alawode Street, Kilo, Surulere,
          Lagos, Nigeria.
        </p>
      </section>
    </main>
  );
}
