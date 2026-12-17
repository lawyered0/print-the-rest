# Print the Rest

You can scroll through your whole answer on screen. On paper, the last paragraph is missing.

Print the Rest reads the answers saved in a fillable PDF and puts the ones you choose on a separate sheet. Each answer includes its heading and the original page number. Your form stays unchanged.

**[Open Print the Rest](https://print-the-rest.ashley-1451.chatgpt.site)** or **[download the offline app](https://github.com/lawyered0/print-the-rest/releases/latest/download/Print-the-Rest.html)** and open it in a browser. Choose **Try a sample** to see what happens to a refund request when the last paragraph disappears.

## How to use it

1. Drop in the filled PDF while its text boxes are still editable.
2. Review the selection. The app suggests long answers and entries that may be cut off. You can add short answers, remove entries and correct headings.
3. Choose **Download answer sheet** to get a new PDF. For characters outside the built-in font, choose **Print selected** and save as PDF using your browser.

Use the sheet alongside the original. If you are submitting a form, check that the recipient accepts separate pages.

## Privacy and limits

The app processes the PDF on your device. It has no upload endpoint, external scripts, analytics or account requirement. The offline file works without a connection. Review selected text before sharing a sheet.

- Supports standard AcroForm text fields in files up to 30 MB. It skips password fields, file selectors, and widgets marked hidden or nonprinting.
- Flags are estimates. A reader or printer may lay out the text differently. The app reads saved values and uses the form’s field labels when available.
- Scans, flattened copies, encrypted PDFs, XFA, annotations and unsaved text are unsupported. Signatures, checkboxes and formatting stay on the original.

## Development

Use Node.js 22 or later. Run the following from the repository root.

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Open [docs/index.html](docs/index.html) directly in a browser. Edit the files in [src](src) and rebuild before committing. The generated HTML includes [pdf-lib](https://github.com/Hopding/pdf-lib) and license notices.

If you report an issue, describe the problem with invented text. Please keep completed forms and personal information out of public issues.

[MIT license](LICENSE)
