const fs = require('fs');

let fileStr = fs.readFileSync('src/components/OtherDashboards.js', 'utf8');
const startMatch = "  return (\n    <div className=\"min-h-screen bg-slate-50 text-slate-850 font-sans flex flex-col\">\n      <header className=\"sticky top-0 z-20";
const endMatch = "      </main>\n    </div>\n  );\n}";

const startIdx = fileStr.indexOf(startMatch);
const endIdx = fileStr.indexOf(endMatch, startIdx);

if (startIdx === -1 || Math.abs(endIdx - startIdx) > 50000 || endIdx === -1) {
  console.log("Could not find start or end index.");
  process.exit(1);
}

const replacement = fs.readFileSync('replacement.jsx', 'utf8');
fileStr = fileStr.slice(0, startIdx) + replacement + fileStr.slice(endIdx + endMatch.length);
fs.writeFileSync('src/components/OtherDashboards.js', fileStr);
console.log("Patched successfully!");
