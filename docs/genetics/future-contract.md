# Future premium genetics: the contract

Date: 23 Dec 2026. Contract version: `genes-contract-0.1.0-draft`. Rule version: `genes-sandbox-rules-0.1.0`.
Source: QK Female Personalisation Brief, 23 Dec 2026, "Layer 3: future premium genetics".
Code: `js/genes-contract.js`. Tests: `tests/genes-contract.test.mjs`, `tests/genes-isolation.test.mjs`.

**Status: draft. No clinical geneticist, genetic counsellor or lawyer has read this. The tests passing is a software
result. It is not clinical review.**

## In one minute

- This is a written promise about a feature that does **not** exist yet, plus a small test bench for it.
- The test bench uses made-up examples only. It holds no real genetic data.
- It is switched off. A subscription cannot switch it on. A coach cannot switch it on. No setting can.
- Nothing in the app loads it. It is not in the offline shell.
- It did not touch the live Genes row or the private gene note. Those work as before.
- There is one question for you at the end. Please answer it.

## 1. What is hard off

The code has one constant, `ENABLED = false`, and one gate. The gate says no to everyone, every time.

Off in production: collection, storage, processing, recommendations, vendor calls, checkout, import routes and feature
activation.

The gate was tested with every mix of these, plus unknown and malformed values: 3,825 mixes in all. It said no to each one.

| | Tested |
|---|---|
| Subscription tiers | none, free, trial, standard, premium, premium-genetics, family, corporate, lifetime, and unknown ones |
| Roles | client, coach, head-coach, clinician, support, admin, owner, developer, vendor, system, and unknown ones |
| Routes | app screen, direct API, old client, import, file upload, checkout, vendor call, coach flow, deep link, background sync, restore from backup, and unknown ones |

Extra flags such as "paid", "approved" or "force" do nothing. A genetic file sent to the sandbox by mistake is
refused. Nothing from the file is read, kept or echoed back.

An honest limit: this gate guards the **future** feature only. The app has no server routes, checkout or vendor for
genetics today, so there was nothing real to switch off there. The live Genes row is a separate matter. See section 6.

## 2. What reopening needs

All five. None is done. The code lists them as plain data. No code reads the list to switch anything on.

1. Your explicit approval, in writing.
2. Review by a qualified clinical genetics professional.
3. Privacy review and legal review for each country served.
4. Security testing.
5. Independent validation.

A developer would also have to change the code on purpose. Two tests fail if `ENABLED` is ever changed, or if the gate
is ever able to say yes.

## 3. What a future finding must look like

Only one kind of thing is modelled: **one finding, for an adult, already interpreted by a professional.** Never a file.

Each finding must carry all of these, or it is rejected:

| Field | Plain meaning |
|---|---|
| synthetic | Marked as made up. Today nothing else is accepted. |
| subject | An adult, 18 or over. |
| interpretedBy | Who interpreted it: a clinical geneticist, genetic counsellor or clinical scientist. |
| lab | Lab provenance: name, accreditation, country, report number, report date. |
| method | How it was tested, and at least one stated limit of the test. |
| variant | The variant identifier and reference build, where there is one, and whether its meaning is established or uncertain. |
| evidence | Evidence strength: replicated, single study, weak or conflicting. |
| population | Who the evidence was gathered in, and how well it carries over to this person: good, limited, poor or unknown. |
| effect | The expected effect, and how unsure it is. |
| decision | The one decision it could inform, the action, and whether the action is safe. |
| addedBenefit | Whether benefit has been shown beyond a questionnaire and ordinary labs. |
| reviewDate | When it must be looked at again. |
| permission | Its own permission, apart from any other consent. It can be withdrawn. |
| deletion | Deleted on request and when permission is withdrawn. No raw data kept. |

Always rejected:

- Raw DNA or a genotype dump, in a field or pasted into text.
- Family inference.
- Ancestry proxies.
- Embryo or fetal interpretation.
- Carrier screening.
- Reproductive risk.
- Any genetic score of a client. That includes polygenic scores, risk scores, percentiles and talent scores.
- Anyone under 18.
- Anything not marked as made up.
- Any promise to modify genes.
- Any maternity field. Pregnancy, postpartum and feeding decisions never depend on DNA.
- Any field the contract does not name.

## 4. When a finding could change a plan

Even a finding that passes section 3 changes nothing by default. The sandbox proposes a change only when **all** of
these hold:

1. Permission still stands.
2. The evidence is replicated.
3. The variant, if there is one, is of established meaning.
4. The evidence applies well to this person's population.
5. It is relevant to something in this client's plan.
6. The client's own answers do not already decide the matter.
7. Ordinary lab results do not already decide the matter.
8. Benefit has been shown beyond the questionnaire and labs.
9. The action is safe, and is one of the two allowed kinds.
10. The review date has not passed, when a date is given.

A weak association: no change. An uncertain variant: no change. Poor fit to the person's population: no change.
Conflicting evidence: no change.

The only two kinds of action allowed:

- Offer the client a note to take to their own doctor.
- Offer an option the client may decline.

Never, whatever the evidence: a diet from genotype alone, a supplement dose, an exercise talent score, or a medicine
change.

Each answer comes with a trace: the inputs used, the rule version, every check and whether it passed, and the reason
in plain words. The same input always gives the same answer.

The function takes a finding, the client's questionnaire answers, ordinary lab answers and an optional date. It has no
pregnancy, postpartum or feeding input. If one is passed in anyway, it stops and says why.

## 5. The made-up examples

All nine are invented. No real person, lab, variant or result.

| Example | Result | Why |
|---|---|---|
| Dairy comparison | No change | See below. |
| Dairy, strongest claim | No change | The client's own answer still decides. |
| Weak association | No change | The association is weak. |
| Uncertain variant | No change | The variant is of uncertain meaning. |
| Poor fit to population | No change | The evidence applies poorly to this person's population. |
| Conflicting evidence | No change | The evidence conflicts. |
| Labs already decide | No change | Ordinary lab results already decide this. |
| Permission withdrawn | No change | Permission has been withdrawn. |
| Every requirement met | One optional offer | A note for the client's own doctor. The client may decline. Sandbox only: nothing is applied to any plan. |

### The dairy comparison

A client says in the questionnaire: "I prefer meals without dairy." So the plan already offers meals without dairy.

Then a weak genetic claim about dairy arrives. One small study. Not repeated. No benefit shown over simply asking.

Result: no change. The meal choice before is "I prefer meals without dairy". The meal choice after is the same.

The trace gives three reasons:

1. The association is weak.
2. The client's own answer already decides this. The finding adds nothing.
3. No benefit has been shown beyond the questionnaire and labs.

We then ran it again with the strongest claim the contract allows. Still no change. The client's own answer decides.
Asking the client was enough.

## 6. A question for the owner

### The conflict

The brief says: disable genetic collection, storage, processing and recommendations in production, everywhere.

On 23 Dec 2026 you decided the Genes row and the private gene note are live. Your words: "I want to launch it."

We followed your decision. Nothing in the live gene feature was removed, disabled or changed by this work.

### What the live feature does today

These are facts read from the code on 23 Dec 2026.

**What a member sees** (`js/biology.js`, `js/longevity-ui.js`, `js/genes-ui.js`, `index.html`)

- A "Genes" row in Longevity. It opens a guide. It never shows a value and is never the "next step".
- The guide: what a gene report can and cannot tell you, what to ask before buying a test, and home kits. Each line
  has a source.
- For adults only: one private note about a result they already have from a clinic or lab.

**What it collects** (`js/genes.js`)

- Four typed fields: clinic or lab (80 characters), report date, what was tested (120), what you were told (800).
- Three consent boxes must all be ticked before the first save.
- There is no file upload. Text that looks like raw genetic data is refused.

**How it stores it** (`js/genes.js`, `js/owner.js`, `js/backup-photos.js`, `js/coach-context.js`, `js/app.js`)

- On the phone only, in its own small database called `shred_genes`.
- Encrypted (AES-GCM-256). The key cannot be exported. If the phone cannot encrypt, nothing is saved.
- Kept outside the main record. It is not synced, not in backups, not shown to a coach, not sent anywhere.
- "Delete note and withdraw consent" removes the note and destroys the key. "Delete all my data" removes the database.

**What it does with it**

- Nothing. The app does not read the note. It names no variant and gives no score.
- A note changes no training, food, supplement or score. Its weight is 0.

**Its review status** (`docs/clinical-review/genes.md`)

- The guide wording is unsigned. The five safeguards in `js/specialist.js` are all still marked "not done", including
  the review by a genetics professional and the legal check for the UAE and Pakistan.

### Which "disable" items therefore stay open

| The brief says disable | Today | Open? |
|---|---|---|
| Collection | The private note collects a member's own typed words about a gene result. | **Open.** Live by your decision. |
| Storage | The note is stored, encrypted, on the member's phone. | **Open.** Live by your decision. |
| Processing | None. The app does not read the note. | Met. |
| Recommendations | None from the note or the guide. | Met for the Genes row. See the two findings below. |
| Vendor calls | None exist. | Met. |
| Checkout | None exists for genetics. | Met. |
| Import routes | No gene file import. Raw-looking text is refused in the note. | Met for the Genes row. |
| Feature activation | The Genes row is on for every member. Adults can add a note. | **Open.** Live by your decision. |
| "A subscription cannot activate this" | The Genes row does not depend on any subscription. | Not applicable today. |
| Reopening needs five approvals | The live row went live on your approval alone. The other four are not done. | **Open.** |

### Two more things we found and did not change

They are outside the Genes row. They are in files this task was not allowed to edit. Both look out of step with the
brief, and with your own Genes guide.

1. **A sleeping "DNA tendency" reader.** `js/brain-signals.js` can read eight DNA "tendencies", such as caffeine and
   vitamin D, and give them a weight of 30% falling to 10%. `js/brain-rules.js` has two cards for them. One suggests
   having your last coffee before noon. It is asleep: the switch is off, the tick box in "What the brain uses" is greyed
   out, and we found no code that supplies DNA data. But the switch lives in the main record, and the reader will
   accept any function named `getDnaSignals` if one is ever present. The brief says a weak association must produce no
   change. This code should be removed or locked, on your word.
2. **The chat coach still promises a DNA feature.** `js/muhammad-knowledge.js` tells members: "DNA is coming soon",
   that it "will read trait tendencies", and that it "will only set starting defaults". It also calls the Genes tile a
   placeholder, which is no longer true. Your Genes guide says a gene report cannot pick training or diet. These two
   say opposite things to the same member.

There is also a "DNA and specialist reports" fold in Longevity (`js/specialist.js`, `js/lg-ui.js`). It is switched off
by default in `js/lg-flags.js`. When on, it shows made-up sample rows only. Real imports are refused.

### The question

Please choose one. We will not guess.

- **A. Keep it as it is.** The guide and the private note stay live. The brief's "disable collection and storage"
  is set aside for the private note only. We record that as your decision.
- **B. Keep the guide, pause the note.** The guide stays. New notes are paused until a genetics professional and a
  lawyer have signed. Members who already saved a note can still read and delete it.
- **C. Follow the brief in full.** The row and the note are switched off until all five reopening steps are done.

And two smaller ones:

- May we remove or lock the sleeping DNA reader (finding 1)?
- May we correct the chat coach's DNA answers to match the Genes guide (finding 2)?

## 7. How we know it is cut off from the rest

`tests/genes-isolation.test.mjs` reads the source files and follows every import, including the ones loaded on demand.

- Life stage, training guard, cycle care, nutrition conditions, every file in `js/cycle/`, and the new stage resolver,
  life-stage card and stage plan: none of them reaches a gene module, directly or through anything they load.
- None of them reaches the sleeping DNA reader either.
- No app file imports or even names `js/genes-contract.js`. It is not in `sw.js` or `index.html`.
- `js/genes-contract.js` imports nothing and has no network call, no storage and no clock.

One file in the list did not exist when the test last ran: `js/maternal-urgent.js`. The test prints a note and
checks it as soon as it appears.

## 8. What this is not

- Not a feature. Nothing here is shown to a member.
- Not clinical review. Not legal advice.
- Not proof about the live Genes row. That has its own tests and its own unsigned sign-off sheet.
- Not real data. Every example is made up.

## 9. Sign-off

The unsigned sign-off sheet for this contract version is at the end of `docs/clinical-review/genes.md`.
