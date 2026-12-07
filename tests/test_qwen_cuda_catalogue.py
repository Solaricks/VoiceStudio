"""Regression guard for the Qwen3-TTS CUDA catalogue entry (issue #20).

The CUDA backend (`services/qwen_cuda.py`, engine id ``qwen3-tts``) shipped
with no catalogue entry at all: the Model Catalogue listed only the two
``mlx-community`` Qwen3-TTS checkpoints (Apple Silicon), so no Linux/CUDA
user could discover or install the 1.7B Base checkpoint from the app — and
the engine's install hint pointed at ``docs/engines/mlx-audio.md``, which
told users to install ``faster-qwen3-tts`` into the shared backend
environment, shadowing the server's torch/transformers stack.

These tests are intentionally **static** (no network, no GPU, no torch):
``services.tts_backend`` imports torch, which the docs-drift CI runner does
not have, so — like ``scripts/check-docs-drift.py`` — the registry hints and
doc map are asserted by parsing ``backend/services/tts_backend.py`` text.
They stop the catalogue from silently dropping the CUDA entry, the licence
record, or the corrected doc link again.
"""
import json
import re
from pathlib import Path

import yaml

_REPO_ROOT = Path(__file__).resolve().parents[1]
_YAML = _REPO_ROOT / "backend" / "config" / "models.yaml"
_LICENSES = _REPO_ROOT / "backend" / "config" / "model_licenses.json"
_FEATURES = _REPO_ROOT / "docs" / "features.yaml"
_TTS_BACKEND = _REPO_ROOT / "backend" / "services" / "tts_backend.py"

REPO_ID = "Qwen/Qwen3-TTS-12Hz-1.7B-Base"
DOC = "docs/engines/qwen3-tts.md"


def _models():
    data = yaml.safe_load(_YAML.read_text(encoding="utf-8"))
    return data["models"]


def _entry():
    entries = [m for m in _models() if m.get("repo_id") == REPO_ID]
    assert len(entries) == 1, f"expected exactly one catalogue entry for {REPO_ID!r}, got {len(entries)}"
    return entries[0]


def _dict_value(source: str, dict_name: str, key: str) -> str:
    """Value of ``"key": "value"`` inside the ``dict_name`` literal in source."""
    start = source.index(f"{dict_name}: dict[str, str] = {{")
    block = source[start:]
    end = block.index("\n}\n")
    match = re.search(rf'"{re.escape(key)}":\s*"((?:[^"\\]|\\.)*)"', block[:end])
    assert match, f"{key!r} not found in {dict_name}"
    return match.group(1)


def test_cuda_catalogue_entry_exists_with_correct_fields():
    entry = _entry()
    assert entry["role"] == "TTS"
    assert entry["engines"] == ["qwen3-tts"]
    assert entry["platforms"] == ["cuda"]
    assert entry["size_gb"] == 3.9
    required = entry.get("required_files") or []
    for name in (
        "config.json",
        "model.safetensors",
        "tokenizer_config.json",
        "vocab.json",
        "merges.txt",
        "speech_tokenizer/config.json",
        "speech_tokenizer/model.safetensors",
        "speech_tokenizer/preprocessor_config.json",
    ):
        assert name in required, f"{REPO_ID} required_files missing {name!r}"
    note = entry.get("note") or ""
    assert "VOICESTUDIO_QWEN_CUDA_MODEL" in note
    assert "transformers==5.15.1" in note
    assert "docs/engines/qwen3-tts.md" in note


def test_cuda_catalogue_entry_has_a_licence_record():
    registry = json.loads(_LICENSES.read_text(encoding="utf-8"))
    records = [r for r in registry["models"] if r.get("id") == REPO_ID]
    assert len(records) == 1, f"expected exactly one licence record for {REPO_ID!r}"
    record = records[0]
    assert record["license"] == "apache-2.0"
    assert record["engines"] == ["qwen3-tts"]
    assert record["configured_at"] == "backend/config/models.yaml"
    assert REPO_ID in record["source_url"]
    assert "fd4b254389122332181a7c3db7f27e918eec64e3" in record["evidence_url"]


def test_engine_doc_link_points_at_the_cuda_page_and_it_exists():
    source = _TTS_BACKEND.read_text(encoding="utf-8")
    assert _dict_value(source, "_ENGINE_DOCS", "qwen3-tts") == DOC
    assert (_REPO_ROOT / DOC).is_file(), f"{DOC} does not exist"


def test_features_inventory_points_at_the_cuda_page():
    data = yaml.safe_load(_FEATURES.read_text(encoding="utf-8"))
    entries = [e for e in data["tts_engines"] if e.get("id") == "qwen3-tts"]
    assert len(entries) == 1, "expected exactly one qwen3-tts entry in docs/features.yaml"
    assert entries[0].get("doc") == DOC
    assert (_REPO_ROOT / DOC).is_file(), f"{DOC} does not exist"


def test_install_hint_warns_against_the_shared_env_install():
    source = _TTS_BACKEND.read_text(encoding="utf-8")
    hint = _dict_value(source, "_INSTALL_HINTS", "qwen3-tts")
    assert "transformers==5.15.1" in hint
    assert "docs/engines/qwen3-tts.md" in hint
    # A plain `pip install faster-qwen3-tts` into the shared env is exactly
    # what broke the server stack in #20; the hint must never present it
    # as a safe one-click step.
    assert "pip install faster-qwen3-tts" not in hint
