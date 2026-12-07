"""Editable voice profile description: create, update, list and clean-up rules."""

import io
import wave

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


def wav_bytes(frames: int = 4000, rate: int = 16000) -> bytes:
    data = io.BytesIO()
    with wave.open(data, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(b"\x01\x00" * frames)
    return data.getvalue()


@pytest.fixture
def client(tmp_path, monkeypatch):
    from api.routers import profiles
    from core import db

    monkeypatch.setattr(profiles, "VOICES_DIR", str(tmp_path / "voices"))
    monkeypatch.setattr(db, "DB_PATH", str(tmp_path / "profiles.db"))
    db.init_db()
    monkeypatch.setattr(profiles.event_bus, "emit", lambda *a: None)
    app = FastAPI()
    app.include_router(profiles.router)
    return TestClient(app, client=("127.0.0.1", 50000))


def create(client, **data):
    response = client.post(
        "/profiles",
        data={"name": "Scarlet", "ref_text": "words", "instruct": "female", **data},
        files={"ref_audio": ("voice.wav", wav_bytes(), "audio/wav")},
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_description_defaults_to_empty(client):
    assert create(client)["description"] in ("", None)


def test_create_stores_a_cleaned_description(client):
    created = create(client, description="  A warm narrator.\x00  ")
    assert created["description"] == "A warm narrator."
    assert client.get("/profiles").json()[0]["description"] == "A warm narrator."


def test_update_round_trip_leaves_style_alone(client):
    created = create(client)
    response = client.put(f"/profiles/{created['id']}", json={"description": "  A warm narrator.  "})
    assert response.status_code == 200, response.text
    assert response.json()["description"] == "A warm narrator."
    assert response.json()["instruct"] == "female"
    assert client.get(f"/profiles/{created['id']}").json()["description"] == "A warm narrator."


def test_update_can_clear_it_and_it_alone_is_a_valid_body(client):
    created = create(client, description="x")
    response = client.put(f"/profiles/{created['id']}", json={"description": ""})
    assert response.status_code == 200, response.text
    assert response.json()["description"] == ""


def test_other_edits_do_not_touch_it(client):
    created = create(client, description="keep me")
    response = client.put(f"/profiles/{created['id']}", json={"name": "Renamed"})
    assert response.json()["description"] == "keep me"


@pytest.mark.parametrize("route", ["create", "update"])
def test_over_long_description_is_truncated_the_same_way(client, route):
    long = "y" * 2500
    if route == "create":
        saved = create(client, description=long)
    else:
        created = create(client)
        saved = client.put(f"/profiles/{created['id']}", json={"description": long}).json()
    assert saved["description"] == "y" * 2000


def test_description_cleaner_treats_non_strings_as_empty():
    from fastapi import Form

    from api.routers.profiles import _clean_description

    assert _clean_description(None) == ""
    assert _clean_description(Form("")) == ""
    assert _clean_description(" ok ") == "ok"


def test_create_profile_called_directly_without_description(tmp_path, monkeypatch):
    """Python callers that omit ``description`` get the FastAPI ``Form`` default
    object; it must mean 'no description', not a crash."""
    import asyncio

    from fastapi import UploadFile

    from api.routers import profiles
    from core import db

    monkeypatch.setattr(profiles, "VOICES_DIR", str(tmp_path / "voices"))
    monkeypatch.setattr(db, "DB_PATH", str(tmp_path / "profiles.db"))
    db.init_db()
    monkeypatch.setattr(profiles.event_bus, "emit", lambda *a: None)
    upload = UploadFile(io.BytesIO(wav_bytes()), filename="voice.wav")
    created = asyncio.run(profiles.create_profile(
        name="Direct", ref_audio=upload, ref_text="words", instruct="",
        language="Auto", seed=None, personality="", kind="clone",
        vd_states=None, design_recipe=None, engine=None, image=None,
    ))
    assert created["description"] in ("", None)
