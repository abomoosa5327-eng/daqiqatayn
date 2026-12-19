import { CARDS, SECTIONS, COUNTS } from '../../data.js';
import { makeDealer } from '../../lib/core.js';
import { makeApi } from '../../lib/api.js';

const dealer = makeDealer(CARDS, SECTIONS, COUNTS);
const api = makeApi(dealer, dealer.metaPayload());

export async function onRequestPost(context) {
  return api.handleRelease(context.request, context.env);
}
