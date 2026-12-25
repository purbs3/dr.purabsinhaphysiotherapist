import fs from 'fs';
import path from 'path';

function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(field.trim());
      field = '';
    } else if ((char === '\n' || (char === '\r' && next === '\n')) && !inQuotes) {
      if (char === '\r') i++;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field.length || row.length) {
    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] || '';
    });
    return obj;
  });
}

async function fetchPlacesData(placeId, apiKey) {
  const fields = [
    'id',
    'displayName',
    'nationalPhoneNumber',
    'internationalPhoneNumber',
    'rating',
    'userRatingCount',
    'regularOpeningHours',
    'googleMapsUri',
    'reviews',
    'photos'
  ].join(',');

  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
    headers: {
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': fields
    }
  });

  if (!response.ok) {
    throw new Error(`Places API responded with ${response.status}`);
  }
  return response.json();
}

async function fetchGbpOAuthPosts() {
  const { GBP_CLIENT_ID, GBP_CLIENT_SECRET, GBP_REFRESH_TOKEN, GBP_ACCOUNT_ID, GBP_LOCATION_ID } = process.env;
  if (!GBP_CLIENT_ID || !GBP_CLIENT_SECRET || !GBP_REFRESH_TOKEN || !GBP_ACCOUNT_ID || !GBP_LOCATION_ID) {
    return null;
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GBP_CLIENT_ID,
      client_secret: GBP_CLIENT_SECRET,
      refresh_token: GBP_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    })
  });
  if (!tokenRes.ok) return null;
  const tokenJson = await tokenRes.json();
  if (!tokenJson.access_token) return null;

  const postsUrl = `https://mybusiness.googleapis.com/v4/accounts/${GBP_ACCOUNT_ID}/locations/${GBP_LOCATION_ID}/localPosts?pageSize=20`;
  const postsRes = await fetch(postsUrl, {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` }
  });
  if (!postsRes.ok) return null;
  const postsJson = await postsRes.json();
  if (!Array.isArray(postsJson.localPosts)) return null;

  return postsJson.localPosts
    .filter((p) => p.state === 'LIVE')
    .map((p) => {
      const lines = (p.summary || '').split('\n').filter(Boolean);
      const title = p.event?.title || lines[0] || 'Clinic Update';
      const created = p.createTime || new Date().toISOString();
      const dateObj = new Date(created);
      const displayDate = isNaN(dateObj)
        ? created
        : dateObj.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
      return {
        id: p.name || String(Math.random()),
        type: p.topicType || 'STANDARD',
        date: created,
        displayDate,
        title: title.slice(0, 120),
        summary: p.summary || '',
        image: p.media?.[0]?.googleUrl || '',
        ctaLabel: p.topicType === 'OFFER' ? 'Claim Offer on WhatsApp' : 'Book on WhatsApp',
        badge: p.topicType === 'OFFER' ? 'Special Offer' : p.topicType === 'EVENT' ? 'Event' : 'From Google',
        couponCode: p.offer?.couponCode || '',
        terms: p.offer?.termsConditions || '',
        searchUrl: p.searchUrl || '',
        whatsappText: `Namaste Dr. Purab Sinha ji, mujhe "${title.slice(0, 60)}" ke baare mein appointment / jaankari chahiye.`
      };
    });
}

export default async function handler(req, res) {
  try {
    const candidatePaths = [
      path.join(process.cwd(), 'data', 'gbp-data.json'),
      new URL('../data/gbp-data.json', import.meta.url)
    ];
    let seedRaw = null;
    for (const p of candidatePaths) {
      try {
        seedRaw = fs.readFileSync(p, 'utf8');
        if (seedRaw) break;
      } catch (_) {}
    }
    if (!seedRaw) throw new Error('Seed data missing');
    const data = JSON.parse(seedRaw);
    const sourcesUsed = ['seed'];

    const placeId = process.env.GOOGLE_PLACE_ID || data.meta.placeId;
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;

    // 1. Live Google Places API (rating, reviews, hours, phone, photos)
    if (apiKey && placeId) {
      try {
        const place = await fetchPlacesData(placeId, apiKey);
        sourcesUsed.push('google-places-api');

        if (place.displayName?.text) data.business.name = place.displayName.text;
        if (place.nationalPhoneNumber) {
          data.business.phoneDisplay = place.nationalPhoneNumber;
        }
        if (typeof place.rating === 'number') data.business.rating = place.rating;
        if (typeof place.userRatingCount === 'number') data.business.reviewCount = place.userRatingCount;
        if (place.googleMapsUri) data.business.mapsUri = place.googleMapsUri;

        if (Array.isArray(place.regularOpeningHours?.weekdayDescriptions) && place.regularOpeningHours.weekdayDescriptions.length === 7) {
          data.business.hours = place.regularOpeningHours.weekdayDescriptions.map((line) => {
            const [day, ...rest] = line.split(':');
            const time = rest.join(':').trim();
            return {
              day: day.trim(),
              time,
              closed: /closed/i.test(time)
            };
          });
        }

        if (Array.isArray(place.reviews) && place.reviews.length > 0) {
          data.reviews = place.reviews.map((r, idx) => {
            const pubDate = r.publishTime ? new Date(r.publishTime) : null;
            return {
              id: r.name || `live-review-${idx}`,
              author: r.authorAttribution?.displayName || 'Google Reviewer',
              rating: r.rating || 5,
              date: r.publishTime || '',
              displayDate: pubDate && !isNaN(pubDate)
                ? pubDate.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })
                : (r.relativePublishTimeDescription || 'Recent'),
              text: r.text?.text || '',
              reply: '',
              reviewUrl: r.googleMapsUri || data.business.mapsUri
            };
          });
        }

        if (Array.isArray(place.photos) && place.photos.length > 0) {
          const livePhotos = place.photos.slice(0, 8).map((p, idx) => ({
            id: `places-photo-${idx}`,
            url: `/api/photo?name=${encodeURIComponent(p.name)}`,
            caption: `${data.business.name} – Photo ${idx + 1}`,
            category: 'Google Gallery'
          }));
          data.gallery = [...livePhotos, ...data.gallery].slice(0, 10);
        }
      } catch (err) {
        console.error('Places API fallback triggered:', err.message);
      }
    }

    // 2. Live Official GBP OAuth API Posts (optional, once approved)
    try {
      const oauthPosts = await fetchGbpOAuthPosts();
      if (oauthPosts && oauthPosts.length > 0) {
        data.posts = oauthPosts;
        sourcesUsed.push('gbp-oauth-posts');
      }
    } catch (err) {
      console.error('GBP OAuth posts fallback triggered:', err.message);
    }

    // 3. Optional Google Sheet CSV for zero-code Posts updates from phone
    if (!sourcesUsed.includes('gbp-oauth-posts') && process.env.POSTS_SHEET_CSV_URL) {
      try {
        const csvRes = await fetch(process.env.POSTS_SHEET_CSV_URL);
        if (csvRes.ok) {
          const csvText = await csvRes.text();
          const sheetPosts = parseCsv(csvText).filter((r) => r.title && r.summary);
          if (sheetPosts.length > 0) {
            data.posts = sheetPosts;
            sourcesUsed.push('sheet-csv-posts');
          }
        }
      } catch (err) {
        console.error('Sheet CSV fallback triggered:', err.message);
      }
    }

    data.meta.dataSource = sourcesUsed.join('+');
    data.meta.lastSynced = new Date().toISOString();

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: 'Unable to load business profile data' });
  }
}
