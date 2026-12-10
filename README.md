# CSV Arabic Clinic

![CSV Arabic Clinic logo](logo.png)

Repair Arabic CSV encoding and export an Excel-friendly UTF-8 file directly in your browser.

**[Open the app](https://iaymaan.github.io/csv-arabic-clinic/)** · [Report an issue](https://github.com/iAymaan/csv-arabic-clinic/issues/new)

## Usage

1. Choose or drop a CSV or TSV file up to 10 MiB, or load the built-in Arabic sample.
2. Check the preview and adjust the source encoding or column delimiter if needed.
3. Download the UTF-8 CSV with a byte-order mark. If Excel opens the entire row in one column, use **Data → From Text/CSV** and select the matching delimiter.

Automatic detection accepts valid UTF-8 and UTF-16 with a byte-order mark. For ambiguous inputs, select the source encoding or delimiter manually and review the preview before exporting. This includes legacy encodings such as Windows-1256 and UTF-16 without a byte-order mark.

The optional Arabic text repair handles recoverable sequences such as `Ø§Ù…` created when UTF-8 Arabic bytes were misread as Windows-1252 or Latin-1. Review the preview before exporting. Characters previously replaced with question marks or replacement characters cannot be recovered.

The formula-protection option is on by default and prefixes potential formulas with an apostrophe to export them as text. Disable it only when you intend to preserve the original cell values and trust the file. File contents are processed locally in the browser. The app has no server-side processing or third-party scripts.

## بالعربي

افتح الأداة، واختر ملف CSV أو جرّب المثال المدمج. لو الحروف أو الأعمدة ظهرت بشكل غير صحيح، غيّر الترميز أو الفاصل من القوائم. بعد مراجعة المعاينة، حمّل نسخة بترميز UTF-8 BOM. تظل محتويات ملفك داخل المتصفح.

## Development

Serve the project folder with `python3 -m http.server 3000` and open `http://localhost:3000`. Run the automated tests with Node.js 22 or later using `node --test`. No dependencies or build step are required.

Bug reports and pull requests are welcome. Use synthetic data when sharing CSV examples. Licensed under [MIT](LICENSE).
