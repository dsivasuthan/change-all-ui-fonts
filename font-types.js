// Decides which kind of font (sans, serif or mono) a CSS font-family list describes.

// Fonts whose characters are icons or math layout pieces: replacing them breaks the page.
var KEEP_FONTS = /icon|icomoon|awesome|glyph|symbol|fontello|dingbat|katex|mathjax|mjx/;

var SANS_NAMES = /^(system-ui|ui-sans-serif|ui-rounded|-apple-system|blinkmacsystemfont|segoe ui|arial|helvetica|roboto|inter|verdana|tahoma|trebuchet ms|calibri|ubuntu|cantarell|lato|montserrat|poppins|nunito|raleway|oswald|geist|sf pro|san francisco)(?![a-z])/;
var SERIF_NAMES = /^(times|georgia|garamond|eb garamond|cambria|palatino|book antiqua|baskerville|libre baskerville|merriweather|playfair|lora|charter|bookman|didot|crimson)(?![a-z])/;
var MONO_NAMES = /^(consolas|courier|menlo|monaco|monolisa|cascadia code|fira code|source code|sf mono|hack|inconsolata|lucida console|andale mono)(?![a-z])/;

// '"Fira Code", monospace' -> ['fira code', 'monospace']
// Build tools mangle names ('__Inter_a1b2c3'), so underscores count as spaces.
function parseFamilies(familyList) {
  return (familyList.match(/"[^"]*"|'[^']*'|[^,]+/g) || [])
    .map(function(name) {
      return name.replace(/["']/g, '').replace(/_/g, ' ').trim().toLowerCase();
    })
    .filter(Boolean);
}

// Returns 'sans', 'serif', 'mono', or null when the font should be left alone.
function classifyFamilies(familyList) {
  var families = parseFamilies(familyList);
  if (!families.length || KEEP_FONTS.test(families[0])) return null;

  // The first recognisable entry wins: it is the closest to what the site asked for.
  for (var i = 0; i < families.length; i++) {
    var name = families[i];
    if (/mono(space)?(?![a-z])/.test(name) || MONO_NAMES.test(name)) return 'mono';
    if (/sans(-?serif)?(?![a-z])/.test(name) || SANS_NAMES.test(name)) return 'sans';
    if (/serif(?![a-z])/.test(name) || SERIF_NAMES.test(name)) return 'serif';
  }
  return null;
}
