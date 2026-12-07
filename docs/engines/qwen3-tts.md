# Qwen3-TTS Base (CUDA adapter)

> **Status: catalogued and documented from issue #20's measurements, not from
> a run on real CUDA hardware by the contributor.** The CUDA adapter
> (`services/qwen_cuda.py`, engine id `qwen3-tts`) already existed; this page
> makes it discoverable. The numbers below come from issue #20 and the
> upstream model card. There is no one-click install yet — provisioning is
> manual, and the engine is inert until you provision it.

[Qwen3-TTS-12Hz-1.7B-Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base)
(Qwen) is a 1.7B voice-cloning TTS model.

- **10 languages**: Chinese, English, Japanese, Korean, German, French,
  Russian, Portuguese, Spanish, Italian.
- **Base-only voice cloning from a reference clip and its transcript.** A
  reference clip without a transcript is not enough — generation requires
  both. Output: 24 kHz mono.
- **License:** Apache-2.0 (upstream model card).
- **Hardware: NVIDIA CUDA only.** Download is ~3.9 GB. Issue #20 measured
  peak VRAM ~5.7 GB and RTF ~0.64 on a 1.7B Base clone run, so a 6 GB card
  cannot hold this engine alongside another GPU engine. There is no verified
  CPU, Apple Silicon (MPS) or AMD path, so the engine reports itself
  unavailable, with a reason, on those machines.
- **Out of scope here:** voice design and CustomVoice (issue #21) — the
  VoiceDesign and CustomVoice checkpoints are separate variants this adapter
  does not wire up.

## Manual provisioning

There is no one-click install yet. The weights are the safe part: get
them from the Model Catalogue — install **Qwen3-TTS 1.7B Base** (CUDA) —
or download the checkpoint yourself.

The runtime is the hard part, and this page will not pretend otherwise.
The adapter runs in the backend process, so `faster-qwen3-tts` must be
importable by that process. Installing it pulls its own
torch/transformers/accelerate stack, and the versions it needs
(`transformers==5.15.1`, `accelerate==1.12`) can downgrade the server's
own stack (`transformers` 5.x) and break the rest of the server — that is
the second half of issue #20. The measured run in that issue used
`transformers==5.15.1` because model loading fails on the image's 5.26.0
with `AutoConfig.from_pretrained() got multiple values for keyword
argument '_from_auto'`.

So: provision this engine only on an install you can afford to break, or
accept the downgrade risk on your own backend. A proper fix — running the
engine in its own isolated environment, the way the sidecar engines do —
is follow-up work, not this change. Until then, do not treat a plain
`pip install faster-qwen3-tts` as a safe one-click step.

Then point VoiceStudio at the checkpoint:

- **macOS/Linux:** `export VOICESTUDIO_QWEN_CUDA_MODEL=/path/to/Qwen3-TTS-12Hz-1.7B-Base`
- **Windows (PowerShell):** `[Environment]::SetEnvironmentVariable("VOICESTUDIO_QWEN_CUDA_MODEL","C:\path\to\Qwen3-TTS-12Hz-1.7B-Base","User")`

Restart VoiceStudio and select **Qwen3-TTS Base** in Model Catalogue
(TTS tab → **Use**). Until the checkpoint, the package and CUDA are all
present, the engine reports itself unavailable.

## Inline tags

Measured on the Base adapter (issue #20):

- `[pause]` and `[pause 500ms]` insert silence; `[spell]ABC[/spell]`
  spells the letters.
- `[slow]`, `[fast]` and `[emphasis]` are rejected (HTTP 400 — the adapter
  requires default speed and duration).
- `[laughter]` and `[whispering]` are not rendered as effects — they are
  spoken as words. Unrecognized tags are passed through and spoken, as
  documented in [expressive-speech](../expressive-speech.md).

## If it fails

A missing checkpoint, a missing `faster-qwen3-tts` install or a failed model
load reports a clear error for that request and leaves your previous engine
selectable; pick it again in Model Catalogue or the engine picker. If model
loading fails with
`AutoConfig.from_pretrained() got multiple values for keyword argument '_from_auto'`,
the environment resolved the wrong `transformers` version — issue #20
needed `transformers==5.15.1` there. That downgrade is the risk described
above, not a clean fix.
