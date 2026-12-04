#!/usr/bin/env python3
"""
PortFlow Automatic Synchronization Engine (Python 3.11+ Standard Library Only)

Reads a credential-free PortFlow configuration, discovers public (or authorized)
GitHub repositories with full Link pagination and partial-failure protection,
evaluates deterministic eligibility rules, and idempotently updates:
  1. Portfolio structured projects.json (preserving manual customizations)
  2. GitHub Profile README managed section (<!-- PORTFLOW:START --> .. END)

No tokens are stored in configuration files or frontend code. Credentials are
supplied strictly via environment variables (PORTFLOW_SYNC_TOKEN or GITHUB_TOKEN)
only when --apply is executed after explicit user opt-in.
"""

from __future__ import annotations

import argparse
import base64
from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sys
import time
from typing import Any, Callable
import urllib.error
from urllib.parse import quote, urlparse
import urllib.request

GITHUB_API_ORIGIN = "https://api.github.com"
PORTFLOW_MARKER_START = "<!-- PORTFLOW:START -->"
PORTFLOW_MARKER_END = "<!-- PORTFLOW:END -->"
SCHEMA_VERSION = "1.0.0"

REPO_SLUG_RE = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
USERNAME_RE = re.compile(r"^[A-Za-z0-9_.-]+$")


class PortFlowError(Exception):
    """Base error with safe redacted message."""


class ConfigValidationError(PortFlowError):
    """Raised when portflow.config.json is invalid or missing explicit opt-in."""


class GitHubApiSyncError(PortFlowError):
    """Raised on GitHub REST API, authentication, rate-limit, or network failures."""

    def __init__(
        self,
        message: str,
        *,
        status: int | None = None,
        kind: str = "api_error",
        reset_at_utc: str | None = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.kind = kind
        self.reset_at_utc = reset_at_utc


class MarkerError(PortFlowError):
    """Raised when README markers are malformed, duplicated, reversed, or unapproved."""


def redact_secrets(text: str, *secrets: str | None) -> str:
    """Scrub token literals from logs and error messages."""
    output = str(text)
    for secret in secrets:
        if secret and len(secret) >= 4:
            output = output.replace(secret, "[REDACTED]")
    output = re.sub(r"\b(gh[pousr]_[A-Za-z0-9_]{6,}|github_pat_[A-Za-z0-9_]{6,})\b", "[REDACTED]", output)
    return output


def safe_https_url(raw_url: Any) -> str | None:
    """Allow only valid https:// URLs."""
    if not isinstance(raw_url, str):
        return None
    trimmed = raw_url.strip()
    if not trimmed:
        return None
    parsed = urlparse(trimmed)
    if parsed.scheme.lower() != "https" or not parsed.netloc:
        return None
    return trimmed


def validate_relative_path(raw_path: Any) -> str | None:
    """Validate destination file paths cleanly without path traversal."""
    if not isinstance(raw_path, str):
        return None
    normalized = raw_path.strip().replace("\\", "/")
    if not normalized or normalized.startswith("/") or "//" in normalized:
        return None
    if any(ch in normalized for ch in ("\r", "\n", "\0")):
        return None
    segments = normalized.split("/")
    if any(seg in ("", ".", "..") for seg in segments):
        return None
    return normalized


def validate_branch_name(raw_branch: Any) -> str | None:
    """Validate safe Git branch ref strings."""
    if not isinstance(raw_branch, str):
        return None
    trimmed = raw_branch.strip()
    if not trimmed or trimmed.startswith("/") or trimmed.endswith("/") or ".." in trimmed:
        return None
    if re.search(r"[\s~^:?*\[\\\r\n\0]", trimmed) or trimmed.endswith(".lock"):
        return None
    return trimmed


def validate_config(config: Any) -> dict[str, Any]:
    """Validate configuration structure, destination targets, and safety constraints."""
    if not isinstance(config, dict):
        raise ConfigValidationError("Configuration must be a JSON object.")

    if config.get("schemaVersion") != SCHEMA_VERSION:
        raise ConfigValidationError(f"Unsupported config schemaVersion: {config.get('schemaVersion')!r}")

    username = str(config.get("githubUsername", "")).strip()
    if not username or not USERNAME_RE.match(username):
        raise ConfigValidationError("Invalid or missing githubUsername in configuration.")

    if not isinstance(config.get("explicitOptIn"), bool):
        raise ConfigValidationError("explicitOptIn must be a boolean.")

    archive_policy = config.get("archivePolicy", "preserve")
    if archive_policy not in ("preserve", "prune"):
        raise ConfigValidationError("archivePolicy must be 'preserve' or 'prune'.")

    rules = config.get("rules")
    if not isinstance(rules, dict):
        raise ConfigValidationError("Missing rules configuration object.")

    destinations = config.get("destinations")
    if not isinstance(destinations, dict):
        raise ConfigValidationError("Missing destinations configuration object.")

    portfolio = destinations.get("portfolio")
    readme = destinations.get("readme")
    if not isinstance(portfolio, dict) or not isinstance(readme, dict):
        raise ConfigValidationError("destinations.portfolio and destinations.readme must both be objects.")

    if portfolio.get("enabled"):
        repo_slug = str(portfolio.get("repo", "")).strip()
        if not REPO_SLUG_RE.match(repo_slug):
            raise ConfigValidationError(f"Invalid portfolio destination repo slug: {repo_slug!r}")
        if not validate_branch_name(portfolio.get("branch")):
            raise ConfigValidationError("Invalid portfolio destination branch.")
        if not validate_relative_path(portfolio.get("dataPath")):
            raise ConfigValidationError("Invalid portfolio dataPath (relative safe path required).")

    if readme.get("enabled"):
        readme_slug = str(readme.get("repo", "")).strip()
        if not REPO_SLUG_RE.match(readme_slug):
            raise ConfigValidationError(f"Invalid readme destination repo slug: {readme_slug!r}")
        if not validate_branch_name(readme.get("branch")):
            raise ConfigValidationError("Invalid readme destination branch.")
        layout = readme.get("layout", "compact")
        if layout not in ("compact", "table", "featured"):
            raise ConfigValidationError(f"Unsupported README layout: {layout!r}")
        max_projects = readme.get("maxProjects", 6)
        if not isinstance(max_projects, int) or max_projects < 1 or max_projects > 24:
            raise ConfigValidationError("readme.maxProjects must be an integer between 1 and 24.")

    return config


def normalize_tag_list(items: Any) -> list[str]:
    """Trim and deduplicate technology/topic tags case-insensitively."""
    if isinstance(items, str):
        raw = items.split(",")
    elif isinstance(items, list):
        raw = items
    else:
        return []
    seen: set[str] = set()
    result: list[str] = []
    for item in raw:
        tag = str(item or "").strip()
        if not tag:
            continue
        low = tag.lower()
        if low in seen:
            continue
        seen.add(low)
        result.append(tag)
    return result


def parse_next_link(link_header: str | None) -> str | None:
    """Extract next page URL from GitHub Link header, restricted strictly to api.github.com."""
    if not link_header:
        return None
    for part in link_header.split(","):
        if re.search(r';\s*rel=["\']?next["\']?', part, re.IGNORECASE):
            match = re.search(r"<([^>]+)>", part)
            if match:
                candidate = match.group(1).strip()
                parsed = urlparse(candidate)
                if f"{parsed.scheme}://{parsed.netloc}".lower() == GITHUB_API_ORIGIN:
                    return candidate
    return None


def _format_utc_epoch(epoch_str: str | None) -> str | None:
    if not epoch_str:
        return None
    try:
        epoch = int(epoch_str)
        if epoch <= 0:
            return None
        return datetime.fromtimestamp(epoch, tz=timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    except (ValueError, OSError):
        return None


@dataclass
class HttpResponse:
    status: int
    body: str
    headers: dict[str, str]


TransportFn = Callable[[str, str, dict[str, str], str | None], HttpResponse]


def default_urllib_transport(
    method: str,
    url: str,
    headers: dict[str, str],
    body_json: str | None = None,
) -> HttpResponse:
    data_bytes = body_json.encode("utf-8") if body_json is not None else None
    req = urllib.request.Request(url, data=data_bytes, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            return HttpResponse(status=resp.status, body=raw, headers=resp_headers)
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        resp_headers = {k.lower(): v for k, v in err.headers.items()} if err.headers else {}
        return HttpResponse(status=err.code, body=raw, headers=resp_headers)
    except (urllib.error.URLError, TimeoutError, OSError) as err:
        raise GitHubApiSyncError(f"Network error contacting GitHub: {err}", kind="network") from err


class GitHubRestClient:
    """Minimal standard-library GitHub REST client with retry, pagination, and secret redaction."""

    def __init__(
        self,
        token: str | None = None,
        *,
        transport: TransportFn | None = None,
        max_retries: int = 2,
        sleep_fn: Callable[[float], None] = time.sleep,
    ) -> None:
        self._token = token.strip() if isinstance(token, str) and token.strip() else None
        self._transport = transport or default_urllib_transport
        self._max_retries = max_retries
        self._sleep = sleep_fn

    def request_json(
        self,
        method: str,
        url: str,
        *,
        payload: dict[str, Any] | None = None,
        allow_statuses: tuple[int, ...] = (),
    ) -> tuple[int, Any, dict[str, str]]:
        parsed = urlparse(url)
        if f"{parsed.scheme}://{parsed.netloc}".lower() != GITHUB_API_ORIGIN:
            raise GitHubApiSyncError(f"Refused non-GitHub-API origin: {url}", kind="api_error")

        headers: dict[str, str] = {
            "Accept": "application/vnd.github+json",
            "User-Agent": "PortFlow-Sync/1.0",
            "X-GitHub-Api-Version": "2026-03-10",
        }
        if self._token:
            headers["Authorization"] = f"Bearer {self._token}"
        body_str: str | None = None
        if payload is not None:
            headers["Content-Type"] = "application/json"
            body_str = json.dumps(payload)

        last_err: GitHubApiSyncError | None = None
        for attempt in range(self._max_retries + 1):
            try:
                resp = self._transport(method, url, headers, body_str)
            except GitHubApiSyncError as net_err:
                last_err = net_err
                if attempt < self._max_retries:
                    self._sleep(0.25 * (attempt + 1))
                    continue
                raise GitHubApiSyncError(
                    redact_secrets(str(net_err), self._token),
                    kind=net_err.kind,
                ) from net_err

            if resp.status in (500, 502, 503, 504) and attempt < self._max_retries:
                self._sleep(0.25 * (attempt + 1))
                continue

            parsed_body: Any = None
            if resp.body:
                try:
                    parsed_body = json.loads(resp.body)
                except json.JSONDecodeError:
                    parsed_body = {"raw": resp.body}

            if 200 <= resp.status < 300 or resp.status in allow_statuses:
                return resp.status, parsed_body, resp.headers

            msg = ""
            if isinstance(parsed_body, dict):
                msg = str(parsed_body.get("message", ""))

            if resp.status == 401:
                raise GitHubApiSyncError(
                    "GitHub authentication failed (HTTP 401). Verify your synchronization secret/token.",
                    status=401,
                    kind="auth_error",
                )

            remaining = resp.headers.get("x-ratelimit-remaining")
            if resp.status == 429 or (
                resp.status == 403 and (remaining == "0" or "rate limit" in msg.lower())
            ):
                reset_utc = _format_utc_epoch(resp.headers.get("x-ratelimit-reset"))
                detail = f" (resets at {reset_utc})" if reset_utc else ""
                raise GitHubApiSyncError(
                    f"GitHub API rate limit reached (HTTP {resp.status}){detail}.",
                    status=resp.status,
                    kind="rate_limit",
                    reset_at_utc=reset_utc,
                )

            if resp.status in (409, 422):
                raise GitHubApiSyncError(
                    f"Concurrent modification or validation conflict on GitHub (HTTP {resp.status}): {redact_secrets(msg, self._token)}",
                    status=resp.status,
                    kind="conflict",
                )

            raise GitHubApiSyncError(
                f"GitHub API HTTP {resp.status}: {redact_secrets(msg or resp.body[:200], self._token)}",
                status=resp.status,
                kind="api_error",
            )

        assert last_err is not None
        raise last_err

    def fetch_all_repositories(self, username: str) -> list[dict[str, Any]]:
        """Discover all repositories across pagination pages cleanly; abort completely on partial failure."""
        url: str | None = (
            f"{GITHUB_API_ORIGIN}/users/{quote(username, safe='')}/repos"
            "?per_page=100&sort=updated&type=owner"
        )
        all_repos: list[dict[str, Any]] = []
        seen_ids: set[Any] = set()

        while url:
            _, data, resp_headers = self.request_json("GET", url)
            if not isinstance(data, list):
                raise GitHubApiSyncError(
                    "Unexpected repository list payload from GitHub API; aborting without changes.",
                    kind="api_error",
                )
            for repo in data:
                if not isinstance(repo, dict):
                    continue
                rid = repo.get("id")
                if rid is None or rid in seen_ids:
                    continue
                seen_ids.add(rid)
                all_repos.append(repo)
            url = parse_next_link(resp_headers.get("link"))

        return all_repos

    def get_file(self, repo_slug: str, path: str, branch: str) -> tuple[bool, str | None, str | None]:
        """Read file text and SHA from target repo on branch."""
        encoded_path = "/".join(quote(part, safe="") for part in path.split("/"))
        url = f"{GITHUB_API_ORIGIN}/repos/{repo_slug}/contents/{encoded_path}?ref={quote(branch, safe='')}"
        status, data, _ = self.request_json("GET", url, allow_statuses=(404,))
        if status == 404 or not isinstance(data, dict):
            return False, None, None
        raw_content = data.get("content", "")
        encoding = data.get("encoding", "")
        if encoding == "base64" and isinstance(raw_content, str):
            text = base64.b64decode(raw_content.encode("ascii")).decode("utf-8")
        else:
            text = str(raw_content)
        return True, text, data.get("sha")

    def put_file(
        self,
        repo_slug: str,
        path: str,
        *,
        branch: str,
        content_text: str,
        message: str,
        expected_sha: str | None,
    ) -> None:
        """Write file safely using optimistic SHA concurrency."""
        encoded_path = "/".join(quote(part, safe="") for part in path.split("/"))
        url = f"{GITHUB_API_ORIGIN}/repos/{repo_slug}/contents/{encoded_path}"
        encoded_content = base64.b64encode(content_text.encode("utf-8")).decode("ascii")
        payload: dict[str, Any] = {
            "message": message,
            "content": encoded_content,
            "branch": branch,
        }
        if expected_sha:
            payload["sha"] = expected_sha
        self.request_json("PUT", url, payload=payload)

    def ensure_pr_branch_and_create_pr(
        self,
        repo_slug: str,
        *,
        base_branch: str,
        pr_branch: str,
        path: str,
        content_text: str,
        commit_message: str,
        pr_title: str,
        pr_body: str,
    ) -> dict[str, Any]:
        """Create or update a PR branch with the single configured file and open a PR if needed."""
        _, ref_data, _ = self.request_json(
            "GET", f"{GITHUB_API_ORIGIN}/repos/{repo_slug}/git/ref/heads/{quote(base_branch, safe='')}"
        )
        base_sha = ref_data["object"]["sha"]

        status, _, _ = self.request_json(
            "GET",
            f"{GITHUB_API_ORIGIN}/repos/{repo_slug}/git/ref/heads/{quote(pr_branch, safe='')}",
            allow_statuses=(404,),
        )
        if status == 404:
            self.request_json(
                "POST",
                f"{GITHUB_API_ORIGIN}/repos/{repo_slug}/git/refs",
                payload={"ref": f"refs/heads/{pr_branch}", "sha": base_sha},
            )

        _, _, branch_sha = self.get_file(repo_slug, path, pr_branch)
        self.put_file(
            repo_slug,
            path,
            branch=pr_branch,
            content_text=content_text,
            message=commit_message,
            expected_sha=branch_sha,
        )

        owner = repo_slug.split("/")[0]
        _, existing_prs, _ = self.request_json(
            "GET",
            f"{GITHUB_API_ORIGIN}/repos/{repo_slug}/pulls?state=open&head={quote(owner + ':' + pr_branch, safe=':')}",
        )
        if isinstance(existing_prs, list) and len(existing_prs) > 0:
            return {"prUrl": existing_prs[0].get("html_url"), "created": False}

        _, pr_data, _ = self.request_json(
            "POST",
            f"{GITHUB_API_ORIGIN}/repos/{repo_slug}/pulls",
            payload={
                "title": pr_title,
                "head": pr_branch,
                "base": base_branch,
                "body": pr_body,
            },
        )
        return {"prUrl": pr_data.get("html_url"), "created": True}


def evaluate_repo_eligibility(repo: dict[str, Any], rules: dict[str, Any]) -> tuple[bool, str]:
    """
    Deterministic eligibility precedence:
      1. Explicit exclusion list (name or full_name, case-insensitive) -> EXCLUDE
      2. excludePrivate (default True) -> EXCLUDE
      3. excludeForks (default True) -> EXCLUDE
      4. excludeArchived (default True) -> EXCLUDE
      5. Explicit inclusion list -> INCLUDE
      6. inclusionTopic (default 'portfolio') -> INCLUDE
      7. Otherwise -> EXCLUDE
    """
    name = str(repo.get("name", "")).strip()
    full_name = str(repo.get("full_name", "")).strip()
    candidates = {c.lower() for c in (name, full_name) if c}

    excluded = {str(x).strip().lower() for x in rules.get("excludedRepos", []) if str(x).strip()}
    if candidates & excluded:
        return False, "explicit_exclude"

    if rules.get("excludePrivate", True) and repo.get("private"):
        return False, "private_excluded"
    if rules.get("excludeForks", True) and repo.get("fork"):
        return False, "fork_excluded"
    if rules.get("excludeArchived", True) and repo.get("archived"):
        return False, "archived_excluded"

    included = {str(x).strip().lower() for x in rules.get("includedRepos", []) if str(x).strip()}
    if candidates & included:
        return True, "explicit_include"

    topic = str(rules.get("inclusionTopic", "portfolio")).strip().lower()
    repo_topics = {str(t).strip().lower() for t in (repo.get("topics") or []) if str(t).strip()}
    if topic and topic in repo_topics:
        return True, "topic_match"

    return False, "not_tagged"


def build_synced_projects_document(
    *,
    username: str,
    existing_doc: dict[str, Any] | None,
    discovered_repos: list[dict[str, Any]],
    rules: dict[str, Any],
    archive_policy: str = "preserve",
    curated_projects: list[dict[str, Any]] | None = None,
) -> tuple[dict[str, Any], dict[str, list[str]]]:
    """
    Merge manual PortFlow curation, existing projects.json, and freshly discovered
    GitHub repositories using stable repo IDs without overwriting customizations.
    """
    discovered_by_id = {repo["id"]: repo for repo in discovered_repos if repo.get("id") is not None}
    excluded_set = {str(x).strip().lower() for x in rules.get("excludedRepos", []) if str(x).strip()}
    curated_by_id = {
        c["id"]: c
        for c in (curated_projects or [])
        if isinstance(c, dict) and c.get("id") is not None
    }

    existing_projects = []
    if isinstance(existing_doc, dict) and isinstance(existing_doc.get("projects"), list):
        existing_projects = [p for p in existing_doc["projects"] if isinstance(p, dict) and p.get("id") is not None]

    # Seed any newly selected curatedProjects not yet in existing_doc while keeping curated order first
    merged_seed: list[dict[str, Any]] = []
    seen_seed_ids: set[Any] = set()
    for curated in sorted((curated_projects or []), key=lambda p: p.get("order", 0)):
        if not isinstance(curated, dict) or curated.get("id") is None:
            continue
        merged_seed.append(curated)
        seen_seed_ids.add(curated["id"])
    for prev in sorted(existing_projects, key=lambda p: p.get("order", 0)):
        if prev["id"] not in seen_seed_ids:
            merged_seed.append(prev)
            seen_seed_ids.add(prev["id"])

    existing_ids = {p["id"] for p in merged_seed}
    next_projects: list[dict[str, Any]] = []
    stats: dict[str, list[str]] = {"added": [], "updated": [], "removed": [], "preserved": []}

    # 1. Update / preserve curated & existing projects without discarding manual edits
    for prev in merged_seed:
        pid = prev["id"]
        fresh = discovered_by_id.get(pid)
        prev_name = str(prev.get("repoName", "")).strip()
        is_explicit_curated = pid in curated_by_id

        if prev_name.lower() in excluded_set or (
            fresh and ({fresh.get("name", "").lower(), fresh.get("full_name", "").lower()} & excluded_set)
        ):
            stats["removed"].append(prev_name or str(pid))
            continue

        if not fresh:
            if archive_policy == "prune" and not is_explicit_curated:
                stats["removed"].append(prev_name or str(pid))
                continue
            preserved = dict(prev)
            preserved["visible"] = prev.get("visible", True)
            next_projects.append(preserved)
            stats["preserved"].append(prev_name or str(pid))
            continue

        eligible, reason = evaluate_repo_eligibility(fresh, rules)
        fresh_name = str(fresh.get("name") or prev_name)
        fresh_url = safe_https_url(fresh.get("html_url")) or safe_https_url(prev.get("htmlUrl"))
        if not fresh_url:
            continue

        fresh_desc = (fresh.get("description") or "").strip() or None
        fresh_lang = (fresh.get("language") or "").strip() or None
        fresh_topics = normalize_tag_list(fresh.get("topics") or [])
        fresh_homepage = safe_https_url(fresh.get("homepage"))
        fresh_updated = (fresh.get("updated_at") or "").strip() or None
        fresh_stars = max(0, int(fresh.get("stargazers_count") or 0))

        prev_desc = (prev.get("description") or "").strip() or None
        was_title_default = prev.get("customTitle", prev_name) == prev_name
        was_desc_default = (prev.get("customDescription") or "").strip() == (prev_desc or "")

        prev_techs = prev.get("technologies")
        if isinstance(prev_techs, list) and prev_techs != normalize_tag_list([prev.get("language"), *(prev.get("topics") or [])]):
            next_techs = normalize_tag_list(prev_techs)
        else:
            next_techs = normalize_tag_list([fresh_lang, *fresh_topics])

        updated_entry = {
            "id": pid,
            "repoName": fresh_name,
            "customTitle": fresh_name if was_title_default else prev.get("customTitle", fresh_name),
            "description": fresh_desc,
            "customDescription": (fresh_desc or "") if was_desc_default else prev.get("customDescription", ""),
            "htmlUrl": fresh_url,
            "homepage": fresh_homepage if prev.get("homepage") in (None, safe_https_url(prev.get("homepage"))) and not prev.get("homepage") else (prev.get("homepage") or fresh_homepage),
            "language": fresh_lang,
            "technologies": next_techs,
            "topics": fresh_topics,
            "thumbnailUrl": safe_https_url(prev.get("thumbnailUrl")),
            "demoVideoUrl": safe_https_url(prev.get("demoVideoUrl")),
            "gifUrl": safe_https_url(prev.get("gifUrl")),
            "mediaType": prev.get("mediaType"),
            "featured": bool(prev.get("featured", False)),
            "visible": bool(prev.get("visible", True)) if (eligible or is_explicit_curated or archive_policy == "preserve") else False,
            "order": int(prev.get("order", len(next_projects))),
            "destinations": prev.get("destinations") or {"portfolio": True, "readme": True},
            "updatedAt": fresh_updated,
            "stargazersCount": fresh_stars,
        }

        if reason == "archived_excluded" and archive_policy == "preserve":
            updated_entry["visible"] = False

        if updated_entry != prev:
            stats["updated"].append(fresh_name)
        else:
            stats["preserved"].append(fresh_name)
        next_projects.append(updated_entry)

    # 2. Add newly discovered eligible repositories not previously in projects.json
    new_eligible: list[dict[str, Any]] = []
    for repo in discovered_repos:
        rid = repo.get("id")
        if rid is None or rid in existing_ids:
            continue
        eligible, _ = evaluate_repo_eligibility(repo, rules)
        if eligible and safe_https_url(repo.get("html_url")):
            new_eligible.append(repo)

    new_eligible.sort(
        key=lambda r: (
            str(r.get("updated_at") or ""),
            str(r.get("name") or "").lower(),
        ),
        reverse=True,
    )

    for repo in new_eligible:
        name = str(repo.get("name", "")).strip()
        desc = (repo.get("description") or "").strip() or None
        lang = (repo.get("language") or "").strip() or None
        topics = normalize_tag_list(repo.get("topics") or [])
        entry = {
            "id": repo["id"],
            "repoName": name,
            "customTitle": name,
            "description": desc,
            "customDescription": desc or "",
            "htmlUrl": safe_https_url(repo.get("html_url")),
            "homepage": safe_https_url(repo.get("homepage")),
            "language": lang,
            "technologies": normalize_tag_list([lang, *topics]),
            "topics": topics,
            "thumbnailUrl": None,
            "demoVideoUrl": None,
            "gifUrl": None,
            "mediaType": None,
            "featured": False,
            "visible": True,
            "order": len(next_projects),
            "destinations": {"portfolio": True, "readme": True},
            "updatedAt": (repo.get("updated_at") or "").strip() or None,
            "stargazersCount": max(0, int(repo.get("stargazers_count") or 0)),
        }
        next_projects.append(entry)
        stats["added"].append(name)

    # Normalize sequential orders cleanly 0..N-1
    for idx, proj in enumerate(next_projects):
        proj["order"] = idx

    doc = {
        "schemaVersion": SCHEMA_VERSION,
        "sourceUsername": username,
        "projectCount": len(next_projects),
        "projects": next_projects,
    }
    return doc, stats


def render_profile_section_markdown(
    projects: list[dict[str, Any]],
    readme_cfg: dict[str, Any],
) -> str:
    """Render GitHub-compatible Markdown matching PortFlow UI layout modes."""
    layout = readme_cfg.get("layout", "compact")
    heading = str(readme_cfg.get("heading", "Featured Projects")).strip() or "Featured Projects"
    max_projects = int(readme_cfg.get("maxProjects", 6))
    show_tech = bool(readme_cfg.get("showTechnologies", True))
    show_demo = bool(readme_cfg.get("showDemoLinks", True))
    show_thumbs = bool(readme_cfg.get("showThumbnails", False))

    visible = [
        p for p in projects
        if p.get("visible", True) is not False
        and (not isinstance(p.get("destinations"), dict) or p["destinations"].get("readme", True) is not False)
        and safe_https_url(p.get("htmlUrl"))
    ]
    visible.sort(key=lambda p: int(p.get("order", 0)))
    if layout == "featured":
        visible.sort(key=lambda p: (not bool(p.get("featured", False)), int(p.get("order", 0))))
    items = visible[:max_projects]

    safe_heading = heading.replace("\r", " ").replace("\n", " ")
    lines = [f"## {safe_heading}", ""]
    if not items:
        lines.append("_No public portfolio projects selected yet._")
        return "\n".join(lines)

    if layout == "table":
        lines.append("| Project | Description | Technologies | Links |")
        lines.append("| --- | --- | --- | --- |")
        for p in items:
            title = str(p.get("customTitle") or p.get("repoName")).replace("|", "\\|")
            url = safe_https_url(p.get("htmlUrl"))
            demo = safe_https_url(p.get("homepage")) if show_demo else None
            desc = (p.get("customDescription") or p.get("description") or "—").replace("\r\n", " ").replace("\n", " ").replace("|", "\\|")
            techs = (
                ", ".join("`" + str(t).replace("|", "\\|") + "`" for t in p.get("technologies", []))
                if show_tech and p.get("technologies")
                else "—"
            )
            links = f"[GitHub]({url})" + (f" · [Live Demo]({demo})" if demo else "")
            lines.append(f"| **[{title}]({url})** | {desc} | {techs} | {links} |")
        return "\n".join(lines)

    if layout == "featured":
        for idx, p in enumerate(items):
            title = str(p.get("customTitle") or p.get("repoName"))
            url = safe_https_url(p.get("htmlUrl"))
            demo = safe_https_url(p.get("homepage")) if show_demo else None
            desc = (p.get("customDescription") or p.get("description") or "").strip()
            thumb = safe_https_url(p.get("gifUrl") or p.get("thumbnailUrl")) if show_thumbs else None
            lines.append(f"### [{title}]({url})")
            if thumb:
                lines.extend(["", f"![{title} preview]({thumb})"])
            if desc:
                lines.extend(["", desc.replace("\r\n", " ").replace("\n", " ")])
            meta = [f"[GitHub Repository]({url})"]
            if demo:
                meta.append(f"[Live Demo]({demo})")
            if show_tech and p.get("technologies"):
                meta.append("Tech: " + ", ".join(f"`{t}`" for t in p["technologies"]))
            lines.extend(["", " · ".join(meta)])
            if idx < len(items) - 1:
                lines.append("")
        return "\n".join(lines)

    for p in items:
        title = str(p.get("customTitle") or p.get("repoName"))
        url = safe_https_url(p.get("htmlUrl"))
        demo = safe_https_url(p.get("homepage")) if show_demo else None
        desc = (p.get("customDescription") or p.get("description") or "").replace("\r\n", " ").replace("\n", " ").strip()
        tech_part = (
            f" ({', '.join(str(t) for t in p.get('technologies', []))})"
            if show_tech and p.get("technologies")
            else ""
        )
        demo_part = f" · [Live Demo]({demo})" if demo else ""
        desc_part = f" — {desc}" if desc else ""
        lines.append(f"- **[{title}]({url})**{desc_part}{tech_part}{demo_part}")
    return "\n".join(lines)


def patch_readme_with_markers(
    existing_readme: str,
    generated_section: str,
    *,
    allow_insert_missing: bool = False,
) -> tuple[str, bool, str]:
    """Replace only content inside PORTFLOW markers while preserving surrounding content & CRLF/LF."""
    eol = "\r\n" if "\r\n" in existing_readme else "\n"
    normalized_section = generated_section.replace("\r\n", "\n").replace("\n", eol)

    starts = [m.start() for m in re.finditer(re.escape(PORTFLOW_MARKER_START), existing_readme)]
    ends = [m.start() for m in re.finditer(re.escape(PORTFLOW_MARKER_END), existing_readme)]

    if not starts and not ends:
        if not allow_insert_missing:
            raise MarkerError(
                "PORTFLOW markers were not found in README.md and allowInsertMarkers is false. Aborting README update."
            )
        sep = "" if not existing_readme or existing_readme.endswith(eol + eol) else (eol if existing_readme.endswith(eol) else eol + eol)
        patched = f"{existing_readme}{sep}{PORTFLOW_MARKER_START}{eol}{normalized_section}{eol}{PORTFLOW_MARKER_END}{eol}"
        return patched, True, "inserted"

    if len(starts) != 1 or len(ends) != 1 or starts[0] >= ends[0]:
        raise MarkerError(
            f"Malformed PORTFLOW markers (start={len(starts)}, end={len(ends)}). Refusing to overwrite README.md."
        )

    prefix = existing_readme[: starts[0] + len(PORTFLOW_MARKER_START)]
    suffix = existing_readme[ends[0] :]
    patched = f"{prefix}{eol}{normalized_section}{eol}{suffix}"
    if patched == existing_readme:
        return existing_readme, False, "no_op"
    return patched, True, "updated"


def run_sync(
    config: dict[str, Any],
    *,
    client: GitHubRestClient,
    apply_writes: bool = False,
) -> dict[str, Any]:
    """Execute end-to-end discovery, merge, and destination updates (dry-run or apply)."""
    validate_config(config)
    if apply_writes and not config.get("explicitOptIn"):
        raise ConfigValidationError(
            "Refusing destination writes: explicitOptIn must be true before running with --apply."
        )

    username = config["githubUsername"].strip()
    rules = config["rules"]
    archive_policy = config.get("archivePolicy", "preserve")
    portfolio_cfg = config["destinations"]["portfolio"]
    readme_cfg = config["destinations"]["readme"]

    # Step 1: Discover complete paginated repository set (aborts on partial failure)
    discovered = client.fetch_all_repositories(username)

    report: dict[str, Any] = {
        "username": username,
        "discoveredCount": len(discovered),
        "dryRun": not apply_writes,
        "portfolio": {"status": "disabled"},
        "readme": {"status": "disabled"},
        "errors": [],
    }

    # Build canonical merged project list against existing portfolio JSON (if enabled)
    existing_doc: dict[str, Any] | None = None
    existing_portfolio_raw: str | None = None
    portfolio_sha: str | None = None

    if portfolio_cfg.get("enabled"):
        exists, raw_text, sha = client.get_file(
            portfolio_cfg["repo"], portfolio_cfg["dataPath"], portfolio_cfg["branch"]
        )
        if exists and raw_text is not None:
            existing_portfolio_raw = raw_text
            portfolio_sha = sha
            try:
                existing_doc = json.loads(raw_text)
            except json.JSONDecodeError as exc:
                raise ConfigValidationError(
                    f"Existing {portfolio_cfg['dataPath']} is malformed JSON: {exc}"
                ) from exc

    merged_doc, stats = build_synced_projects_document(
        username=username,
        existing_doc=existing_doc,
        discovered_repos=discovered,
        rules=rules,
        archive_policy=archive_policy,
        curated_projects=config.get("curatedProjects"),
    )
    next_portfolio_json = json.dumps(merged_doc, indent=2) + "\n"
    report["stats"] = stats
    report["projectCount"] = merged_doc["projectCount"]

    # Step 2: Portfolio destination
    if portfolio_cfg.get("enabled"):
        if existing_portfolio_raw == next_portfolio_json:
            report["portfolio"] = {"status": "no_op", "path": portfolio_cfg["dataPath"]}
        elif not apply_writes:
            report["portfolio"] = {
                "status": "would_update",
                "path": portfolio_cfg["dataPath"],
                "projectCount": merged_doc["projectCount"],
            }
        else:
            try:
                commit_msg = f"chore(portflow): sync {merged_doc['projectCount']} portfolio projects"
                if portfolio_cfg.get("preferPullRequest"):
                    pr_res = client.ensure_pr_branch_and_create_pr(
                        portfolio_cfg["repo"],
                        base_branch=portfolio_cfg["branch"],
                        pr_branch="portflow/sync-projects",
                        path=portfolio_cfg["dataPath"],
                        content_text=next_portfolio_json,
                        commit_message=commit_msg,
                        pr_title="chore(portflow): sync portfolio projects",
                        pr_body="Automated PortFlow update scoped strictly to configured project data.",
                    )
                    report["portfolio"] = {"status": "pr_updated", **pr_res}
                else:
                    client.put_file(
                        portfolio_cfg["repo"],
                        portfolio_cfg["dataPath"],
                        branch=portfolio_cfg["branch"],
                        content_text=next_portfolio_json,
                        message=commit_msg,
                        expected_sha=portfolio_sha,
                    )
                    report["portfolio"] = {"status": "updated", "path": portfolio_cfg["dataPath"]}
            except PortFlowError as exc:
                report["portfolio"] = {"status": "failed", "error": str(exc)}
                report["errors"].append(f"portfolio: {exc}")

    # Step 3: Profile README destination (isolated try/except so partial success is reported accurately)
    if readme_cfg.get("enabled"):
        try:
            exists, readme_text, readme_sha = client.get_file(
                readme_cfg["repo"], "README.md", readme_cfg["branch"]
            )
            if not exists or readme_text is None:
                raise MarkerError(
                    f"Profile README.md not found in {readme_cfg['repo']} ({readme_cfg['branch']})."
                )
            section_md = render_profile_section_markdown(merged_doc["projects"], readme_cfg)
            patched_readme, changed, mode_status = patch_readme_with_markers(
                readme_text,
                section_md,
                allow_insert_missing=bool(readme_cfg.get("allowInsertMarkers", False)),
            )
            if not changed:
                report["readme"] = {"status": "no_op", "path": "README.md"}
            elif not apply_writes:
                report["readme"] = {"status": f"would_{mode_status}", "path": "README.md"}
            else:
                client.put_file(
                    readme_cfg["repo"],
                    "README.md",
                    branch=readme_cfg["branch"],
                    content_text=patched_readme,
                    message="docs(portflow): update profile README projects section",
                    expected_sha=readme_sha,
                )
                report["readme"] = {"status": mode_status, "path": "README.md"}
        except PortFlowError as exc:
            report["readme"] = {"status": "failed", "error": str(exc)}
            report["errors"].append(f"readme: {exc}")

    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="PortFlow portfolio & profile README synchronizer")
    parser.add_argument("--config", default="portflow.config.json", help="Path to portflow.config.json")
    parser.add_argument("--apply", action="store_true", help="Apply destination writes (requires explicitOptIn: true)")
    args = parser.parse_args(argv)

    token = os.environ.get("PORTFLOW_SYNC_TOKEN") or os.environ.get("GITHUB_TOKEN")
    config_path = Path(args.config)
    try:
        config = json.loads(config_path.read_text(encoding="utf-8"))
        client = GitHubRestClient(token=token)
        report = run_sync(config, client=client, apply_writes=args.apply)
        print(redact_secrets(json.dumps(report, indent=2), token))
        return 1 if report["errors"] else 0
    except (OSError, json.JSONDecodeError, PortFlowError) as exc:
        print(f"ERROR: {redact_secrets(str(exc), token)}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
