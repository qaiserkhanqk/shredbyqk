// Cities for the "Your city" list, by the country chosen at sign-up (profile.shopsIn: pk, ae, gulf, uk, na, other).
// QK, 2026-11-30: "the country I choose only shows the cities of that country, and show the majority of them."
// Pakistan: the largest cities by the 2023 census, plus the main ones in AJK and Gilgit-Baltistan.
export const CITIES_BY = Object.freeze({
  pk: ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Hyderabad', 'Quetta', 'Gujranwala', 'Sialkot',
    'Bahawalpur', 'Sargodha', 'Sukkur', 'Larkana', 'Sheikhupura', 'Rahim Yar Khan', 'Jhang', 'Dera Ghazi Khan', 'Gujrat', 'Sahiwal',
    'Wah Cantt', 'Mardan', 'Kasur', 'Okara', 'Mingora (Swat)', 'Nawabshah', 'Chiniot', 'Kotri', 'Kamoke', 'Hafizabad', 'Sadiqabad',
    'Mirpur Khas', 'Burewala', 'Kohat', 'Khanewal', 'Dera Ismail Khan', 'Abbottabad', 'Mansehra', 'Jhelum', 'Chakwal', 'Attock',
    'Mandi Bahauddin', 'Muzaffargarh', 'Vehari', 'Bannu', 'Nowshera', 'Swabi', 'Charsadda', 'Taxila', 'Murree', 'Muzaffarabad',
    'Mirpur (AJK)', 'Gilgit', 'Skardu', 'Turbat', 'Gwadar', 'Khuzdar'],
  ae: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Al Ain', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain', 'Khor Fakkan', 'Kalba',
    'Dibba', 'Madinat Zayed', 'Ruwais'],
  gulf: ['Riyadh', 'Jeddah', 'Makkah', 'Madinah', 'Dammam', 'Al Khobar', 'Dhahran', 'Taif', 'Tabuk', 'Abha', 'Buraidah', 'Jubail',
    'Doha', 'Al Wakrah', 'Al Rayyan', 'Kuwait City', 'Manama', 'Muscat', 'Salalah', 'Sohar'],
  uk: ['London', 'Birmingham', 'Manchester', 'Bradford', 'Leeds', 'Leicester', 'Luton', 'Glasgow', 'Sheffield', 'Liverpool', 'Bristol',
    'Nottingham', 'Coventry', 'Slough', 'Blackburn', 'Oldham', 'Edinburgh', 'Cardiff', 'Dublin', 'Paris', 'Berlin', 'Amsterdam',
    'Brussels', 'Oslo', 'Stockholm', 'Copenhagen', 'Barcelona', 'Madrid', 'Milan', 'Rome'],
  na: ['Toronto', 'Mississauga', 'Brampton', 'Vancouver', 'Calgary', 'Edmonton', 'Montreal', 'Ottawa', 'New York', 'New Jersey',
    'Houston', 'Dallas', 'Chicago', 'Los Angeles', 'San Francisco', 'Washington DC', 'Atlanta', 'Detroit', 'Boston', 'Seattle'],
});
const GROUP = { pk: 'Pakistan', ae: 'UAE', gulf: 'Saudi Arabia and the Gulf', uk: 'UK and Europe', na: 'USA and Canada' };

/** The <option>s for a country; "other" (or unknown) lists every region in groups. The saved city is always kept. */
export function cityOptions(where, saved = '') {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const opt = c => `<option${c === saved ? ' selected' : ''}>${esc(c)}</option>`;
  const list = CITIES_BY[where];
  const known = list || Object.values(CITIES_BY).flat();
  const keep = saved && !known.includes(saved) ? `<option selected>${esc(saved)}</option>` : '';
  const body = list ? list.map(opt).join('') : Object.entries(CITIES_BY).map(([k, cs]) => `<optgroup label="${esc(GROUP[k])}">${cs.map(opt).join('')}</optgroup>`).join('');
  return `<option value=""${saved ? '' : ' selected'}>Not set</option>${keep}${body}`;
}
