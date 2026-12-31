import json
import unittest

import community


def option(name):
    return {"name": {"raw": name, "html": "<b>ignored</b>"}}


class CommunitySnapshotTests(unittest.TestCase):
    def test_only_public_issue_metadata_is_retained(self):
        url = "https://github.com/ClashLite/Clash-Lite/issues/12"
        row = {"content": {"title": "A request", "html_url": url, "body": "not needed"},
               "creator": {"login": "example"},
               "fields": [{"name": "Status", "value": option("开发中")},
                          {"name": "模块", "value": option("性能")},
                          {"name": "平台", "value": [option("Windows"), option("Linux")]}]}
        self.assertEqual(community.public_item(row), {
            "title": "A request", "url": url, "status": "开发中",
            "module": "性能", "platforms": ["Windows", "Linux"],
        })
        self.assertIsNone(community.public_item(dict(row, archived_at="2026-12-20")))
        for invalid in (None, {}, {"title": "Draft"}, {"title": "Unrelated", "html_url":
                        "https://github.com/Other/Clash-Lite/issues/1"}):
            self.assertIsNone(community.public_item({"content": invalid}))

    def test_missing_fields_stop_the_refresh_but_blank_fields_are_valid(self):
        row = {"content": {"title": "Test", "html_url": "https://github.com/ClashLite/Clash-Lite/issues/4"}}
        with self.assertRaisesRegex(ValueError, "Missing project fields"):
            community.public_item(row)
        row["fields"] = [{"name": key, "value": None} for key in community.FIELDS]
        item = community.public_item(row)
        self.assertEqual((item["status"], item["module"], item["platforms"]), ("", "", []))

    def test_accounts_are_deduplicated_by_id_and_bots_are_excluded(self):
        def fake(path):
            self.assertNotIn("Android", path)
            yield {"type": "Bot", "login": "robot", "id": 9, "contributions": 88}
            yield {"type": "User", "login": "user", "id": 1, "contributions": 3}
            yield {"type": "User", "login": "USER", "id": 1, "contributions": 3}

        users = community.contributor_list(fake)
        self.assertEqual(len(users), 1)
        self.assertEqual(users[0]["repos"], dict.fromkeys(community.REPOS, 3))

    def test_board_field_ids_are_resolved_by_name(self):
        def fake(path, **params):
            if path.endswith("/fields"):
                return [{"name": name, "id": i} for i, name in enumerate(("模块", "平台", "Status"), 1)]
            if path.endswith("/items"):
                self.assertEqual(params, {"fields": "3,1,2"})
                return []
            return [{"type": "User", "login": "user", "id": 42, "contributions": 2}]

        snapshot = community.snapshot(fake)
        self.assertEqual(snapshot["fields"], [3, 1, 2])
        self.assertEqual(snapshot["items"], [])
        with self.assertRaises(KeyError):
            community.snapshot(lambda path: [])

    def test_saved_data_contains_no_bodies_or_email_addresses(self):
        data = json.loads(community.OUTPUT.read_bytes())
        self.assertEqual(len(set(data["fields"])), 3)
        for item in data["items"]:
            self.assertEqual(set(item), {"url", "title", "status", "module", "platforms"})
            self.assertRegex(item["url"], community.ISSUE)
        self.assertTrue(data["contributors"])
        for person in data["contributors"]:
            self.assertEqual(set(person), {"id", "login", "repos"})
            self.assertLessEqual(set(person["repos"]), set(community.REPOS))


if __name__ == "__main__":
    unittest.main()
