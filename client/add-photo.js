const fs = require("fs");
const file = "src/components/Shared.js";
const find = /\n\s*await apiRequest\('\/reports', \{\s*method: 'POST',[\s\S]*?\}\);\s*return report;/;
const put = `
  // Send the report as form data, so the photo can go with it
  const formData = new FormData();
  Object.entries(report).forEach(([key, value]) => {
    if (key !== 'imageUrl' && value !== undefined) formData.append(key, value);
  });
  if (report.imageUrl) {
    const image = await (await fetch(report.imageUrl)).blob();
    formData.append('profile', image, 'photo.' + image.type.split('/')[1]);
  }
  const response = await fetch('http://localhost:5000/reports', {
    method: 'POST',
    body: formData
  });
  const saved = await response.json();
  if (!response.ok) throw new Error(saved.message || 'Request failed');
  return {
    ...report,
    imageUrl: saved.profile ? 'http://localhost:5000/uploads/' + saved.profile : undefined
  };`;
const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
if (!find.test(text)) {
  console.log("Nothing changed. Could not find the report code in " + file);
  process.exit(1);
}
fs.writeFileSync(file, text.replace(find, () => put));
console.log("Photo upload added.");
