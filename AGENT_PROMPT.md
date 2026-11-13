# Agent prompt — implement `selfbarge`

Copy everything below the line into a new Cursor agent chat with this folder as the workspace root.

---

You are implementing **selfbarge**, an open-source Python CLI for voice-call interruption forensics.

## Problem
Production voice agents fail on false barge-in, echo/self-barge, talk-over, and slow stop latency. Dashboards exist; a sharp offline CLI that attributes **detect → confirm → playback stopped** (audio + optional events) is still weak. Build that tool.

## Goals
1. Offline analysis from dual-channel audio — **$0**, no paid APIs for core.
2. CI-friendly checks with exit codes.
3. Beat thin competitors (hotato / barge-in-tests / voicebench) by combining energy metrics **with** optional event JSONL cancel-delay attribution, plus 8 kHz / echo / backchannel labels.
4. Follow `ROADMAP.md`; ship Phase 1–2 as MVP.

## Non-goals
Full observability SaaS, LLM judges, vendor lock-in, cloning LiveKit Cloud.

## MVP requirements
- Package name: `selfbarge`
- Python 3.11+, `pyproject.toml`, `selfbarge` console script
- Inputs: stereo WAV or dual mono (`--caller`, `--agent`); optional `--events events.jsonl`
- Energy VAD with hysteresis; metrics: `did_yield`, `time_to_yield_ms`, `talk_over_ms`, `dead_air_ms`, `post_clear_leak_ms` (if events present)
- Classification labels: `true_interrupt` | `backchannel` | `echo_self_barge` | `noise` (heuristic, documented)
- Bundled fixtures: hard interrupt, mhm, echo-bleed, cough, telephony 8 kHz
- Commands: `selfbarge score ...`, `selfbarge check --expect ... --fail-on ...`
- JSON + Markdown timeline report
- MIT license, pytest, example CI workflow

## Quality bar
- Timing math must be inspectable (no black-box model required for core)
- Document thresholds; make them configurable
- Sample WAVs + sample report for portfolio
- Do not invent paid cloud deps

## Working rules
- Read `README.md` and `ROADMAP.md` first
- Implement in this repo only
- Commit only if the user asks
- After MVP, stop and summarize what to demo next
