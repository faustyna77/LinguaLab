import re
from difflib import SequenceMatcher


def words(value: str) -> list[str]:
    return re.findall(r"[^\W_]+(?:['’][^\W_]+)*", value.lower().replace("’", "'"), re.UNICODE)


def score(reference: str, answer: str) -> dict:
    expected, actual = words(reference), words(answer)
    if not expected:
        raise ValueError("Wzorzec musi zawierać słowa")
    n, m = len(expected), len(actual)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        dp[i][0] = i
    for j in range(m + 1):
        dp[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            dp[i][j] = min(dp[i-1][j]+1, dp[i][j-1]+1,
                           dp[i-1][j-1]+(expected[i-1] != actual[j-1]))
    operations = []
    i, j = n, m
    while i or j:
        if i and j and dp[i][j] == dp[i-1][j-1] + (expected[i-1] != actual[j-1]):
            kind = "equal" if expected[i-1] == actual[j-1] else "substitution"
            spelling = kind == "substitution" and SequenceMatcher(None, expected[i-1], actual[j-1]).ratio() >= .65
            operations.append({"type": kind, "expected": expected[i-1], "actual": actual[j-1], "spelling": spelling})
            i, j = i-1, j-1
        elif i and dp[i][j] == dp[i-1][j]+1:
            operations.append({"type": "deletion", "expected": expected[i-1], "actual": "", "spelling": False})
            i -= 1
        else:
            operations.append({"type": "insertion", "expected": "", "actual": actual[j-1], "spelling": False})
            j -= 1
    errors = dp[n][m]
    return {"wer": round(errors / n, 4), "accuracy": round(max(0, 1-errors/n)*100, 2),
            "errors": errors, "reference_words": n, "operations": list(reversed(operations))}
