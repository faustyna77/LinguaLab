import pytest
from lingualab.scoring import score


@pytest.mark.parametrize("reference,answer,errors,accuracy", [
    ("Hello, world!","hello WORLD",0,100), ("one two three","one three",1,66.67),
    ("one two","one two three",1,50), ("one two","one four",1,50),
    ("one two","",2,0), ("one","a b c d",4,0), ("a a b","a b",1,66.67),
    ("Don't worry","don’t worry",0,100),
])
def test_word_error_rate(reference,answer,errors,accuracy):
    result = score(reference,answer)
    assert result["errors"] == errors
    assert result["accuracy"] == accuracy
    assert sum(o["type"] != "equal" for o in result["operations"]) == errors


def test_alignment_and_spelling():
    result = score("We learn English every day", "We lern English today")
    assert any(o["spelling"] for o in result["operations"])
    assert any(o["type"] == "deletion" for o in result["operations"])


def test_empty_reference():
    with pytest.raises(ValueError):
        score("...", "answer")
