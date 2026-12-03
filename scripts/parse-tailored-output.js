let raw = $input.item.json.output || $input.item.json.text || "{}";
raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();

let parsed = {};
try {
  parsed = JSON.parse(raw);
} catch (e) {
  parsed = {
    tailored_summary: raw.slice(0, 300),
    targeted_highlights: ["Review tailored text in sheet"],
    cover_letter: raw
  };
}

return {
  ...$input.item.json,
  tailored_summary: parsed.tailored_summary || "",
  targeted_highlights: parsed.targeted_highlights || [],
  cover_letter: parsed.cover_letter || ""
};
