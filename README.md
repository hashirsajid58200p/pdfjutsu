# selfbarge

Offline forensics for voice calls: dual-channel audio (+ optional event JSONL) → false barge-in, echo/self-barge, stop latency, talk-over, dead air, cancel-delay attribution.

**Status:** scaffold — connect GitHub, then implement via `AGENT_PROMPT.md`.

## One-liner
From call audio, catch when the agent stops for noise, talks over you, or interrupts itself.

## Stack (planned)
Python 3.11+ · CLI · energy VAD · stereo WAV / dual mono · optional JSONL events · zero paid APIs for core
