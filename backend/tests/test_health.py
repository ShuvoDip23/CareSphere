def test_health_returns_ok(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json()["status"] == "ok"


def test_unknown_route_returns_json_404(client):
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert "error" in response.get_json()


def test_cors_allowed_origins(client):
    for origin in ("http://127.0.0.1:5500", "http://localhost:5500", "http://0.0.0.0:5500"):
        res = client.get("/api/health", headers={"Origin": origin})
        assert res.status_code == 200
        assert res.headers.get("Access-Control-Allow-Origin") == origin
        assert res.headers.get("Access-Control-Allow-Credentials") == "true"


def test_cors_disallows_untrusted_origin(client):
    res = client.get("/api/health", headers={"Origin": "http://evil.example.com"})
    assert res.status_code == 200
    assert "Access-Control-Allow-Origin" not in res.headers
