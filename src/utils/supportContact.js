/*
 * KCQ's contact details for the Need Help page. They come from the same place as the
 * passenger website (Django admin → Contact info), so they only need changing there.
 */
import { API_BASE_URL } from '../config';

// Turns the API's contact block into the rows the page shows. Blank values are left out.
export function contactRows(contact) {
  if (!contact) return [];
  const phones = [contact.hotline, contact.mobile].filter(Boolean).join(' · ');
  return [
    { kind: 'email', label: 'Email', value: contact.email },
    { kind: 'phone', label: 'Phone', value: phones },
    { kind: 'address', label: 'Address', value: contact.office_address },
    { kind: 'hours', label: 'Hours', value: contact.weekday_hours },
  ].filter((row) => row.value);
}

export async function loadSupportContact() {
  const response = await fetch(`${API_BASE_URL}/api/public/site/`);
  if (!response.ok) throw new Error(`Contact info request failed (${response.status})`);
  const data = await response.json();
  return data.contact || null;
}
