import React, { useState } from "react";
import { API_BASE_URL } from '../config';
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { LuCheckCircle2, LuAlertCircle, LuLoader2, LuUserPlus } from "react-icons/lu";
import "../css/passenger/addpassenger.css";

const ICON = { strokeWidth: 1.75, "aria-hidden": true };

function AddPassenger() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [totalBookings, setTotalBookings] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const apiUrl = API_BASE_URL;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");
    setSuccess("");

    const passengerData = {
      name,
      email,
      phone,
      total_bookings: totalBookings,
    };

    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        setError("No access token found. Please log in.");
        setIsSubmitting(false);
        return;
      }

      const response = await axios.post(
        `${apiUrl}/api/passengers/`,
        passengerData,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Token ${token}`,
          },
        }
      );

      setSuccess("Passenger added successfully");
      setError("");
      console.log(response.data);

      // Clear the input fields
      setName("");
      setEmail("");
      setPhone("");
      setTotalBookings(0);
      
      // After 2 seconds, redirect to passenger list
      setTimeout(() => {
        navigate('/passenger');
      }, 2000);
    } catch (error) {
      setError(error.response?.data?.message || "Failed to add passenger");
      setSuccess("");
      console.error(
        "Error adding passenger:",
        error.response ? error.response.data : error.message
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="kcq-card pax-form-card">
      <div className="pax-form-head">
        <h2 className="kcq-card-title">Add new passenger</h2>
        <p className="kcq-card-sub">Fields marked * are required.</p>
      </div>

      {success && (
        <div className="kcq-alert tone-ok" role="status">
          <LuCheckCircle2 size={16} {...ICON} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle size={16} {...ICON} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="pax-form">
        <div className="kcq-field">
          <label htmlFor="pax-name" className="kcq-field-label">
            Full name <span className="pax-req" aria-hidden="true">*</span>
          </label>
          <input
            id="pax-name"
            type="text"
            className="kcq-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter passenger's full name"
            required
          />
        </div>

        <div className="pax-form-row">
          <div className="kcq-field">
            <label htmlFor="pax-email" className="kcq-field-label">
              Email <span className="pax-optional">(optional)</span>
            </label>
            <input
              id="pax-email"
              type="email"
              className="kcq-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email address"
              aria-describedby="pax-email-help"
            />
            <p id="pax-email-help" className="kcq-help">Optional but recommended for communication</p>
          </div>
          <div className="kcq-field">
            <label htmlFor="pax-phone" className="kcq-field-label">
              Phone <span className="pax-req" aria-hidden="true">*</span>
            </label>
            <input
              id="pax-phone"
              type="tel"
              className="kcq-input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter contact number"
              required
            />
          </div>
        </div>

        <div className="kcq-field pax-form-count">
          <label htmlFor="pax-bookings" className="kcq-field-label">Initial booking count</label>
          <input
            id="pax-bookings"
            type="number"
            className="kcq-input"
            value={totalBookings}
            onChange={(e) => setTotalBookings(parseInt(e.target.value) || 0)}
            min="0"
            placeholder="Enter initial booking count"
            aria-describedby="pax-bookings-help"
          />
          <p id="pax-bookings-help" className="kcq-help">Usually 0 for new passengers</p>
        </div>

        <div className="pax-form-actions">
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/passenger')}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <LuLoader2 size={16} {...ICON} className="kcq-spinner" />
                Adding passenger…
              </>
            ) : (
              <>
                <LuUserPlus size={16} {...ICON} />
                Add passenger
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}

export default AddPassenger;
