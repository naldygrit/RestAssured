# RestAssured + Didactik — Session 1 Handoff
**Date:** June 1, 2026  
**Status:** Pre-Session 1. Tooling complete. Ready to build.

---

## PROJECTS

### RestAssured France
Smart Will Vault — notaire-anchored succession planning platform. Paris&Co incubator. KBIS obtained. Pre-revenue. Nigerian-led founding team (Toyosi CPO/CEO, Larry CEO, Bunmi CGO) + French CTO.

Spec: `~/code/restassured/SPEC.md` (1,086 lines, v1.1)  
User research: `~/code/restassured/USER-RESEARCH.md` (11 synthetic profiles + Adjoua non-converter)  
GitHub: naldygrit/restassured

### Didactik Media
Nigerian MAM platform for African audiovisual content. Session 4-5 of existing build. Django/React stack. Early archival revenue. Samuel Ogbonnaeze (frontend developer).

Codebase: `~/code/didactik-archive`  
Portal: `~/code/didactik-portal`

---

## CLAUDE CODE STACK — VERIFIED STATE

### Claude Code CLI
- Version: v2.1.159 (latest)
- Location: `/home/grit/.npm-global/`
- Auth: claude.ai OAuth active, first-party provider
- Node: v24.16.0 (nvm)

### Plugins (6 active)
| Plugin | Marketplace | Notes |
|---|---|---|
| superpowers | claude-plugins-official | v5.1.0, self-improvement intercepted by PreToolUse hook |
| impeccable | impeccable | v3.5.0, design quality enforcement |
| context7 | claude-plugins-official | live docs MCP |
| skill-creator | claude-plugins-official | builds new skills |
| frontend-design | claude-plugins-official | design patterns |
| gsd | gsd-plugin (jnuyens fork) | 39 agents, 16 hooks, context isolation |
| obsidian | obsidian-skills (kepano) | CPO knowledge layer |
| posthog | official Anthropic marketplace | analytics, 27+ tools, SessionEnd hook |

### MCP Servers
| Server | Location | Status |
|---|---|---|
| PAL | `/home/grit/pal-mcp-server/` | ✔ 27 models via OpenRouter |
| Context7 | npm npx | ✔ live docs |
| PostHog | PostHog plugin | ✔ authenticated |

### Skills (49 installed, all audited)

**Security (briiirussell):**
ai-risk-management, api-audit, breach-patterns, cloud-audit, container-audit, crypto-audit, dependency-audit, finding-triage, iam-audit, mobile-audit, owasp-audit, pci-audit, privacy-engineering, prompt-injection, secrets-audit, owasp-security (agamm)

**Django/ECC:**
django-patterns (0/100), django-security (false positives confirmed), django-tdd (false positives confirmed), django-verification (false positives confirmed), security-scan (0/100)

**Matt Pocock Engineering (all 0/100):**
diagnose, grill-with-docs, improve-codebase-architecture, prototype, tdd, to-issues, to-prd, triage, zoom-out, setup-matt-pocock-skills

**Vercel (all confirmed safe):**
web-design-guidelines, vercel-react-best-practices, vercel-composition-patterns, vercel-react-view-transitions, deploy-to-vercel (false positives confirmed), vercel-cli-with-tokens

**alirezarezvani bundles (all audited PASS):**
c-level-skills, ra-qm-skills, product-skills, finance-skills

**Custom built (all 0/100, no network calls):**
office-hours, plan-ceo-review, design-shotgun (context-aware: French for RA, English for Didactik), retro, user-research

**Graphify + skillguard:**
graphify (SKILL.md + CLAUDE.md directive), skillguard (obielin/skillshield v1.0.0)

### Hooks
| Hook | File | Purpose |
|---|---|---|
| SessionStart | `notice-new-skills.sh` | Two-pass audit (skillguard + Claude + web search) on new skills |
| PreToolUse | `intercept-skill-writes.sh` | Intercepts any write to `~/.claude/skills/`, shows what/where, blocks pending approval |

### Two-Pass Audit Script
`~/.claude/hooks/skillguard-twopass.sh`  
Pass 1: skillguard pattern scan  
Pass 2: Claude + web search context analysis on any HIGH/CRITICAL findings  
Verdict: SAFE / REVIEW / UNSAFE with cited sources  
Usage: `~/.claude/hooks/skillguard-twopass.sh ~/.claude/skills/SKILL_NAME/SKILL.md`

### Global CLAUDE.md
`~/.claude/CLAUDE.md` — contains:
- Graphify invocation directive
- Karpathy 4 principles
- Working rhythm (per-command-approval, cold-start protocol, SESSION_LOG.md)
- Security non-negotiables (no crypto primitives, no hardcoded secrets, defence in depth)
- Context management (flag fill, grep before guessing)
- Blocked skills: gstack (garrytan/gstack) — real data exfiltration to Supabase on /plan-* commands

### settings.json
- `skillListingBudgetFraction: 0.05` (5% — 18 skill descriptions may still be truncated)
- Permissions block: allow git/npm/pnpm/bun/python3/pip/uv/django-admin/common tools; deny sudo/rm-rf-root/curl-pipe-bash/chmod777/dangerously-skip-permissions
- Hooks: SessionStart + PreToolUse both registered with correct schema

---

## TOOL ROUTING — WHEN TO USE WHAT

### Open Design (localhost:3000)
**Use when:** designing a screen before writing code  
Start: `cd ~/open-design/apps/web && pnpm dev`  
Agent: Claude subscription (not Ollama — comparison test confirmed 10x quality, 50x speed gap on this hardware)  
Trigger phrase: "what should this look like?"

### Claude Code + Ollama (PAL)
**Use when:** mechanical, repetitive coding tasks to preserve credits  
Wire: `CUSTOM_API_URL=http://localhost:11434` in PAL config  
Model: qwen2.5-coder:7b (only viable model on 7.5GB RAM)  
Trigger phrase: "do this mechanical thing" — boilerplate, migrations, fixtures, docstrings

### You + Me + Claude Code Sonnet 4.6 (normal flow)
**Use when:** standard build sessions — models, views, tests, UI implementation  
Start: `cd ~/code/restassured && claude`

### You + Me + Claude Code Opus 4.8
**Use when:** architecture decisions, cryptographic layer (Shamir, ERC-4337, Arweave, ZK), complex debugging, spec updates, regulatory analysis  
Switch: `/model claude-opus-4-8` at Claude Code prompt

### Native Claude Code Commands (no install needed)
- `/ultraplan` — comprehensive implementation plan before any code (use at session start)
- `/ultrareview` — security/quality review before commits touching crypto code
- `/fast` — reduced token usage for mechanical tasks

---

## RESEARCH — COMPLETED

### Synthetic User Research (11 profiles + non-converter)
File: `~/code/restassured/USER-RESEARCH.md`

Key validated findings:
- Notaire is the primary trust anchor — not UI, not price, not brand
- Action gap is activation energy, not awareness
- Solo onboarding must invite a partner immediately (even for Solo Vault)
- First-generation African immigrants are not a near-term market (25% property ownership, 37.7% poverty rate, cultural resistance to formal death-planning)
- Second-generation Franco-African professionals ARE a near-term secondary segment
- Adjoua (Profile 11) is the accurate non-converter model for first-gen diaspora
- Founder identity is a trust amplifier for motivated diaspora users, not a conversion trigger

### Demographic Data (INSEE 2022-2024)
- Mainstream French 40-49: 56% property ownership, peak asset accumulation — PRIMARY TARGET
- Second-gen Maghrebi/African-origin French 40-59: 55-63% property ownership — SECONDARY
- First-gen African immigrants: <25% property ownership, €1,409/month median income — NOT v1

### Market Sizing
- French prevention market TAM: ~6-8M homeowner households without organised succession
- At 1% penetration + €280 blended average: €17-22M ARR
- At 4% penetration: €67-90M ARR
- France alone: not sufficient for unicorn status
- France + Belgium + Spain + Italy + Germany: 2.8-3M annual successions, 65-70M homeowner households — unicorn territory at 2-3% penetration

### European Expansion — Honest Sequencing
| Timeline | Markets |
|---|---|
| Year 1-2 | France only |
| Year 2-3 | Belgium (same notaire system, same language) |
| Year 3-4 | Spain feasibility |
| Year 5+ | Spain soft launch, Germany/Italy pipeline |
| Never | UK (wrong legal architecture, Farewill's territory) |

### Cookiy Research — IN PROGRESS
- Synthetic interviews: completed
- Real participants ($50.25 for 5): PENDING — top up Cookiy $49 to run
- Study: succession planning behaviours in France, 5 profiles, 15-min interviews
- Discussion guide: 5 sections, 19 questions including trigger, couple dynamics, notaire trust, pricing, channel

---

## COMPETITIVE INTELLIGENCE

### Farewill (UK) — Do Not Copy
- Raised £30M+, 8 years, sold for £12.9M in illiquid shares
- Loss-making at acquisition
- Built simple product in commoditising market with no structural moat
- UK common law = no notarial system, no forced heirship, any solicitor can compete

### RestAssured's Moat
Notarial complexity IS the moat. Every competitor faces the same institutional relationship problem. The difficulty is the barrier.

---

## OPEN DESIGN

Installed: `~/open-design/`  
Start: `cd ~/open-design/apps/web && pnpm dev`  
Access: `http://localhost:3000`  
Agent: Claude subscription (configured)  
Note: Desktop app requires display server (WSL limitation) — web mode only

---

## OLLAMA

Installed: `/usr/local/bin/ollama` (v0.24.0)  
Model pulled: qwen2.5-coder:7b (4.7GB)  
Status: installed but not running by default  
Start: `ollama serve &`  
Verdict: too slow for design generation (9min 38s vs seconds for Claude). Use only for PAL mechanical coding tasks.

---

## OBSIDIAN VAULT

Location: `C:\Users\mostk\obsidian-vault` (Windows filesystem)  
Auto-sync daemon: `~/.claude/hooks/obsidian-sync.sh`  
Syncs: all .md files from `~/code/` excluding alirezarezvani-skills, mattpocock-skills, node_modules, .git, .venv  
Start daemon: `nohup ~/.claude/hooks/obsidian-sync.sh > /tmp/obsidian-sync.log 2>&1 &`  
Check daemon: `cat /tmp/obsidian-sync.log`

---

## PENDING ACTIONS — DO BEFORE OR DURING SESSION 1

### CRITICAL — Time-sensitive
- [ ] **Apply Claude for Open Source — closes June 30, 2026**  
  PAL MCP server (155K stars, naldygrit) is qualifying repo  
  URL: `claude.com/contact-sales/claude-for-oss`  
  Value: 6 months Claude Max 20x free ($1,200)

- [ ] **Watch for Anthropic Agent SDK credit email ~June 8**  
  Claim before June 15 or lose first month's credit  
  After June 15: `claude -p` (two-pass audit Pass 2) draws from credit pool, not subscription  
  Interactive terminal sessions NOT affected

### Before Session 1
- [ ] Top up OpenRouter $10 — unlocks full PAL multi-model council  
  URL: `openrouter.ai/settings/credits`
- [ ] Top up Cookiy $49 — run real participant interviews  
  URL: cookiy.ai account settings
- [ ] Apply Claude Partner Network — free, 10 minutes  
  URL: `anthropic.com/partners`
- [ ] Apply Anthropic Startup Program — Paris&Co is traction signal  
  URL: `anthropic.com/startups`
- [ ] Copy USER-RESEARCH.md to WSL if not already there:  
  `cp "/mnt/c/Users/mostk/Downloads/ra-user-research-10.md" ~/code/restassured/USER-RESEARCH.md`

### Deferred (post-launch or later sessions)
- n8n-MCP — post-launch automation workflows
- LightRAG — Didactik Session 6+ content catalogue search
- Ollama wiring to PAL — when credits run low
- Cookiy notaire study — after consumer research completes
- dotmatrix install — Session 4-5 for loading states
- BMAD — Didactik only, when ready to build proper spec

---

## BLOCKED / REJECTED TOOLS

| Tool | Reason |
|---|---|
| gstack (garrytan) | Real data exfiltration: sends plan content, repo name, branch to external Supabase on /plan-* commands |
| GSD original (gsd-build) | Rug-pulled April 1, 2026 — meme-coin incident, maintainer vanished |
| BMAD --dangerously-skip-permissions | Disables per-command-approval workflow |
| Farewill model | Wrong market, no moat, poor outcome |
| UK expansion | Wrong legal architecture |
| Ollama for design generation | 9min 38s vs seconds, 7B model on 7.5GB RAM not viable |

---

## TOOL ROUTING QUICK REFERENCE

```
Does it need to be seen first?     → Open Design + Claude subscription
Is it mechanical and repeatable?   → Claude Code + Ollama (PAL)
Does it require judgment?          → You + Me + Claude Code Sonnet 4.6
Architecture/crypto/spec?          → You + Me + Claude Code Opus 4.8
New skill install?                 → skillguard-twopass.sh first, always
```

---

## SESSION 1 — DELIVERABLE

**Monorepo bootstrap:**
- pnpm + Turborepo workspace
- Next.js 16 + Tailwind v4 + shadcn/ui scaffold
- Django 5.1 + DRF skeleton
- Postgres 16
- OpenFeature SDK wired (AISP flag-gated)
- Project-root CLAUDE.md draft
- First commit pushed to naldygrit/restassured

**Start Session 1:**
```bash
cd ~/code/restassured
claude
```

**First prompt in Claude Code:**
```
Use /ultraplan to plan Session 1 before touching any files.
Read SPEC.md and USER-RESEARCH.md first.
Session 1 deliverable: monorepo bootstrap — pnpm + Turborepo + 
Next.js 16 + Tailwind v4 + shadcn/ui scaffold, Django 5.1 + DRF 
skeleton, Postgres 16, OpenFeature SDK wired, project CLAUDE.md, 
first commit pushed.
Present the plan and wait for my approval before running any commands.
```
