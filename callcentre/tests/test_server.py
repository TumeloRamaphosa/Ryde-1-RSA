"""Run: python3 -m unittest discover -s callcentre/tests"""
import json
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server  # noqa: E402


class SignerTest(unittest.TestCase):
    def test_round_trip_and_tamper(self):
        s = server.Signer(b"k" * 32)
        tok = s.sign({"email": "a@b.c", "exp": time.time() + 60})
        self.assertEqual(s.verify(tok)["email"], "a@b.c")
        body, sig = tok.split(".")
        self.assertIsNone(s.verify(body + "x." + sig))
        self.assertIsNone(server.Signer(b"other").verify(tok))
        self.assertIsNone(s.verify(s.sign({"exp": time.time() - 1})))
        self.assertIsNone(s.verify("garbage"))


class GoogleClientTest(unittest.TestCase):
    def write(self, obj):
        f = Path(tempfile.mkdtemp()) / "c.json"
        f.write_text(json.dumps(obj) if not isinstance(obj, str) else obj)
        return f

    def good(self, **over):
        c = {"client_id": "123-abc.apps.googleusercontent.com", "client_secret": "s",
             "auth_uri": "https://accounts.google.com/o/oauth2/auth", "token_uri": "https://oauth2.googleapis.com/token",
             "redirect_uris": ["http://localhost:8790/auth/callback"]}
        c.update(over)
        return {"web": c}

    def test_valid_web_client(self):
        c, probs = server.check_google_client(self.write(self.good()), "http://localhost:8790/auth/callback")
        self.assertEqual(probs, [])
        self.assertEqual(c["kind"], "web")

    def test_problems(self):
        _, p = server.check_google_client(Path("/nope/x.json"))
        self.assertIn("no file", p[0])
        _, p = server.check_google_client(self.write("{not json"))
        self.assertIn("not valid JSON", p[0])
        _, p = server.check_google_client(self.write(self.good(client_id="bad", client_secret="")), "http://x/cb")
        self.assertTrue(any("client_id" in x for x in p))
        self.assertTrue(any("client_secret" in x for x in p))
        self.assertTrue(any("redirect_uris" in x for x in p))
        _, p = server.check_google_client(self.write({"installed": self.good()["web"]}))
        self.assertTrue(any("Desktop" in x for x in p))

    def test_secret_never_in_problems(self):
        _, p = server.check_google_client(self.write(self.good(client_secret="TOPSECRET", client_id="x")))
        self.assertNotIn("TOPSECRET", " ".join(p))


class IdTokenTest(unittest.TestCase):
    def info(self, **over):
        d = {"aud": "cid", "iss": "https://accounts.google.com", "email": "supervisor@example.com",
             "email_verified": "true", "exp": str(int(time.time()) + 60)}
        d.update(over)
        return lambda url: d

    def test_accepts_and_rejects(self):
        self.assertEqual(server.verify_google_id_token("t", "cid", self.info())["aud"], "cid")
        for bad in ({"aud": "other"}, {"iss": "evil"}, {"email_verified": "false"}, {"exp": "1"}):
            with self.assertRaises(ValueError):
                server.verify_google_id_token("t", "cid", self.info(**bad))


class OpenClawParseTest(unittest.TestCase):
    def test_reply_and_error(self):
        ok = 'log line\n{"result":{"meta":{"finalAssistantVisibleText":"Hi there"}}}'
        self.assertEqual(server.parse_openclaw(ok), "Hi there")
        bad = '{"x":{"finalAssistantVisibleText":"Context overflow","error":{"kind":"context_overflow","message":"too big"}}}'
        with self.assertRaisesRegex(RuntimeError, "too big"):
            server.parse_openclaw(bad)


class HttpFlowTest(unittest.TestCase):
    """Caller places a call, agents answer (stubbed), supervisor switches agent and takes over."""

    @classmethod
    def setUpClass(cls):
        cls.prompts = []

        def hermes(prompt, cid):
            cls.prompts.append(prompt)
            return "hermes reply"

        def openclaw(prompt, cid):
            raise RuntimeError("context overflow")

        server.ALLOWED_EMAILS = {"supervisor@example.com"}
        app = server.App(Path(tempfile.mkdtemp()), {"hermes": hermes, "openclaw": openclaw}, dev_login=True)
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), server.make_handler(app))
        cls.base = f"http://127.0.0.1:{cls.srv.server_address[1]}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.app = app

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def req(self, path, body=None, cookie=None):
        r = urllib.request.Request(self.base + path, data=json.dumps(body).encode() if body is not None else None,
                                   headers={"Content-Type": "application/json", **({"Cookie": cookie} if cookie else {})})
        try:
            with urllib.request.urlopen(r) as resp:
                return resp.status, json.loads(resp.read() or b"null")
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"null")

    def supervisor_cookie(self):
        tok = self.app.signer.sign({"email": "supervisor@example.com", "exp": time.time() + 60})
        return f"cc_session={tok}"

    def test_flow(self):
        code, start = self.req("/api/call/start", {"name": "Thabo"})
        self.assertEqual(code, 200)
        cid, token = start["id"], start["token"]

        # wrong token is refused; supervisor API needs sign-in
        self.assertEqual(self.req(f"/api/call/{cid}/say", {"token": "nope", "text": "hi"})[0], 404)
        self.assertEqual(self.req("/api/calls")[0], 401)
        stranger = self.app.signer.sign({"email": "someone@else.com", "exp": time.time() + 60})
        self.assertEqual(self.req("/api/calls", cookie=f"cc_session={stranger}")[0], 401)

        code, r = self.req(f"/api/call/{cid}/say", {"token": token, "text": "I need a ride"})
        self.assertEqual((code, r["reply"], r["agent"]), (200, "hermes reply", "hermes"))
        self.assertIn("I need a ride", self.prompts[-1])
        self.assertIn("Do not create, edit or delete any files", self.prompts[-1])

        ck = self.supervisor_cookie()
        code, lst = self.req("/api/calls", cookie=ck)
        self.assertEqual(lst["calls"][0]["id"], cid)
        code, detail = self.req(f"/api/calls/{cid}", cookie=ck)
        self.assertNotIn("token", detail)

        # OpenClaw fails -> falls back to Hermes and logs why
        self.req(f"/api/calls/{cid}/agent", {"agent": "openclaw"}, ck)
        code, r = self.req(f"/api/call/{cid}/say", {"token": token, "text": "still there?"})
        self.assertEqual(r["agent"], "hermes")
        _, detail = self.req(f"/api/calls/{cid}", cookie=ck)
        self.assertTrue(any("Fell back to hermes" in t["text"] for t in detail["turns"]))

        # supervisor takes over: caller waits, operator reply reaches the caller's poll
        self.req(f"/api/calls/{cid}/mode", {"mode": "human"}, ck)
        n = len(self.prompts)
        _, r = self.req(f"/api/call/{cid}/say", {"token": token, "text": "can I speak to a person"})
        self.assertTrue(r["waiting"])
        self.assertEqual(len(self.prompts), n)
        self.req(f"/api/calls/{cid}/reply", {"text": "Hi Thabo, this is the team"}, ck)
        _, poll = self.req(f"/api/call/{cid}/poll?token={token}&since=0")
        self.assertEqual(poll["mode"], "human")
        self.assertIn("Hi Thabo, this is the team", [t["text"] for t in poll["turns"]])
        self.assertFalse(any(t["who"] == "system" for t in poll["turns"]))

        self.req(f"/api/call/{cid}/end", {"token": token})
        self.assertEqual(self.req(f"/api/call/{cid}/say", {"token": token, "text": "hello?"})[0], 409)

    def test_phone_bridge(self):
        server.BRIDGE_TOKEN = "bt"
        try:
            def breq(path, body, tok="bt"):
                r = urllib.request.Request(self.base + path, data=json.dumps(body).encode(),
                                           headers={"Authorization": "Bearer " + tok})
                try:
                    with urllib.request.urlopen(r) as resp:
                        return resp.status, json.loads(resp.read())
                except urllib.error.HTTPError as e:
                    return e.code, None
            self.assertEqual(breq("/api/bridge/turn", {"call_ref": "CA1", "text": "hi"}, "wrong")[0], 401)
            _, first = breq("/api/bridge/turn", {"call_ref": "CA1", "from": "+2782", "text": ""})
            self.assertIn("Global Markets", first["reply"])
            _, r = breq("/api/bridge/turn", {"call_ref": "CA1", "text": "book a ride"})
            self.assertEqual((r["reply"], r["id"]), ("hermes reply", first["id"]))
            self.assertEqual(self.app.store.get(first["id"])["channel"], "phone")
            breq("/api/bridge/end", {"call_ref": "CA1"})
            self.assertEqual(self.app.store.get(first["id"])["status"], "ended")
        finally:
            server.BRIDGE_TOKEN = ""

    def test_login_without_client_file_explains(self):
        try:
            urllib.request.urlopen(self.base + "/auth/login")
        except urllib.error.HTTPError as e:
            self.assertEqual(e.code, 503)
            self.assertIn(b"not set up", e.read())


if __name__ == "__main__":
    unittest.main()


class BridgeRunnerTest(unittest.TestCase):
    def test_no_default_supervisor(self):
        import importlib, os
        old = os.environ.pop("CALLCENTRE_ALLOWED_EMAILS", None)
        try:
            self.assertEqual(importlib.reload(server).ALLOWED_EMAILS, set())
        finally:
            if old is not None:
                os.environ["CALLCENTRE_ALLOWED_EMAILS"] = old

    def test_bridge_reply_and_errors(self):
        class Resp:
            def __init__(self, body): self.body = body
            def read(self): return self.body
            def __enter__(self): return self
            def __exit__(self, *a): return False
        seen = {}
        def fetch(req, timeout):
            seen["auth"] = req.get_header("Authorization")
            seen["body"] = json.loads(req.data)
            return Resp(json.dumps({"choices": [{"message": {"content": " Hello, Ryde here. "}}]}).encode())
        server.MODEL_BRIDGE_URL, server.MODEL_BRIDGE_KEY = "https://bridge.example/v1", "k-mech"
        self.assertEqual(server.run_bridge("hi", "c1", fetch=fetch), "Hello, Ryde here.")
        self.assertEqual(seen["auth"], "Bearer k-mech")
        self.assertEqual(seen["body"]["model"], server.MODEL_BRIDGE_MODEL)
        server.MODEL_BRIDGE_KEY = ""
        with self.assertRaises(RuntimeError):
            server.run_bridge("hi", "c1", fetch=fetch)
