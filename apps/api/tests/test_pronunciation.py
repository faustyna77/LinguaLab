import numpy as np
import pytest
from lingualab import pronunciation as p


def frames(phones):
    """Synthetic posteriors: each phone sounds clearly for two frames, with silence in between."""
    logp = np.full((len(phones) * 4 + 4, 43), np.log(1e-4))
    logp[:, p.BLANK] = np.log(0.99)
    for i, phone in enumerate(phones):
        logp[4 * i + 2:4 * i + 4, p.BLANK] = np.log(1e-3)
        logp[4 * i + 2:4 * i + 4, p.PHONE_ID[phone]] = np.log(0.99)
    return logp


def flagged(phones, spoken, accent="us"):
    return [None if s is None else s > p.THRESHOLD for s, _, _ in p.score_words(frames(phones.split()), spoken, accent)]


def test_correct_sounds_pass_and_a_wrong_sound_is_flagged():
    assert flagged("SH IY TH AO T", ["she", "thought"]) == [False, False]
    assert flagged("SH IY T AO P", ["she", "thought"]) == [False, True]


def test_british_r_dropping_is_accepted_only_for_british():
    assert flagged("K AA", ["car"], "gb") == [False]
    assert len(p.variants("car", "gb")) > len(p.variants("car", "us"))


def test_unknown_words_are_not_judged():
    assert flagged("SH IY K Y UW", ["she", "qzxq"])[1] is None


def test_unreadable_audio_is_reported_as_unavailable():
    with pytest.raises(p.Unavailable):
        p.assess(b"not a wav", ["she"], "us")


def test_words_are_located_in_order_so_they_can_be_replayed():
    times = [(start, end) for _, start, end in p.score_words(frames("SH IY TH AO T".split()), ["she", "thought"], "us")]
    assert times[0][0] < times[0][1] <= times[1][1] and times[0][0] < times[1][0] < times[1][1]


def followed(phones, expected):
    return [(i, bad) for i, bad, _, _ in p.follow(np.vstack([frames(phones.split()), frames([]), frames([]), frames([]), frames([]), frames([])]), expected, "us")]


def test_following_stops_at_the_last_word_read_and_flags_wrong_sounds():
    text = ["she", "thought", "about", "coffee"]
    assert followed("SH IY TH AO T", text) == [(0, False), (1, False)]
    assert followed("SH IY T AO P AH B AW T", text) == [(0, False), (1, True), (2, False)]


def test_following_notices_skipped_words_and_an_unfinished_word():
    text = ["she", "thought", "coffee", "makes", "people", "happy"]
    assert [i for i, _ in followed("SH IY K AA F IY M EY K S", text)] == [0, 2, 3]
    assert [i for i, _ in followed("SH IY TH AO", text)] == [0]


def test_silence_reads_nothing():
    assert p.follow(frames([]), ["she", "thought"], "us") == []
