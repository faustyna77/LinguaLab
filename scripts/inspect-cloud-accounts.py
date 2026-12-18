"""Read-only deployment discovery; accepts private token files, never token arguments.

No resource creation, inference, subscription changes, or deployment is performed.
Only selected non-secret metadata is printed.
"""
import argparse
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from urllib.parse import quote


def inspect(url, token):
    request = Request(url, headers={"Authorization": "Bearer " + token, "Accept": "application/json"})
    try:
        with urlopen(request, timeout=20) as response:
            raw = response.read(2 * 1024 * 1024 + 1)
            if len(raw) > 2 * 1024 * 1024:
                return {"error": "response-too-large"}
            data = json.loads(raw)
            if not isinstance(data, dict) or data.get("success") is False:
                return {"error": "api-error"}
            return data
    except HTTPError as exc:
        return {"error": "http-error", "status": exc.code}
    except (URLError, TimeoutError, ValueError):
        return {"error": "connection-or-response-error"}


def selected(items, keys):
    return [{k: item.get(k) for k in keys} for item in items if isinstance(item, dict)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for service in ("vercel", "neon", "cloudflare"):
        parser.add_argument(f"--{service}-token-file", type=Path)
    args = parser.parse_args()
    result = {}
    for service in ("vercel", "neon", "cloudflare"):
        path = getattr(args, service+"_token_file")
        if path is None:
            continue
        token = path.read_text().strip()
        if not token or "\n" in token or "\r" in token:
            result[service] = {"error": "invalid-token-file"}
            continue
        if service == "vercel":
            projects = inspect("https://api.vercel.com/v9/projects?limit=100", token)
            teams = inspect("https://api.vercel.com/v2/teams?limit=100", token)
            result[service] = {"projects": selected(projects.get("projects", []),
                ("id", "name", "framework", "rootDirectory", "accountId")),
                "teams": selected(teams.get("teams", []), ("id", "name", "slug")),
                "errors": [v for v in (projects, teams) if "error" in v]}
        elif service == "neon":
            projects = inspect("https://console.neon.tech/api/v2/projects", token)
            result[service] = projects if "error" in projects else {"projects": selected(
                projects.get("projects", []), ("id", "name", "region_id"))}
        else:
            accounts = inspect("https://api.cloudflare.com/client/v4/accounts?per_page=50", token)
            if "error" in accounts or accounts.get("success") is False:
                result[service] = {"error": accounts.get("error", "api-error"), "status": accounts.get("status")}
                continue
            result[service] = {"accounts": []}
            for account in accounts.get("result", [])[:5]:
                account_id = quote(account["id"], safe="")
                prefix = "https://api.cloudflare.com/client/v4/accounts/" + account_id
                subscriptions = inspect(prefix+"/subscriptions", token)
                buckets = inspect(prefix+"/r2/buckets", token)
                plans = [{"status": s.get("state"), "name": (s.get("rate_plan") or {}).get("public_name"),
                          "id": (s.get("rate_plan") or {}).get("id")} for s in subscriptions.get("result", [])]
                result[service]["accounts"].append({"id": account["id"], "name": account.get("name"),
                    "subscriptions": plans, "subscriptions_error": subscriptions.get("error"),
                    "buckets": selected(buckets.get("result", {}).get("buckets", []), ("name",)),
                    "buckets_error": buckets.get("error")})
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
