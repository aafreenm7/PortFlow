import base64
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import sync_projects as sp


def encode_b64(text: str) -> str:
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def make_repo(
    rid: int,
    name: str,
    *,
    topics: list[str] | None = None,
    description: str | None = None,
    homepage: str | None = None,
    language: str | None = "JavaScript",
    updated_at: str = "2026-12-04T10:00:00Z",
    fork: bool = False,
    archived: bool = False,
    private: bool = False,
) -> dict:
    return {
        "id": rid,
        "name": name,
        "full_name": f"devuser/{name}",
        "description": description,
        "language": language,
        "topics": topics or [],
        "html_url": f"https://github.com/devuser/{name}",
        "homepage": homepage,
        "updated_at": updated_at,
        "stargazers_count": 3,
        "fork": fork,
        "archived": archived,
        "private": private,
    }


def make_config(*, explicit_opt_in: bool = True, allow_insert_markers: bool = False) -> dict:
    return {
        "schemaVersion": "1.0.0",
        "githubUsername": "devuser",
        "explicitOptIn": explicit_opt_in,
        "scheduleCron": "0 */6 * * *",
        "archivePolicy": "preserve",
        "rules": {
            "inclusionTopic": "portfolio",
            "includedRepos": [],
            "excludedRepos": ["devuser/secret-exclude"],
            "excludeForks": True,
            "excludeArchived": True,
            "excludePrivate": True,
        },
        "destinations": {
            "portfolio": {
                "enabled": True,
                "repo": "devuser/portfolio",
                "branch": "main",
                "dataPath": "projects.json",
                "preferPullRequest": False,
            },
            "readme": {
                "enabled": True,
                "repo": "devuser/devuser",
                "branch": "main",
                "layout": "compact",
                "heading": "Featured Projects",
                "maxProjects": 6,
                "showTechnologies": True,
                "showDemoLinks": True,
                "showThumbnails": False,
                "allowInsertMarkers": allow_insert_markers,
            },
        },
    }


class MockGitHubServer:
    def __init__(self, repos_pages: list[list[dict]], files: dict[tuple[str, str], dict]) -> None:
        self.repos_pages = repos_pages
        self.files = dict(files)
        self.puts: list[dict] = []
        self.fail_on: dict[str, sp.HttpResponse] = {}

    def __call__(self, method: str, url: str, headers: dict, body: str | None) -> sp.HttpResponse:
        if url in self.fail_on:
            return self.fail_on[url]

        if method == "GET" and "/users/devuser/repos" in url:
            page = 2 if "page=2" in url else 1
            data = self.repos_pages[page - 1]
            resp_headers: dict[str, str] = {}
            if page < len(self.repos_pages):
                resp_headers["link"] = (
                    '<https://api.github.com/users/devuser/repos?per_page=100&page=2>; rel="next"'
                )
            return sp.HttpResponse(status=200, body=json.dumps(data), headers=resp_headers)

        if method == "GET" and "/contents/" in url:
            repo_slug = url.split("/repos/")[1].split("/contents/")[0]
            path = url.split("/contents/")[1].split("?")[0]
            item = self.files.get((repo_slug, path))
            if not item:
                return sp.HttpResponse(status=404, body='{"message":"Not Found"}', headers={})
            return sp.HttpResponse(
                status=200,
                body=json.dumps({"encoding": "base64", "content": encode_b64(item["text"]), "sha": item["sha"]}),
                headers={},
            )

        if method == "PUT" and "/contents/" in url:
            repo_slug = url.split("/repos/")[1].split("/contents/")[0]
            path = url.split("/contents/")[1].split("?")[0]
            payload = json.loads(body or "{}")
            text = base64.b64decode(payload["content"]).decode("utf-8")
            new_sha = f"sha-{len(self.puts) + 10}"
            self.files[(repo_slug, path)] = {"text": text, "sha": new_sha}
            self.puts.append({"repo": repo_slug, "path": path, "message": payload["message"], "text": text})
            return sp.HttpResponse(status=200, body='{"content":{}}', headers={})

        raise AssertionError(f"Unexpected request {method} {url}")


class SyncProjectsEndToEndTests(unittest.TestCase):
    def test_e2e_three_to_four_projects_and_idempotent_second_run(self) -> None:
        existing_projects = [
            {
                "id": 1,
                "repoName": "proj-one",
                "customTitle": "Custom Project One",
                "description": "One",
                "customDescription": "Custom One Summary",
                "htmlUrl": "https://github.com/devuser/proj-one",
                "homepage": "https://one.example.com",
                "language": "Python",
                "technologies": ["Python", "CustomTag"],
                "topics": ["portfolio"],
                "featured": True,
                "visible": True,
                "order": 0,
                "updatedAt": "2026-12-01T00:00:00Z",
                "stargazersCount": 10,
            },
            {
                "id": 2,
                "repoName": "proj-two",
                "customTitle": "proj-two",
                "description": "Two",
                "customDescription": "Two",
                "htmlUrl": "https://github.com/devuser/proj-two",
                "homepage": None,
                "language": "JavaScript",
                "technologies": ["JavaScript", "portfolio"],
                "topics": ["portfolio"],
                "featured": False,
                "visible": True,
                "order": 1,
                "updatedAt": "2026-12-02T00:00:00Z",
                "stargazersCount": 4,
            },
            {
                "id": 3,
                "repoName": "proj-three",
                "customTitle": "proj-three",
                "description": "Three",
                "customDescription": "Three",
                "htmlUrl": "https://github.com/devuser/proj-three",
                "homepage": None,
                "language": "Go",
                "technologies": ["Go", "portfolio"],
                "topics": ["portfolio"],
                "featured": False,
                "visible": True,
                "order": 2,
                "updatedAt": "2026-12-03T00:00:00Z",
                "stargazersCount": 2,
            },
        ]
        existing_json = json.dumps(
            {
                "schemaVersion": "1.0.0",
                "sourceUsername": "devuser",
                "projectCount": 3,
                "projects": existing_projects,
            },
            indent=2,
        ) + "\n"

        existing_readme = (
            "# Dev User\n\nBio stays intact.\n\n"
            "<!-- PORTFLOW:START -->\nold content\n<!-- PORTFLOW:END -->\n\n"
            "## Footer Stats\nKept intact.\n"
        )

        # Page 1 + Page 2 pagination including 4th repo BorrowBox newly tagged 'portfolio',
        # plus untagged/forked/archived/excluded repos that must NOT be published.
        page1 = [
            make_repo(1, "proj-one", topics=["portfolio"], description="One", language="Python", homepage="https://one.example.com"),
            make_repo(2, "proj-two", topics=["portfolio"], description="Two updated desc", language="JavaScript"),
            make_repo(99, "secret-exclude", topics=["portfolio"], description="Excluded even with topic"),
        ]
        page2 = [
            make_repo(3, "proj-three", topics=["portfolio"], description="Three", language="Go"),
            make_repo(4, "BorrowBox", topics=["portfolio"], description="Community lending", homepage="https://borrowbox.example.com"),
            make_repo(5, "random-fork", topics=["portfolio"], fork=True),
            make_repo(6, "old-archive", topics=["portfolio"], archived=True),
            make_repo(7, "notes", topics=[]),
        ]

        server = MockGitHubServer(
            [page1, page2],
            {
                ("devuser/portfolio", "projects.json"): {"text": existing_json, "sha": "sha-p"},
                ("devuser/devuser", "README.md"): {"text": existing_readme, "sha": "sha-r"},
            },
        )
        client = sp.GitHubRestClient(token="ghp_testtoken1234567890", transport=server, sleep_fn=lambda _: None)

        first_report = sp.run_sync(make_config(), client=client, apply_writes=True)
        self.assertEqual(first_report["projectCount"], 4)
        self.assertEqual(first_report["portfolio"]["status"], "updated")
        self.assertEqual(first_report["readme"]["status"], "updated")
        self.assertEqual(len(server.puts), 2)

        updated_doc = json.loads(server.files[("devuser/portfolio", "projects.json")]["text"])
        names = [p["repoName"] for p in updated_doc["projects"]]
        self.assertEqual(names, ["proj-one", "proj-two", "proj-three", "BorrowBox"])
        # Manual overrides preserved on proj-one
        self.assertEqual(updated_doc["projects"][0]["customTitle"], "Custom Project One")
        self.assertEqual(updated_doc["projects"][0]["technologies"], ["Python", "CustomTag"])
        # Auto description updated on uncustomized proj-two
        self.assertEqual(updated_doc["projects"][1]["customDescription"], "Two updated desc")
        # BorrowBox link verified
        self.assertEqual(updated_doc["projects"][3]["htmlUrl"], "https://github.com/devuser/BorrowBox")

        updated_readme = server.files[("devuser/devuser", "README.md")]["text"]
        self.assertIn("Bio stays intact.", updated_readme)
        self.assertIn("## Footer Stats\nKept intact.", updated_readme)
        self.assertIn("BorrowBox", updated_readme)
        self.assertNotIn("secret-exclude", updated_readme)

        # Second run with identical data must make ZERO commits (no_op)
        second_report = sp.run_sync(make_config(), client=client, apply_writes=True)
        self.assertEqual(second_report["portfolio"]["status"], "no_op")
        self.assertEqual(second_report["readme"]["status"], "no_op")
        self.assertEqual(len(server.puts), 2)

    def test_rename_preserves_customizations_without_duplicates(self) -> None:
        existing_json = json.dumps(
            {
                "schemaVersion": "1.0.0",
                "sourceUsername": "devuser",
                "projectCount": 1,
                "projects": [
                    {
                        "id": 42,
                        "repoName": "old-name",
                        "customTitle": "Handcrafted Title",
                        "description": "Old desc",
                        "customDescription": "Handcrafted description",
                        "htmlUrl": "https://github.com/devuser/old-name",
                        "homepage": None,
                        "language": "Python",
                        "technologies": ["Python"],
                        "topics": ["portfolio"],
                        "featured": True,
                        "visible": True,
                        "order": 0,
                    }
                ],
            }
        )
        renamed_repo = make_repo(42, "new-name", topics=["portfolio"], description="New desc", language="Python")
        server = MockGitHubServer([[renamed_repo]], {("devuser/portfolio", "projects.json"): {"text": existing_json, "sha": "s1"}})
        cfg = make_config()
        cfg["destinations"]["readme"]["enabled"] = False
        client = sp.GitHubRestClient(transport=server, sleep_fn=lambda _: None)

        rep = sp.run_sync(cfg, client=client, apply_writes=True)
        self.assertEqual(rep["projectCount"], 1)
        doc = json.loads(server.files[("devuser/portfolio", "projects.json")]["text"])
        self.assertEqual(doc["projects"][0]["repoName"], "new-name")
        self.assertEqual(doc["projects"][0]["htmlUrl"], "https://github.com/devuser/new-name")
        self.assertEqual(doc["projects"][0]["customTitle"], "Handcrafted Title")
        self.assertEqual(doc["projects"][0]["customDescription"], "Handcrafted description")

    def test_explicit_exclusion_overrides_explicit_inclusion_and_topic(self) -> None:
        rules = {
            "inclusionTopic": "portfolio",
            "includedRepos": ["devuser/conflict-repo"],
            "excludedRepos": ["conflict-repo"],
            "excludeForks": True,
            "excludeArchived": True,
            "excludePrivate": True,
        }
        eligible, reason = sp.evaluate_repo_eligibility(make_repo(10, "conflict-repo", topics=["portfolio"]), rules)
        self.assertFalse(eligible)
        self.assertEqual(reason, "explicit_exclude")

    def test_missing_and_malformed_markers_and_partial_failure_isolation(self) -> None:
        server = MockGitHubServer(
            [[make_repo(1, "proj-one", topics=["portfolio"])]],
            {("devuser/devuser", "README.md"): {"text": "<!-- PORTFLOW:START --> broken", "sha": "sr"}},
        )
        client = sp.GitHubRestClient(token="ghp_secretvalue", transport=server, sleep_fn=lambda _: None)
        report = sp.run_sync(make_config(), client=client, apply_writes=True)
        # Portfolio updated cleanly even though README failed closed due to malformed markers
        self.assertEqual(report["portfolio"]["status"], "updated")
        self.assertEqual(report["readme"]["status"], "failed")
        self.assertIn("Malformed", report["readme"]["error"])
        # Unapproved missing markers fail safely too
        server.files[("devuser/devuser", "README.md")] = {"text": "# Clean README without markers\n", "sha": "sr2"}
        report_missing = sp.run_sync(make_config(allow_insert_markers=False), client=client, apply_writes=True)
        self.assertEqual(report_missing["readme"]["status"], "failed")
        self.assertEqual(server.files[("devuser/devuser", "README.md")]["text"], "# Clean README without markers\n")

    def test_api_failures_and_token_redaction(self) -> None:
        secret = "ghp_superSecretToken999999"
        server = MockGitHubServer([[]], {})
        server.fail_on["https://api.github.com/users/devuser/repos?per_page=100&sort=updated&type=owner"] = sp.HttpResponse(
            status=401, body=f'{{"message":"Bad credentials for {secret}"}}', headers={}
        )
        client = sp.GitHubRestClient(token=secret, transport=server, sleep_fn=lambda _: None)
        with self.assertRaises(sp.GitHubApiSyncError) as ctx:
            sp.run_sync(make_config(), client=client, apply_writes=False)
        self.assertEqual(ctx.exception.status, 401)
        self.assertNotIn(secret, str(ctx.exception))

        # Rate limit check
        server.fail_on["https://api.github.com/users/devuser/repos?per_page=100&sort=updated&type=owner"] = sp.HttpResponse(
            status=429,
            body='{"message":"API rate limit exceeded"}',
            headers={"x-ratelimit-remaining": "0", "x-ratelimit-reset": "1796400000"},
        )
        with self.assertRaises(sp.GitHubApiSyncError) as rl_ctx:
            sp.run_sync(make_config(), client=client, apply_writes=False)
        self.assertEqual(rl_ctx.exception.kind, "rate_limit")
        self.assertIn("UTC", str(rl_ctx.exception))

    def test_opt_in_and_invalid_config_rejections(self) -> None:
        cfg = make_config(explicit_opt_in=False)
        server = MockGitHubServer([[]], {})
        client = sp.GitHubRestClient(transport=server, sleep_fn=lambda _: None)
        with self.assertRaises(sp.ConfigValidationError):
            sp.run_sync(cfg, client=client, apply_writes=True)

        bad_cfg = make_config()
        bad_cfg["destinations"]["portfolio"]["dataPath"] = "../escape.json"
        with self.assertRaises(sp.ConfigValidationError):
            sp.validate_config(bad_cfg)

    def test_partial_pagination_and_network_failures_abort_before_writes(self) -> None:
        page1 = [make_repo(1, "proj-one", topics=["portfolio"])]
        page2 = [make_repo(2, "proj-two", topics=["portfolio"])]
        server = MockGitHubServer(
            [page1, page2],
            {("devuser/portfolio", "projects.json"): {"text": '{"schemaVersion":"1.0.0","projectCount":1,"projects":[]}', "sha": "s1"}},
        )
        server.fail_on["https://api.github.com/users/devuser/repos?per_page=100&page=2"] = sp.HttpResponse(
            status=503, body='{"message":"Service Unavailable"}', headers={}
        )
        client = sp.GitHubRestClient(transport=server, max_retries=0, sleep_fn=lambda _: None)
        with self.assertRaises(sp.GitHubApiSyncError):
            sp.run_sync(make_config(), client=client, apply_writes=True)
        # Zero destination puts occurred when page 2 failed!
        self.assertEqual(len(server.puts), 0)

        def failing_transport(method: str, url: str, headers: dict, body: str | None) -> sp.HttpResponse:
            raise sp.GitHubApiSyncError("Network unreachable", kind="network")

        net_client = sp.GitHubRestClient(transport=failing_transport, max_retries=0, sleep_fn=lambda _: None)
        with self.assertRaises(sp.GitHubApiSyncError) as net_err:
            sp.run_sync(make_config(), client=net_client, apply_writes=False)
        self.assertEqual(net_err.exception.kind, "network")

    def test_missing_optional_metadata_normalizes_cleanly(self) -> None:
        minimal = make_repo(100, "minimal-repo", topics=["portfolio"], description=None, homepage=None, language=None)
        server = MockGitHubServer([[minimal]], {})
        cfg = make_config()
        cfg["destinations"]["readme"]["enabled"] = False
        client = sp.GitHubRestClient(transport=server, sleep_fn=lambda _: None)
        rep = sp.run_sync(cfg, client=client, apply_writes=True)
        self.assertEqual(rep["projectCount"], 1)
        doc = json.loads(server.files[("devuser/portfolio", "projects.json")]["text"])
        self.assertIsNone(doc["projects"][0]["homepage"])
        self.assertEqual(doc["projects"][0]["customDescription"], "")

    def test_manual_curated_projects_in_config_survive_auto_topic_sync(self) -> None:
        cfg = make_config()
        cfg["curatedProjects"] = [
            {
                "id": 77,
                "repoName": "untagged-manual-repo",
                "customTitle": "Handcrafted Portfolio Entry",
                "customDescription": "Curated description kept intact",
                "htmlUrl": "https://github.com/devuser/untagged-manual-repo",
                "homepage": "https://manual.example.com",
                "language": "Python",
                "technologies": ["Python", "FastAPI"],
                "featured": True,
                "visible": True,
                "order": 0,
                "destinations": {"portfolio": True, "readme": False},
            }
        ]
        server = MockGitHubServer(
            [[
                make_repo(77, "untagged-manual-repo", topics=[], description="Plain GH description"),
                make_repo(88, "BorrowBox", topics=["portfolio"], description="Tagged automatically"),
            ]],
            {("devuser/devuser", "README.md"): {"text": "<!-- PORTFLOW:START -->\n<!-- PORTFLOW:END -->\n", "sha": "s1"}},
        )
        client = sp.GitHubRestClient(transport=server, sleep_fn=lambda _: None)
        rep = sp.run_sync(cfg, client=client, apply_writes=True)
        self.assertEqual(rep["projectCount"], 2)
        doc = json.loads(server.files[("devuser/portfolio", "projects.json")]["text"])
        self.assertEqual(doc["projects"][0]["customTitle"], "Handcrafted Portfolio Entry")
        self.assertEqual(doc["projects"][0]["customDescription"], "Curated description kept intact")
        self.assertEqual(doc["projects"][1]["repoName"], "BorrowBox")
        # readme destination disabled on repo 77 so only BorrowBox appears in README
        readme_out = server.files[("devuser/devuser", "README.md")]["text"]
        self.assertNotIn("Handcrafted Portfolio Entry", readme_out)
        self.assertIn("BorrowBox", readme_out)


if __name__ == "__main__":
    unittest.main()
