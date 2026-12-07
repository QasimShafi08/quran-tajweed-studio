import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AboutPage from '../../app/about/page';
import LegalPage from '../../app/legal/page';
import { SupportItqanModal } from '../../components/about/SupportItqanModal';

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
  assert.match(html, /href="\/legal"/);
  assert.match(html, /Methodology &amp; Adab al-Quran/);
});

test('LegalPage renders Sharia/Adab Methodology, Microphone Privacy Policy, Attributions, and Terms', () => {
  const html = renderToStaticMarkup(React.createElement(LegalPage));

  assert.match(html, /Sharia &amp; Adab al-Quran Methodology/);
  assert.match(html, /Hafs &#x27;an &#x27;Asim|Hafs 'an 'Asim/);
  assert.match(html, /Privacy &amp; Microphone Audio Policy/);
  assert.match(html, /Live Khutbah &amp; Masjid Etiquette Notice/);
  assert.match(html, /Open-Data &amp; Qari Attributions/);
  assert.match(html, /Quran\.com/);
  assert.match(html, /EveryAyah\.com/);
  assert.match(html, /Terms of Use &amp; Limitation of Liability/);
});

test('SupportItqanModal renders preset links with donateUrl and share fallback without it', () => {
  const withUrl = renderToStaticMarkup(
    React.createElement(SupportItqanModal, {
      open: true,
      onClose: () => {},
      donateUrl: 'https://donate.stripe.com/test_itqan',
      isRestrictedNativeIos: false,
    })
  );
  assert.match(withUrl, /\$5/);
  assert.match(withUrl, /\$15/);
  assert.match(withUrl, /\$50/);
  assert.match(withUrl, /Custom/);
  assert.match(withUrl, /https:\/\/donate\.stripe\.com\/test_itqan/);
  assert.match(withUrl, /rel="noopener noreferrer"/);

  const withoutUrl = renderToStaticMarkup(
    React.createElement(SupportItqanModal, {
      open: true,
      onClose: () => {},
      donateUrl: '',
    })
  );
  assert.match(withoutUrl, /Share Itqan with a Friend/);
  assert.match(withoutUrl, /Star on GitHub/);

  // Restricted native iOS hides external payment links even if donateUrl is set
  const nativeIos = renderToStaticMarkup(
    React.createElement(SupportItqanModal, {
      open: true,
      onClose: () => {},
      donateUrl: 'https://donate.stripe.com/test_itqan',
      isRestrictedNativeIos: true,
    })
  );
  assert.match(nativeIos, /Share Itqan with a Friend/);
  assert.doesNotMatch(nativeIos, /donate\.stripe\.com/);
});
