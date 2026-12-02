import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException

from backend.app.api.auth import get_current_user
from backend.app.api.powerbi import get_dataset_feed_user


class AuthenticationTests(unittest.TestCase):
    def test_missing_token_is_rejected(self):
        db = Mock()

        with self.assertRaises(HTTPException) as raised:
            get_current_user(token=None, db=db)

        self.assertEqual(raised.exception.status_code, 401)
        db.query.assert_not_called()

    @patch("backend.app.api.auth.decode_access_token", return_value=None)
    def test_invalid_token_is_rejected_without_demo_fallback(self, _decode):
        db = Mock()

        with self.assertRaises(HTTPException) as raised:
            get_current_user(token="invalid", db=db)

        self.assertEqual(raised.exception.status_code, 401)
        db.query.assert_not_called()

    @patch("backend.app.api.powerbi.decode_access_token")
    def test_dataset_feed_token_is_limited_to_its_dataset(self, decode):
        user = Mock()
        db = Mock()
        db.query.return_value.filter.return_value.first.return_value = user
        decode.return_value = {
            "user_id": 7,
            "scope": "powerbi:dataset:42",
        }

        result = get_dataset_feed_user(
            dataset_id=42,
            access_token="feed-token",
            bearer_token=None,
            db=db,
        )

        self.assertIs(result, user)

        with self.assertRaises(HTTPException) as raised:
            get_dataset_feed_user(
                dataset_id=43,
                access_token="feed-token",
                bearer_token=None,
                db=db,
            )
        self.assertEqual(raised.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
