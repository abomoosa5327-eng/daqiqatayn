import { CARDS, SECTIONS, COUNTS } from '../../data.js';
import { makeDealer, json } from '../../lib/core.js';

const dealer = makeDealer(CARDS, SECTIONS, COUNTS);

export async function onRequestGet() {
  return json(dealer.metaPayload(), 200, { 'cache-control': 'public, max-age=300' });
}
