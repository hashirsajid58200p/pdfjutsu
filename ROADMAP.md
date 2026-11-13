# selfbarge — roadmap

## Phase 0 — scaffold
- [ ] GitHub repo connected
- [ ] `pyproject.toml`, CLI entrypoint, MIT license, basic README

## Phase 1 — audio core (MVP)
- [ ] Load stereo WAV or dual mono (caller | agent)
- [ ] Energy VAD with hysteresis
- [ ] Metrics: `did_yield`, `time_to_yield_ms`, `talk_over_ms`, `dead_air_ms`, `false_barge_candidate`
- [ ] CLI: `selfbarge score --stereo call.wav`

## Phase 2 — classification + events
- [ ] Classify: true interrupt | backchannel | echo/self-barge | noise
- [ ] Optional JSONL: `bargein_candidate_at`, `bargein_confirmed_at`, `playback_stopped_at`, `clear_sent_at`
- [ ] Cancel-delay attribution (detect → confirm → audio actually stopped)
- [ ] Fixtures: hard interrupt, mhm, echo-bleed, 8 kHz telephony, cough

## Phase 3 — CI + adapters
- [ ] `selfbarge check --expect ... --fail-on`
- [ ] LiveKit / generic recording adapter notes
- [ ] Compare vs baseline run (regression)

## Phase 4 — polish
- [ ] HTML/Markdown timeline report
- [ ] Demo with sample calls
- [ ] PyPI publish (optional)

## Differentiation vs hotato / barge-in-tests / voicebench
Audio timing **plus** event JSONL cancel-delay · telephony 8 kHz · echo/backchannel as first-class labels · LiveKit/SIP-friendly ingest docs

## Out of scope
Full observability SaaS · LLM judges · vendor lock-in
