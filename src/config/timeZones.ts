export interface TimeZoneOption {
  iana: string;
  label: string;
}

export interface CountryTimeZoneGroup {
  code: string;
  name: string;
  zones: TimeZoneOption[];
}

export const COUNTRY_TIMEZONES: CountryTimeZoneGroup[] = [
  {
    code: 'AU',
    name: 'Australia',
    zones: [
      { iana: 'Australia/Sydney', label: 'Sydney / Melbourne' },
      { iana: 'Australia/Brisbane', label: 'Brisbane' },
      { iana: 'Australia/Adelaide', label: 'Adelaide' },
      { iana: 'Australia/Darwin', label: 'Darwin' },
      { iana: 'Australia/Perth', label: 'Perth' },
    ],
  },
  {
    code: 'BD',
    name: 'Bangladesh',
    zones: [{ iana: 'Asia/Dhaka', label: 'Dhaka' }],
  },
  {
    code: 'BE',
    name: 'Belgium',
    zones: [{ iana: 'Europe/Brussels', label: 'Brussels' }],
  },
  {
    code: 'BR',
    name: 'Brazil',
    zones: [
      { iana: 'America/Sao_Paulo', label: 'São Paulo / Brasília' },
      { iana: 'America/Manaus', label: 'Manaus' },
      { iana: 'America/Fortaleza', label: 'Fortaleza' },
    ],
  },
  {
    code: 'CA',
    name: 'Canada',
    zones: [
      { iana: 'America/Toronto', label: 'Eastern — Toronto' },
      { iana: 'America/Winnipeg', label: 'Central — Winnipeg' },
      { iana: 'America/Edmonton', label: 'Mountain — Edmonton' },
      { iana: 'America/Vancouver', label: 'Pacific — Vancouver' },
      { iana: 'America/Halifax', label: 'Atlantic — Halifax' },
      { iana: 'America/St_Johns', label: "Newfoundland — St. John's" },
    ],
  },
  {
    code: 'CN',
    name: 'China',
    zones: [{ iana: 'Asia/Shanghai', label: 'Beijing / Shanghai' }],
  },
  {
    code: 'DK',
    name: 'Denmark',
    zones: [{ iana: 'Europe/Copenhagen', label: 'Copenhagen' }],
  },
  {
    code: 'EG',
    name: 'Egypt',
    zones: [{ iana: 'Africa/Cairo', label: 'Cairo' }],
  },
  {
    code: 'FI',
    name: 'Finland',
    zones: [{ iana: 'Europe/Helsinki', label: 'Helsinki' }],
  },
  {
    code: 'FR',
    name: 'France',
    zones: [{ iana: 'Europe/Paris', label: 'Paris' }],
  },
  {
    code: 'DE',
    name: 'Germany',
    zones: [{ iana: 'Europe/Berlin', label: 'Berlin' }],
  },
  {
    code: 'GR',
    name: 'Greece',
    zones: [{ iana: 'Europe/Athens', label: 'Athens' }],
  },
  {
    code: 'HK',
    name: 'Hong Kong',
    zones: [{ iana: 'Asia/Hong_Kong', label: 'Hong Kong' }],
  },
  {
    code: 'IN',
    name: 'India',
    zones: [{ iana: 'Asia/Kolkata', label: 'India Standard Time (Mumbai / Delhi)' }],
  },
  {
    code: 'ID',
    name: 'Indonesia',
    zones: [
      { iana: 'Asia/Jakarta', label: 'Western — Jakarta' },
      { iana: 'Asia/Makassar', label: 'Central — Bali / Makassar' },
      { iana: 'Asia/Jayapura', label: 'Eastern — Jayapura' },
    ],
  },
  {
    code: 'IE',
    name: 'Ireland',
    zones: [{ iana: 'Europe/Dublin', label: 'Dublin' }],
  },
  {
    code: 'IL',
    name: 'Israel',
    zones: [{ iana: 'Asia/Jerusalem', label: 'Jerusalem' }],
  },
  {
    code: 'IT',
    name: 'Italy',
    zones: [{ iana: 'Europe/Rome', label: 'Rome' }],
  },
  {
    code: 'JP',
    name: 'Japan',
    zones: [{ iana: 'Asia/Tokyo', label: 'Tokyo' }],
  },
  {
    code: 'KE',
    name: 'Kenya',
    zones: [{ iana: 'Africa/Nairobi', label: 'Nairobi' }],
  },
  {
    code: 'MY',
    name: 'Malaysia',
    zones: [{ iana: 'Asia/Kuala_Lumpur', label: 'Kuala Lumpur' }],
  },
  {
    code: 'MV',
    name: 'Maldives',
    zones: [{ iana: 'Indian/Maldives', label: 'Malé' }],
  },
  {
    code: 'MX',
    name: 'Mexico',
    zones: [
      { iana: 'America/Mexico_City', label: 'Mexico City' },
      { iana: 'America/Cancun', label: 'Cancún' },
      { iana: 'America/Tijuana', label: 'Tijuana' },
    ],
  },
  {
    code: 'NP',
    name: 'Nepal',
    zones: [{ iana: 'Asia/Kathmandu', label: 'Kathmandu' }],
  },
  {
    code: 'NL',
    name: 'Netherlands',
    zones: [{ iana: 'Europe/Amsterdam', label: 'Amsterdam' }],
  },
  {
    code: 'NZ',
    name: 'New Zealand',
    zones: [{ iana: 'Pacific/Auckland', label: 'Auckland / Wellington' }],
  },
  {
    code: 'NG',
    name: 'Nigeria',
    zones: [{ iana: 'Africa/Lagos', label: 'Lagos' }],
  },
  {
    code: 'NO',
    name: 'Norway',
    zones: [{ iana: 'Europe/Oslo', label: 'Oslo' }],
  },
  {
    code: 'PK',
    name: 'Pakistan',
    zones: [{ iana: 'Asia/Karachi', label: 'Karachi / Islamabad' }],
  },
  {
    code: 'PH',
    name: 'Philippines',
    zones: [{ iana: 'Asia/Manila', label: 'Manila' }],
  },
  {
    code: 'PL',
    name: 'Poland',
    zones: [{ iana: 'Europe/Warsaw', label: 'Warsaw' }],
  },
  {
    code: 'PT',
    name: 'Portugal',
    zones: [{ iana: 'Europe/Lisbon', label: 'Lisbon' }],
  },
  {
    code: 'QA',
    name: 'Qatar',
    zones: [{ iana: 'Asia/Qatar', label: 'Doha' }],
  },
  {
    code: 'RU',
    name: 'Russia',
    zones: [
      { iana: 'Europe/Moscow', label: 'Moscow' },
      { iana: 'Asia/Yekaterinburg', label: 'Yekaterinburg' },
      { iana: 'Asia/Novosibirsk', label: 'Novosibirsk' },
      { iana: 'Asia/Vladivostok', label: 'Vladivostok' },
    ],
  },
  {
    code: 'SA',
    name: 'Saudi Arabia',
    zones: [{ iana: 'Asia/Riyadh', label: 'Riyadh' }],
  },
  {
    code: 'SG',
    name: 'Singapore',
    zones: [{ iana: 'Asia/Singapore', label: 'Singapore' }],
  },
  {
    code: 'ZA',
    name: 'South Africa',
    zones: [{ iana: 'Africa/Johannesburg', label: 'Johannesburg' }],
  },
  {
    code: 'KR',
    name: 'South Korea',
    zones: [{ iana: 'Asia/Seoul', label: 'Seoul' }],
  },
  {
    code: 'ES',
    name: 'Spain',
    zones: [{ iana: 'Europe/Madrid', label: 'Madrid' }],
  },
  {
    code: 'LK',
    name: 'Sri Lanka',
    zones: [{ iana: 'Asia/Colombo', label: 'Colombo (Sri Lanka Standard Time)' }],
  },
  {
    code: 'SE',
    name: 'Sweden',
    zones: [{ iana: 'Europe/Stockholm', label: 'Stockholm' }],
  },
  {
    code: 'CH',
    name: 'Switzerland',
    zones: [{ iana: 'Europe/Zurich', label: 'Zurich' }],
  },
  {
    code: 'TW',
    name: 'Taiwan',
    zones: [{ iana: 'Asia/Taipei', label: 'Taipei' }],
  },
  {
    code: 'TH',
    name: 'Thailand',
    zones: [{ iana: 'Asia/Bangkok', label: 'Bangkok' }],
  },
  {
    code: 'TR',
    name: 'Turkey',
    zones: [{ iana: 'Europe/Istanbul', label: 'Istanbul' }],
  },
  {
    code: 'UA',
    name: 'Ukraine',
    zones: [{ iana: 'Europe/Kyiv', label: 'Kyiv' }],
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    zones: [{ iana: 'Asia/Dubai', label: 'Dubai / Abu Dhabi' }],
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    zones: [{ iana: 'Europe/London', label: 'London' }],
  },
  {
    code: 'US',
    name: 'United States',
    zones: [
      { iana: 'America/New_York', label: 'Eastern — New York' },
      { iana: 'America/Chicago', label: 'Central — Chicago' },
      { iana: 'America/Denver', label: 'Mountain — Denver' },
      { iana: 'America/Los_Angeles', label: 'Pacific — Los Angeles' },
      { iana: 'America/Anchorage', label: 'Alaska — Anchorage' },
      { iana: 'Pacific/Honolulu', label: 'Hawaii — Honolulu' },
    ],
  },
  {
    code: 'VN',
    name: 'Vietnam',
    zones: [{ iana: 'Asia/Ho_Chi_Minh', label: 'Ho Chi Minh City / Hanoi' }],
  },
  {
    code: 'UTC',
    name: 'UTC (Universal Time)',
    zones: [{ iana: 'UTC', label: 'Coordinated Universal Time' }],
  },
];

export function getUtcOffsetLabel(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    if (!tzPart) return '';
    return tzPart === 'GMT' ? 'UTC+0' : tzPart.replace('GMT', 'UTC');
  } catch {
    return '';
  }
}

export function getSystemTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
