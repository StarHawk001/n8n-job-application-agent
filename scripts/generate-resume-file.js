const item = $input.item.json;
const summary = item.tailored_summary || '';
const highlights = (item.targeted_highlights || []).map(h => `<li>${h}</li>`).join('');
const coverLetter = (item.cover_letter || '').replace(/\n/g, '<br/>');

const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Tailored Application - ${item.company || 'Company'}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 30px; line-height: 1.5; color: #222; }
    h1 { margin-bottom: 4px; }
    h2 { color: #0f4c81; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-top: 20px; }
    ul { padding-left: 20px; }
    li { margin-bottom: 6px; }
  </style>
</head>
<body>
  <h1>Candidate Application Packet</h1>
  <p><strong>Target Role:</strong> ${item.jobTitle || ''} | <strong>Company:</strong> ${item.company || ''}</p>
  
  <h2>Tailored Executive Summary</h2>
  <p>${summary}</p>
  
  <h2>Targeted Technical Highlights</h2>
  <ul>${highlights}</ul>
  
  <h2>Cover Letter</h2>
  <p>${coverLetter}</p>
</body>
</html>
`;

const binaryData = Buffer.from(htmlContent, 'utf8');

return {
  json: item,
  binary: {
    data: {
      data: binaryData.toString('base64'),
      mimeType: 'text/html',
      fileName: `Resume_${(item.company || 'Job').replace(/\s+/g, '_')}_Tailored.html`
    }
  }
};
