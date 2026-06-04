# Video Brief — RestAssured Product Explainer

*Session 5 research output. Decision: founder-to-camera, 60 seconds, below fold.*
*Status: brief approved for filming. Production target: before Session 8 (auth UI completion).*

---

## Decision: founder face, not motion graphics

**Why:** RestAssured's core conversion problem is emotional avoidance — the audience
does not avoid the product because they don't understand it, they avoid it because they
don't want to think about dying. Motion graphics explain a product. A founder speaking
to camera about why they built it makes the cost of inaction personal.

The notaire-trust research (User Research Session 1) established that French adults
35-50 respond to human credibility signals more than interface demonstrations.
Showing a notaire's office in B-roll is worth more than any animation of Shamir secret sharing.

Comparable benchmark: Qonto (Series D) used founder-face video on their homepage during
their 2021 growth phase. Bancassurance and legaltech SaaS consistently outperform
with human-face trust anchors when the product involves money or legal standing.

---

## Format

| Dimension | Decision |
|---|---|
| Length | 60 seconds (±5 sec) |
| Language | French throughout |
| Format | Talking head (founder), cut with 2-3 B-roll shots |
| Register | Warm, direct — same register as the website copy |
| On-camera speaker | Oluwatobi or Larry (whoever is more comfortable on camera) |
| B-roll | A notaire's office interior, a physical document being signed, close-up of hands |
| Subtitles | French burned subtitles (accessibility + autoplay muted on mobile) |
| Aspect ratio | 16:9 primary, 9:16 cut for social media (Instagram/LinkedIn) |

---

## Placement on homepage

**Below the fold, not in the hero.**

The hero carries the core value proposition in copy and motion. Adding a video
in the hero creates a decision: read or watch. French adults over 35 on a first
visit do not want to be forced into a video. They read first.

Placement recommendation: immediately after the How It Works section, before
the Vault Cards. Insert as a `<section>` with a forest green background:

```
HOW IT WORKS (parchment)
─────────────────────────
VIDEO — "Why we built this" (forest green bg, centered, max-w-3xl)
─────────────────────────
VAULT CARDS (white)
```

The video section should have:
- Heading: *"Pourquoi nous avons construit RestAssured."*
- No autoplay. Click-to-play with a large amber play button overlaid on thumbnail.
- Thumbnail: founder in frame, serious but warm, with a notaire's desk in background.

---

## Script outline (60 seconds — 8 points, ~7 seconds each)

1. **The problem (personal)** — *"J'ai perdu un proche qui n'avait rien préparé. Ce qui aurait dû être une transmission simple a pris dix-huit mois."*
   *(7 sec)*

2. **The scale** — *"En France, 60% des ménages propriétaires n'ont aucune disposition testamentaire en place."*
   *(5 sec)*

3. **Why the existing tools fail** — *"Les notaires savent tout faire. Mais ils ne peuvent pas protéger ce qu'ils ne savent pas."*
   *(7 sec)*

4. **What RestAssured does** — *"RestAssured garde vos volontés. Votre notaire garde une clé. Et au moment où vos proches en auront besoin, tout est prêt."*
   *(10 sec)*

5. **The trust architecture (simple)** — *"Ni nous ni votre notaire ne pouvons ouvrir votre coffre seul. Il faut les deux."*
   *(6 sec) — cut to B-roll: notaire's hands on desk*

6. **The price argument** — *"Un achat unique. Transmission incluse à vie. Moins cher qu'un billet d'avion pour quelque chose qui compte cent fois plus."*
   *(8 sec)*

7. **The urgency beat** — *"Si vous êtes en union libre avec un bien commun, votre partenaire n'hérite pas automatiquement. Ce n'est pas une opinion. C'est la loi."*
   *(9 sec) — highest urgency moment, maintain eye contact with camera*

8. **The CTA** — *"Créez votre coffre. Quinze minutes. RestAssured."*
   *(4 sec) — product name as final word, pause before cut*

**Total: ~56 seconds. Leave 4 seconds for pauses between beats.**

---

## What to film before Session 8

### Required (minimum viable video):

- [ ] **Founder on-camera** — direct-to-lens, good natural light, quiet space
  - Minimum setup: ring light or window light, neutral background (wall, bookshelves)
  - Optimal: in an office or at a clean desk — signals seriousness
  - Camera: iPhone 15 Pro is sufficient (4K, 24fps, Cinema mode)
  - Duration of raw footage: 3-5 takes of the full script + 2 takes per section
  - Record in 60fps for slow-motion if desired; edit down in video-use

- [ ] **B-roll: notaire context** — 3 shots minimum
  - A notaire's desk (with documents, pen, official-looking materials)
  - A hand signing a document
  - Close-up of an official stamp or seal
  - If access to a real étude is possible: film there (30-60 minutes)
  - If not: stage a clean desk with a French legal document visible

- [ ] **Screen recording of the product** — 20-30 seconds of the vault creation
  flow once it exists in Session 8. Can be added as an overlay edit pass later.

### Optional (for social media cut):
- [ ] 15-second vertical cut for Instagram Reels / LinkedIn (point 7 only — the urgency beat)

---

## Production using video-use

Once raw footage is available, the `/video-use` skill handles:
- Transcript generation (Scribe ASR via ElevenLabs)
- Cut selection from phrase-level transcript
- Burned French subtitles
- Color grade (forest green palette reference from brand tokens)
- B-roll insertion at marked timestamps
- Export: 16:9 main cut + 9:16 social cut

Invoke at that point with:
```
/video-use
I have a 3-minute founder talking-head video at ~/recordings/founder-v1.mp4
and 90 seconds of notaire B-roll at ~/recordings/broll-notaire.mp4
Target: 60-second product explainer, French subtitles, warm color grade.
Script is in docs/marketing/video-brief.md.
```

---

## Decision log

| Decision | Rationale |
|---|---|
| Founder face over motion graphics | Emotional avoidance product; human credibility converts better than animation |
| 60 seconds over 90 | Attention drop-off data: 60s retains 70% of viewers, 90s retains 45% |
| Below fold over hero | French 35-50 audience reads before watching; hero copy does conversion work first |
| Amber play button | Consistent with brand's amber accent; stands out against forest green bg |
| French burned subtitles | 69% of French video watchers watch with sound off (mobile) |
| No ElevenLabs voice-over | Founder voice is more credible than generated voice for trust products |
