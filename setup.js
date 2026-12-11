/* Guestbook builder: turns this form into config.js. Runs only in the owner's browser. */
(function () {
  var KEYS = ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];

  // Accepts the snippet exactly as Firebase shows it ("const firebaseConfig = { apiKey: ... }").
  function parseFirebase(text) {
    var out = {};
    KEYS.forEach(function (k) {
      var m = new RegExp(k + '\\s*:\\s*["\']([^"\']+)["\']').exec(text || '');
      if (m) out[k] = m[1];
    });
    return out;
  }
  function showFirebase(fb) {
    var lines = KEYS.filter(function (k) { return fb && fb[k]; }).map(function (k) { return '  ' + k + ': "' + fb[k] + '"'; });
    return lines.length ? 'const firebaseConfig = {\n' + lines.join(',\n') + '\n};' : '';
  }

  BuildKit.start({
    mount: document.getElementById('builder'),
    file: 'config.js',
    varName: 'GUESTBOOK_CONFIG',
    current: window.GUESTBOOK_CONFIG,
    sections: [
      { heading: 'Words on the page', fields: [
        { id: 'title', type: 'text', label: 'Title', max: 60, placeholder: 'e.g. The Rivera Family Guestbook' },
        { id: 'intro', type: 'text', label: 'Line under the title', max: 140 },
        { id: 'button', type: 'text', label: 'Button text', max: 30 },
        { id: 'thanks', type: 'text', label: 'Thank-you message after signing', max: 100 },
        { id: 'symbols', type: 'text', label: 'Symbols visitors can add (up to 12, no spaces)', max: 24, hint: 'For example ✦♥☆. Leave empty to hide the symbol row.' },
        { id: 'verseText', type: 'textarea', label: 'Quote or verse at the bottom (optional)', max: 400 },
        { id: 'verseRef', type: 'text', label: 'Where the quote is from (optional)', max: 60, placeholder: 'e.g. 1 Thessalonians 5:11' },
        { id: 'footer', type: 'text', label: 'Footer line (optional)', max: 120 }
      ] },
      { heading: 'Connect your database', hint: 'Leave this empty to keep demo mode. Paste the firebaseConfig snippet from your Firebase project (steps below).', fields: [
        { id: 'firebase', type: 'textarea', label: 'Firebase web app config', rows: 8, max: 2000, placeholder: 'const firebaseConfig = {\n  apiKey: "...",\n  databaseURL: "https://....firebaseio.com",\n  ...\n};' }
      ] }
    ],
    fromConfig: function (c) {
      var v = Object.assign({}, c);
      v.firebase = showFirebase(c.firebase);
      return v;
    },
    validate: function (v) {
      if (!v.firebase) return '';
      var fb = parseFirebase(v.firebase);
      if (!fb.apiKey) return 'The Firebase config is missing apiKey. Paste the whole snippet.';
      if (!/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/i.test(fb.databaseURL || ''))
        return 'The Firebase config has no databaseURL. Create the Realtime Database first (step 2), then copy the config again.';
      return '';
    },
    toConfig: function (v) {
      var c = { title: v.title, intro: v.intro, button: v.button, thanks: v.thanks, symbols: v.symbols.replace(/\s+/g, ''),
        verseText: v.verseText, verseRef: v.verseRef, footer: v.footer, firebase: v.firebase ? parseFirebase(v.firebase) : {} };
      return c;
    },
    extras: [
      { heading: 'Free database: one-time steps', text:
        '1. Go to console.firebase.google.com, sign in with a Google account and click "Create a project". Any name works.\n' +
        '2. In the left menu: Build > Realtime Database > Create Database. Pick a location near you and "Start in locked mode".\n' +
        '3. Open the Rules tab, replace everything with the rules below, and click Publish.\n' +
        '4. Click the gear (Project settings) > General > Your apps > the </> icon to add a web app. Skip hosting.\n' +
        '5. Copy the firebaseConfig snippet it shows and paste it in the box above.\n' +
        '6. Download config.js, put it in the guestbook folder, and upload the folder again.\n\n' +
        'To remove a message later: Realtime Database > Data > guestbook, hover the message and click the trash icon.' },
      { heading: 'Database rules (paste into the Rules tab)', hint: 'Visitors can add a message but never edit or delete one, and every field is length-checked.',
        text: "{\n  \"rules\": {\n    \".read\": false,\n    \".write\": false,\n    \"guestbook\": {\n      \".read\": true,\n      \".indexOn\": [\"timestamp\"],\n      \"$entry\": {\n        \".write\": \"!data.exists() && newData.exists()\",\n        \".validate\": \"newData.hasChildren(['name', 'message', 'timestamp'])\",\n        \"name\": { \".validate\": \"newData.isString() && newData.val().length > 0 && newData.val().length <= 50\" },\n        \"message\": { \".validate\": \"newData.isString() && newData.val().length > 0 && newData.val().length <= 500\" },\n        \"website\": { \".validate\": \"newData.isString() && newData.val().length <= 200 && (newData.val() === '' || newData.val().beginsWith('https://') || newData.val().beginsWith('http://'))\" },\n        \"timestamp\": { \".validate\": \"newData.isNumber() && newData.val() <= now && newData.val() > now - 600000\" },\n        \"$other\": { \".validate\": false }\n      }\n    }\n  }\n}\n" }
    ]
  });
})();
