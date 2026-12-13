---
status: accepted
---

# Opaque session cookie instead of a JWT

Participants have no accounts, so each gets a random 256-bit session ID in a `__Host-` cookie (`HttpOnly`, `Secure`, `SameSite=Lax`) that the server maps to the Participant. We chose it over a JWT because it can be revoked instantly, rotated when the Admin role moves, and has no signing key to leak. Real-time connections must check `Origin` to prevent cross-site hijacking.

If the chosen free host cannot share state between instances, we fall back to a short-lived signed token plus a revocation list, and record that in a new ADR.
