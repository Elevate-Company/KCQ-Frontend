import React, { useEffect, useState } from 'react';
import { LuChevronDown, LuChevronUp, LuClock, LuMail, LuMapPin, LuPhone } from 'react-icons/lu';
import '../../css/help/needhelp.css'; // Import custom CSS
import { contactRows, loadSupportContact } from '../../utils/supportContact';

const ICONS = { email: LuMail, phone: LuPhone, address: LuMapPin, hours: LuClock };

function faqs(contact) {
  const email = contact?.email;
  const phone = [contact?.hotline, contact?.mobile].filter(Boolean).join(' or ');
  return [
    {
      q: 'How do I reset my password?',
      a: 'On the login page, click "Forgot password?" and enter the email on your account. We\'ll email you a link to set a new password; it works once and expires in 1 hour. If your account has no email, ask your admin to reset it.',
    },
    {
      q: 'How do I contact customer support?',
      a: (
        <>
          {email || phone ? 'Contact KCQ Express' : 'Ask your admin for KCQ Express\'s contact details.'}
          {email && <> by email at <a href={`mailto:${email}`}>{email}</a></>}
          {email && phone && ' or'}
          {phone && <> by phone at {phone}</>}
          {(email || phone) && '.'}
        </>
      ),
    },
  ];
}

function NeedHelp() {
  // Which FAQ is expanded (-1 = none). The first one starts open.
  const [openFaq, setOpenFaq] = useState(0);
  const [contact, setContact] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    loadSupportContact()
      .then((data) => { if (active) { setContact(data); setStatus('ready'); } })
      .catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, []);

  const rows = contactRows(contact);

  return (
    <div className="help-page">
      <section className="kcq-card help-contact" aria-labelledby="help-contact-title">
        <div className="help-card-head">
          <h3 className="kcq-card-title" id="help-contact-title">Contact support</h3>
          <p className="kcq-card-sub">If you need assistance, please contact our support team.</p>
        </div>
        {status === 'loading' && <p className="kcq-help">Loading contact details…</p>}
        {status !== 'loading' && rows.length === 0 && (
          <p className="kcq-help">Contact details aren't available right now. Ask your admin.</p>
        )}
        {rows.length > 0 && (
          <ul className="help-contact-list">
            {rows.map(({ kind, label, value }) => {
              const Icon = ICONS[kind];
              return (
                <li className="help-contact-item" key={kind}>
                  <span className="kcq-icon-tile" aria-hidden="true">
                    <Icon size={16} strokeWidth={1.75} />
                  </span>
                  <div className="help-contact-text">
                    <span className="help-contact-label">{label}</span>
                    {kind === 'email' ? (
                      <span className="help-contact-value help-break"><a href={`mailto:${value}`}>{value}</a></span>
                    ) : (
                      <span className={`help-contact-value${kind === 'phone' ? ' kcq-tnum' : ''}`}>{value}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="kcq-card" aria-labelledby="help-faq-title">
        <div className="kcq-card-head">
          <div className="kcq-card-head-text">
            <h3 className="kcq-card-title" id="help-faq-title">Frequently asked questions</h3>
            <p className="kcq-card-sub">Find answers to common questions below.</p>
          </div>
        </div>
        <div className="help-faq">
          {faqs(contact).map((faq, i) => {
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
