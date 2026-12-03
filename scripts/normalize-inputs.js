// TEST CAP: Adjust during testing to control LLM, Drive, Sheets, and WhatsApp usage.
// Set to null or Infinity when ready for uncapped runs.
const MAX_ITEMS = 30;

const allItems = $input.all();
const cappedItems =
  typeof MAX_ITEMS === "number" && MAX_ITEMS > 0
    ? allItems.slice(0, MAX_ITEMS)
    : allItems;

return cappedItems.map((item) => {
  const j = item.json || {};

  const jobTitle =
    j.jobTitle ||
    j.title ||
    j.position ||
    j.job_title ||
    "Unknown Role";

  const company =
    j.company ||
    j.companyName ||
    j.company_name ||
    j.organization ||
    "Unknown Company";

  const url =
    j.url ||
    j.jobUrl ||
    j.link ||
    j.applyUrl ||
    j.job_url ||
    "";

  const jdText =
    j.jdText ||
    j.descriptionText ||
    j.description ||
    j.jobDescription ||
    j.text ||
    "";

  const source =
    j.source ||
    (j.companyName || j.jobUrl || j.descriptionText ? "Apify" : "Email");

  return {
    json: {
      jobTitle: String(jobTitle).trim(),
      company: String(company).trim(),
      url: String(url).trim(),
      jdText: String(jdText).replace(/\s+/g, " ").trim().slice(0, 6000),
      source
    }
  };
});
