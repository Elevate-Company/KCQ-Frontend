import React, { useState } from 'react';
import { LuChevronDown, LuChevronUp, LuMail, LuMapPin, LuPhone } from 'react-icons/lu';
import '../../css/help/needhelp.css'; // Import custom CSS

const SUPPORT_EMAIL = 'elevatesolutionagency@gmail.com';

const FAQS = [
  {
    q: 'How do I reset my password?',
    a: 'On the login page, click "Forgot password?" and enter the email on your account. We\'ll email you a link to set a new password; it works once and expires in 1 hour. If your account has no email, ask your admin to reset it.',
  },
  {
    q: 'How do I contact customer support?',
    a: (
      <>
        You can contact customer support via email at{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or by phone at +1 234 567 890.
      </>
    ),
  },
];

function NeedHelp() {
  // Which FAQ is expanded (-1 = none). The first one starts open.
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="help-page">
      <section className="kcq-card help-contact" aria-labelledby="help-contact-title">
        <div className="help-card-head">
          <h3 className="kcq-card-title" id="help-contact-title">Contact support</h3>
          <p className="kcq-card-sub">If you need assistance, please contact our support team.</p>
        </div>
        <ul className="help-contact-list">
          <li className="help-contact-item">
            <span className="kcq-icon-tile" aria-hidden="true">
              <LuMail size={16} strokeWidth={1.75} />
            </span>
            <div className="help-contact-text">
              <span className="help-contact-label">Email</span>
              <span className="help-contact-value help-break">
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </span>
            </div>
          </li>
          <li className="help-contact-item">
            <span className="kcq-icon-tile" aria-hidden="true">
              <LuPhone size={16} strokeWidth={1.75} />
            </span>
            <div className="help-contact-text">
              <span className="help-contact-label">Phone</span>
              <span className="help-contact-value kcq-tnum">+1 234 567 890</span>
            </div>
          </li>
          <li className="help-contact-item">
            <span className="kcq-icon-tile" aria-hidden="true">
              <LuMapPin size={16} strokeWidth={1.75} />
            </span>
            <div className="help-contact-text">
              <span className="help-contact-label">Address</span>
              <span className="help-contact-value">Montalban Rodriguez Rizal, Philippines</span>
            </div>
          </li>
        </ul>
      </section>

      <section className="kcq-card" aria-labelledby="help-faq-title">
        <div className="kcq-card-head">
          <div className="kcq-card-head-text">
            <h3 className="kcq-card-title" id="help-faq-title">Frequently asked questions</h3>
            <p className="kcq-card-sub">Find answers to common questions below.</p>
          </div>
        </div>
        <div className="help-faq">
          {FAQS.map((faq, i) => {
            const open = openFaq === i;
            const Chevron = open ? LuChevronUp : LuChevronDown;
            return (
              <div className="help-faq-item" key={faq.q}>
                <h4 className="help-faq-heading">
                  <button
                    type="button"
                    className="help-faq-q"
                    id={`help-faq-q-${i}`}
                    aria-expanded={open}
                    aria-controls={`help-faq-a-${i}`}
                    onClick={() => setOpenFaq(open ? -1 : i)}
                  >
                    <span>{faq.q}</span>
                    <Chevron size={16} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </h4>
                {open && (
                  <div
                    className="help-faq-a"
                    id={`help-faq-a-${i}`}
                    role="region"
                    aria-labelledby={`help-faq-q-${i}`}
                  >
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default NeedHelp;
