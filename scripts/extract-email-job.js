const items = $input.all();
const extractedJobs = [];

for (const item of items) {
  const json = item.json;
  const rawHtml = json.html || json.textHtml || json.body || json.snippet || '';

  const linkRegex = /href=["'](https:\/\/[a-z0-9.]*linkedin\.com\/(?:comm\/jobs\/view|jobs\/view)[^"']+)["']/gi;

  let match;
  const foundUrls = new Set();

  while ((match = linkRegex.exec(rawHtml)) !== null) {
    let cleanUrl = match[1]
      .replace(/&amp;/g, '&')
      .split('?')[0];

    cleanUrl = cleanUrl.replace('/comm/jobs/view/', '/jobs/view/');

    if (!foundUrls.has(cleanUrl)) {
      foundUrls.add(cleanUrl);
    }
  }

  if (foundUrls.size === 0) {
    const fallbackMatches = rawHtml.match(/https:\/\/[a-z0-9.]*linkedin\.com\/jobs\/view\/[0-9]+/gi) || [];
    fallbackMatches.forEach(u => foundUrls.add(u));
  }

  const plainText = rawHtml
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();

  const urlArray = Array.from(foundUrls);

  if (urlArray.length > 0) {
    for (const jobUrl of urlArray) {
      extractedJobs.push({
        json: {
          jobTitle: json.subject ? json.subject.replace(/Your job alert for\s*/i, '').trim() : "Forward Deployed Engineer",
          company: "Company via LinkedIn Alert",
          url: jobUrl,
          jdText: plainText.slice(0, 4000),
          source: "LinkedIn Email Digest"
        }
      });
    }
  } else {
    extractedJobs.push({
      json: {
        jobTitle: json.subject || "Job Alert",
        company: "Direct Alert",
        url: "",
        jdText: plainText.slice(0, 3000),
        source: "Email"
      }
    });
  }
}

return extractedJobs;
