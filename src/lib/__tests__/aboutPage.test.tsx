import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AboutPage from '../../app/about/page';

test('AboutPage renders Itqan definition, 4 mission pillars, and Start Reciting link to /', () => {
  const html = renderToStaticMarkup(React.createElement(AboutPage));

  assert.match(html, /Itqan/);
  assert.match(html, /إِتْقَان/);
  assert.match(html, /Tarteel/);

  assert.match(html, /Mastery Meets Simplicity/);
  assert.match(html, /Supporting—Never Replacing—Real Teachers/);
  assert.match(html, /Privacy &amp; Respect for Your Recitation/);
  assert.match(html, /Open &amp; Built for Benefit \(Sadaqah Jariyah\)/);

  assert.match(html, /href="\/"/);
  assert.match(html, /Start Reciting/);
});
