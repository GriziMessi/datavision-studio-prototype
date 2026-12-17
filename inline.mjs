import { mkdirSync, readFileSync as read, writeFileSync as write } from "node:fs";
let html = read("dist/index.html", "utf8");
const asset = (path) => read("dist" + path, "utf8");
html = html
  .replace(
    /<link [^>]*href="([^"]+css)"[^>]*>/g,
    (_, path) => "<style>" + asset(path) + "</style>",
  )
  .replace(
    /<script [^>]*src="([^"]+js)"[^>]*><\/script>/g,
    (_, path) =>
      '<script type="module">' +
      asset(path).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  );
html = html.replace(
  "<head>",
  `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; font-src data:; form-action 'none'; base-uri 'none'">`,
);
if (!html.includes('<style>') || !html.includes('<script type="module">') || html.includes('/assets/')) throw new Error('Unexpected build assets');
const notices = ['NOTICE.md', 'LICENSE', 'THIRD_PARTY_LICENSES.txt']
  .map(file => read(file, 'utf8')).join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;');
html = html.replace('</body>', () => '<template id="notices"><pre>' + notices + '</pre></template></body>');
mkdirSync('dist/pages' , {recursive: true});
write('dist/pages/index.html', html);
write('dist/datavision-studio.html', html);
