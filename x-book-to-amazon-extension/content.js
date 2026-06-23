function toMediumUrl(src) {
  if (src.includes('name=')) {
    return src.replace(/([&?])name=\w+/, '$1name=medium');
  }
  return src.includes('?') ? src + '&name=medium' : src + '?name=medium';
}

function extractTweetImages() {
  const tweets = Array.from(document.querySelectorAll('article[data-testid="tweet"]'));
  const seen = new Set();
  const imageUrls = [];

  for (const tweet of tweets) {
    const imgs = tweet.querySelectorAll('img[src*="twimg.com/media"]');
    for (const img of imgs) {
      const url = toMediumUrl(img.src);
      if (!seen.has(url)) {
        seen.add(url);
        imageUrls.push(url);
      }
    }
    if (imageUrls.length >= 5) break;
  }

  return imageUrls;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'GET_IMAGES') return;

  const imageUrls = extractTweetImages();
  const localeHint =
    document.documentElement.getAttribute('lang') || navigator.language || 'en-US';

  sendResponse({ imageUrls, localeHint });
});
