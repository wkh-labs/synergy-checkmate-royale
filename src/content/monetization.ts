// Satirical monetization catalogue. ZERO real billing: every "purchase" is a local
// state change with a fake receipt. No payment APIs exist anywhere in this codebase.

export interface StoreItem {
  id: 'starter' | 'whalePack' | 'company' | 'removeAds' | 'fakeAd' | 'execPass';
  name: string;
  price: string;
  value: string;
  desc: string;
  ribbon?: string;
  gems: number;
  fine: string;
}

export const STORE_ITEMS: StoreItem[] = [
  { id: 'starter', name: 'Starter Pack', price: '$0.99', value: '800% VALUE', gems: 1600, ribbon: 'MOST POPULAR', desc: '1,600 Synergy Gems + 1 Pity Point + a sense of belonging.', fine: 'Belonging not legally binding. One-time offer (repeats forever).' },
  { id: 'whalePack', name: 'Whale Pack', price: '$99.99', value: '4,000% VALUE', gems: 16000, ribbon: 'FOR WHALES', desc: '16,000 Gems + 50 Shards + a personalised Whale Concierge notice.', fine: 'You will be contacted by a Whale Relationship Manager. They are a whale.' },
  { id: 'company', name: 'Buy The Entire Company', price: '$9,999.99', value: '∞% VALUE', gems: 99999, ribbon: 'BEST VALUE!!', desc: '99,999 Gems + Golden CEO Hat for your Blue King + full board control (cosmetic).', fine: 'Company includes all liabilities, lawsuits and the frog.' },
  { id: 'execPass', name: 'Executive Battle Pass', price: '$14.99', value: '1,200% VALUE', gems: 0, ribbon: 'SEASON 9.4', desc: 'Unlocks the Executive reward track (all 10 levels).', fine: 'Pass expires at the end of the fiscal season, which never ends.' },
  { id: 'removeAds', name: 'Remove Ads', price: '$4.99', value: '-300% VALUE', gems: 0, desc: 'Removes all ads.*', fine: '*Purchasing Remove Ads increases ad frequency by 300% to thank you for your purchase.' },
  { id: 'fakeAd', name: 'Watch 3s Fake Ad', price: 'FREE', value: '+3 ELIXIR', gems: 0, desc: 'Watch a 3-second advertisement. Receive +3 Elixir in the current match.', fine: 'Ad contents are fictional. Any resemblance to real otters is coincidental.' },
];

export const POPUP_ADS = [
  { title: 'HOT SINGLE OTTERS IN YOUR AREA', body: 'They want to hold hands. Both of them. Right now.', cta: 'MEET OTTERS' },
  { title: 'DOCTORS HATE THIS PAWN', body: 'Local pawn reaches rank 10 with one weird trick (moving forward).', cta: 'LEARN TRICK' },
  { title: 'YOUR WHALE IS 87% UNDERVALUED', body: 'Refinance your whale today at 0.0% APR (Annual Pod Rate).', cta: 'REFINANCE' },
  { title: 'CONGRATULATIONS!!!', body: 'You are the 1,000,000th visitor to this 8x10 grid.', cta: 'CLAIM PRIZE' },
  { title: 'PEACOIN TO THE MOON 🚀', body: 'Our founder is definitely not on a yacht. Invest now.', cta: 'INVEST' },
  { title: 'IS YOUR FROG LONELY?', body: 'Premium Frog Companionship™ from 4.99 Gems/second.', cta: 'SUBSCRIBE' },
  { title: 'ZOMBIES WANT YOUR BRAINZ', body: 'Sell them at market price. BRAINZ is up 2% today.', cta: 'SELL BRAINZ' },
];

export interface BPReward { kind: 'gems' | 'rp' | 'shards' | 'cosmetic' | 'title'; amount: number; label: string; cosmetic?: string }
export interface BPLevel { level: number; free: BPReward; exec: BPReward }

export const BP_XP_PER_LEVEL = 150;
export const BATTLE_PASS: BPLevel[] = [
  { level: 1, free: { kind: 'gems', amount: 160, label: '160 Gems' }, exec: { kind: 'gems', amount: 800, label: '800 Gems' } },
  { level: 2, free: { kind: 'rp', amount: 20, label: '20 RP' }, exec: { kind: 'cosmetic', amount: 1, label: 'Lanyard of Authority', cosmetic: 'lanyard' } },
  { level: 3, free: { kind: 'shards', amount: 10, label: '10 Shards' }, exec: { kind: 'gems', amount: 1600, label: '1,600 Gems' } },
  { level: 4, free: { kind: 'gems', amount: 320, label: '320 Gems' }, exec: { kind: 'rp', amount: 80, label: '80 RP' } },
  { level: 5, free: { kind: 'title', amount: 1, label: 'Title: "Associate"' }, exec: { kind: 'cosmetic', amount: 1, label: 'Golden Tie', cosmetic: 'goldenTie' } },
  { level: 6, free: { kind: 'rp', amount: 40, label: '40 RP' }, exec: { kind: 'shards', amount: 60, label: '60 Shards' } },
  { level: 7, free: { kind: 'gems', amount: 480, label: '480 Gems' }, exec: { kind: 'gems', amount: 3200, label: '3,200 Gems' } },
  { level: 8, free: { kind: 'shards', amount: 20, label: '20 Shards' }, exec: { kind: 'rp', amount: 150, label: '150 RP' } },
  { level: 9, free: { kind: 'gems', amount: 640, label: '640 Gems' }, exec: { kind: 'cosmetic', amount: 1, label: 'Executive Monocle', cosmetic: 'monocle' } },
  { level: 10, free: { kind: 'title', amount: 1, label: 'Title: "Synergist"' }, exec: { kind: 'gems', amount: 16000, label: '16,000 Gems + Title "Chairman"' } },
];

export const DAILY_REWARDS = [1600, 300, 400, 500, 650, 800, 3200];
export const HOURLY_GEMS = 800;
export const PER_SECOND = { gems: 5, rp: 1 };
export const PER_MINUTE_GEMS = 150;
