---
name: "Multi-Agent Research"
description: "Calm, technical editorial light-mode design system for a public multi-agent AI research demo."
---

## Overview

Multi-Agent Research is a public technical demo aimed at recruiters and engineers evaluating the product in roughly 30 seconds. The interface is light, calm, and paper-clean: cool paper ground, crisp white panels, deep ink typography, thin hairline dividers, and a single ultramarine accent used strictly for primary actions and active states.

The aesthetic rejects SaaS hype—no gradients, no glassmorphism, no emoji, no purple-to-blue washes, no all-caps eyebrows, and no arrows on buttons. Structure comes from generous whitespace, left-aligned editorial rhythm (860px max width), and thin 1px dividers rather than nested cards.

## Colors

The palette is mode-invariant light mode, anchored on cool paper (`#F4F5F9`) and pure white (`#FFFFFF`) panels with deep ink (`#161A23`) and muted slate (`#5A6173`) text.

- **Paper & Surface:** Cool paper (`#F4F5F9`) forms the page canvas; white (`#FFFFFF`) is reserved for the raised question panel, access code panel, and input surfaces.
- **Ink & Hairlines:** `#161A23` for primary copy and headings, `#5A6173` for secondary descriptions and metadata, and `#DCDFE8` for 1px hairline borders and dividers.
- **Ultramarine Accent:** `#3347D6` is the sole brand accent, used for primary buttons, active tabs, focus rings, and the live working agent state.
- **Semantic Status:** `#17785C` (success green) marks completed agent stages and verified progress; `#B42318` (error red) marks failed stages and inline error callouts.

```yaml
colors:
  paper: "#F4F5F9"
  surface: "#FFFFFF"
  surface-subtle: "#ECEEF4"
  ink: "#161A23"
  on-surface: "#161A23"
  muted: "#5A6173"
  border: "#DCDFE8"
  primary: "#3347D6"
  on-primary: "#FFFFFF"
  primary-hover: "#2738B8"
  primary-soft: "#EEF0FD"
  success: "#17785C"
  on-success: "#FFFFFF"
  success-soft: "#E7F4EF"
  error: "#B42318"
  on-error: "#FFFFFF"
  error-soft: "#FCECEB"
```

## Typography

Two Google Fonts define the system: **Schibsted Grotesk** for all UI chrome, headings, controls, and metadata, and **Source Serif 4** exclusively for the report title, executive summary, and long-form report body.

- **Sentence case everywhere:** Headings, labels, buttons, tabs, and relay stages use sentence case. Never use uppercase transforms or all-caps eyebrow labels.
- **Tabular numbers:** Timers, counters, stats, and activity log timestamps use `tabular-nums` so numbers align cleanly without jitter.
- **Readable measure:** Long-form report prose sits at 17px with a 1.7 line height (`29px`) and a 68-character measure.

```yaml
typography:
  display-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: "Schibsted Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.025em
  report-title:
    fontFamily: "Source Serif 4"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.02em
  report-title-mobile:
    fontFamily: "Source Serif 4"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.015em
  title-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  report-summary:
    fontFamily: "Source Serif 4"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 30px
    letterSpacing: 0px
  report-body:
    fontFamily: "Source Serif 4"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 29px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Schibsted Grotesk"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The layout is left-aligned within an `860px` maximum content container (`max-w-[860px]`), using generous vertical rhythm and 1px hairline dividers (`#DCDFE8`) instead of heavy card grids.

- **Desktop (1440px):** Left-aligned `860px` column with `32px` horizontal padding inside a spacious cool-paper viewport.
- **Mobile (390px):** Single-column fluid layout with `20px` horizontal padding. The 5-stage horizontal agent relay stacks vertically with a vertical 1px connector line.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Depth is restrained and deliberate:
- **Flat by default:** Panels, tabs, activity logs, and relay nodes sit flat on the paper or white surface, separated by 1px `#DCDFE8` hairlines.
- **Single soft shadow:** Only the primary question box on the Home and Limit Reached screens receives a subtle, diffused shadow (`0 2px 12px rgba(22, 26, 35, 0.06)`).
- **No blur or gradients:** Backdrop blurs, glassmorphism, and decorative gradients are strictly forbidden.

## Shapes

Corner radii are crisp and technical, avoiding overly bubbly pills except for compact example topic chips and circular stage indicators.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 10px
  full: 9999px
```

## Motion & Micro-interaction

Motion is understated and functional. Interactive hover and focus transitions complete in `120ms`. The live working relay stage uses a calm, subtle ultramarine ring pulse; nothing bounces or flashes.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  pulse-ring:
    duration: 1600ms
    delay: 0ms
    timingFunction: ease-in-out
```

## Voice & Content Strategy

- **Tone:** Clear, calm, technical, and direct. Write like an engineer explaining a well-built system to another engineer.
- **Capitalisation:** Sentence case everywhere, including headings, navigation links, button labels, tabs, and status messages.
- **No arrows on buttons:** Action buttons state what they do plainly ("Run research", "Open a finished sample", "Unlock demo", "Markdown", "PDF") without trailing arrows or icons unless semantically required (e.g., checkmarks for completed stages).
- **Error & limit copy:** State what happened, whether the run was counted, and the immediate next step.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Agent Relay** → `@components/agent-relay.html` — `agent-relay-default`
- **Alert** → `@components/alert.html` — `alert-info`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
