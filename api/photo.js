export default async function handler(req, res) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  const photoName = req.query.name;

  if (!apiKey || !photoName || !String(photoName).startsWith('places/')) {
    return res.status(400).json({ error: 'Invalid or unconfigured photo request' });
  }

  try {
    const mediaUrl = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=1200&key=${encodeURIComponent(apiKey)}`;
    const upstream = await fetch(mediaUrl, { redirect: 'follow' });
    if (!upstream.ok) {
      return res.status(upstream.status).send('Photo fetch failed');
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).send(buffer);
  } catch (err) {
    return res.status(500).json({ error: 'Photo proxy error' });
  }
}
