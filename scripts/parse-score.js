let response = $input.item.json.text || $input.item.json.output || "{}";
response = response.replace(/```json/g, '').replace(/```/g, '').trim();
const parsed = JSON.parse(response);

return {
  ...$input.item.json,
  fit_score: Number(parsed.fit_score || 0),
  verdict: parsed.verdict || "REJECT",
  matched_skills: parsed.matched_skills || [],
  gaps: parsed.gaps || [],
  summary: parsed.summary || ""
};
