const ETSY_API_BASE = "https://openapi.etsy.com/v3/application";

module.exports = async (req, res) => {
  const keyword = (req.query.q || "").trim();

  if (!keyword) {
    res.status(400).json({ error: "Missing query param 'q'" });
    return;
  }

  const apiKey = process.env.ETSY_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "ETSY_API_KEY is not configured" });
    return;
  }

  try {
    const url = `${ETSY_API_BASE}/listings/active?keywords=${encodeURIComponent(
      keyword
    )}&limit=25&sort_on=score`;

    const etsyRes = await fetch(url, {
      headers: { "x-api-key": apiKey },
    });

    if (!etsyRes.ok) {
      const body = await etsyRes.text();
      res.status(502).json({
        error: "Etsy API request failed",
        status: etsyRes.status,
        body,
      });
      return;
    }

    const data = await etsyRes.json();
    const results = data.results || [];

    const prices = results
      .map((r) => (r.price ? r.price.amount / r.price.divisor : null))
      .filter((p) => p !== null);

    prices.sort((a, b) => a - b);
    const priceMin = prices.length ? prices[0] : null;
    const priceMax = prices.length ? prices[prices.length - 1] : null;
    const priceMedian = prices.length
      ? prices[Math.floor(prices.length / 2)]
      : null;

    const favoritesSum = results.reduce(
      (sum, r) => sum + (typeof r.num_favorers === "number" ? r.num_favorers : 0),
      0
    );

    const topListings = results.slice(0, 5).map((r) => ({
      title: r.title,
      price: r.price ? r.price.amount / r.price.divisor : null,
      currency: r.price ? r.price.currency_code : null,
      favorites: r.num_favorers ?? null,
      url: r.url,
    }));

    res.status(200).json({
      keyword,
      totalListings: data.count ?? results.length,
      priceMin,
      priceMedian,
      priceMax,
      favoritesSum,
      topListings,
    });
  } catch (err) {
    res.status(500).json({ error: "Unexpected error", message: String(err) });
  }
};
