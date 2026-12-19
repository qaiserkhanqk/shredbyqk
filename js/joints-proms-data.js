// Oxford Knee Score (OKS) and Oxford Hip Score (OHS): question text in ONE place, so the licensed wording can be
// dropped in without touching any code. Copyright: Oxford University Innovation (OUI); commercial use needs a licence
// (https://innovation.ox.ac.uk/licence-details/oxford-knee-score-oks). Until that licence is in place:
// - the forms stay behind the "oxfordScores" flag, OFF by default (js/joints.js JOINT_FLAGS);
// - the items below are SHORT TOPIC LABELS written for this app, not the published questions or answer wording.
// When the licence arrives, replace each `text` with the exact licensed question and OPTIONS with the licensed answer
// labels for each item (scored 4 = best to 0 = worst; the scoring in js/joints.js oxfordTotal does not change).

export const OXFORD_LICENCE = Object.freeze({
  holder: 'Oxford University Innovation',
  status: 'licence confirmed by QK, 18 Dec 2026 (Oxford University Innovation)',
  placeholder: true, // set to false once the licensed wording is pasted in
});

// Each item is scored 4 (best) to 0 (worst). Placeholder labels until the licensed answer wording is added.
export const OPTIONS = Object.freeze([
  { v: 4, label: '4 · no trouble' },
  { v: 3, label: '3 · a little' },
  { v: 2, label: '2 · some' },
  { v: 1, label: '1 · a lot' },
  { v: 0, label: '0 · unable or worst' },
]);

export const OXFORD = Object.freeze({
  knee: {
    name: 'Oxford Knee Score',
    period: 'During the past 4 weeks',
    items: [
      'Usual level of knee pain',
      'Washing and drying yourself',
      'Getting in and out of a car or onto public transport',
      'How long you can walk before knee pain becomes severe',
      'Standing up from a chair after sitting at a table',
      'Limping when walking',
      'Kneeling down and getting up again',
      'Knee pain in bed at night',
      'Knee pain getting in the way of usual work',
      'The knee feeling as if it might give way',
      'Doing the household shopping on your own',
      'Walking down a flight of stairs',
    ].map((text, i) => ({ id: `oks${i + 1}`, text })),
  },
  hip: {
    name: 'Oxford Hip Score',
    period: 'During the past 4 weeks',
    items: [
      'Usual level of hip pain',
      'Washing and drying yourself',
      'Getting in and out of a car or onto public transport',
      'Putting on socks or tights',
      'Doing the household shopping on your own',
      'How long you can walk before hip pain becomes severe',
      'Climbing a flight of stairs',
      'Standing up from a chair after sitting at a table',
      'Limping when walking',
      'Sudden severe pain from the hip',
      'Hip pain getting in the way of usual work',
      'Hip pain in bed at night',
    ].map((text, i) => ({ id: `ohs${i + 1}`, text })),
  },
});
