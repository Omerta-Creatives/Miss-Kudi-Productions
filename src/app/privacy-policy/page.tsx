import Link from "next/link";

export default function PrivacyPolicy() {
  return (
    <main>
      <section className="policy-section section-wrap" id="privacy-policy">
        <div className="section-heading">
          <div>
            <h2>Privacy Policy</h2>
          </div>
        </div>
        <p>This privacy policy outlines how Miss Kuddy Global Resources Enterprises Ltd collects, uses, and protects personal information of clients and website visitors.</p>
        <ul>
          <li>We collect contact information only when you voluntarily submit an inquiry or quote.</li>
          <li>Data is stored securely and used solely for production communication.</li>
          <li>We do not share personal data with third parties without consent.</li>
          <li>You may request deletion of your data at any time.</li>
        </ul>
        <p>
          For full details, contact us at{" "}
          <Link href="mailto:misskudy@gmail.com">misskudy@gmail.com</Link>, call{" "}
          <a href="tel:+2348183477399">08183477399</a>, or visit our office at 1, Alawode Street,
          Kilo, Surulere, Lagos, Nigeria.
        </p>
      </section>
    </main>
  );
}
