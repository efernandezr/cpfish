// Cases shared by the rule's test and the page test (tests/ui/index-language.test.js).
export const CASES = [
  { name: 'the address beats storage and the browser', search: '?lang=es', stored: 'pt-BR', browser: ['en'], expected: 'es' },
  { name: 'an unknown address language is ignored', search: '?lang=xx', stored: null, browser: ['en'], expected: 'en' },
  { name: 'storage beats the browser', search: '', stored: 'pt-BR', browser: ['es-MX'], expected: 'pt-BR' },
  { name: 'a garbage stored value is ignored', search: '', stored: 'garbage', browser: ['es'], expected: 'es' },
  { name: 'the first matching browser language wins', search: '', stored: null, browser: ['zh-CN', 'pt-PT', 'es'], expected: 'pt-BR' },
  { name: 'a regional Spanish maps to es', search: '', stored: null, browser: ['es-419'], expected: 'es' },
  { name: 'case does not matter', search: '', stored: null, browser: ['EN-gb'], expected: 'en' },
  { name: 'nothing at all gives English', search: '', stored: null, browser: [], expected: 'en' },
  { name: 'a bare flag next to lang', search: '?debug&lang=pt-BR', stored: 'es', browser: ['en'], expected: 'pt-BR' },
];
