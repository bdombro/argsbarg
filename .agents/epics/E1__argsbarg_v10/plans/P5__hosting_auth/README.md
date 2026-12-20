# P5: Hosting and authentication

[E1 roadmap](../../README.md) · Design review · [Outcomes](design/README.md)

Extend [P2's basic Streamable HTTP path](../P2__tasks/design/D1_task_lifecycle.md#R4) to hosted apps. P2 owns ordinary managed HTTP; this plan owns broader hosting, adapters and authentication. Test against a controlled peer and local issuer independently of P4.

1. Exercise managed HTTP and application-owned host adapters with and without optional policy.
2. Verify authentication and request middleware in isolation, then combine them with P4's client.
3. Document minimal and hosted deployments, plus admission differences from v9. Record S15, S17–S18 and CL12–CL14 against [the shared test matrix](../../../../plans/argsbarg-v10/capability-tests.md#auth-adapters-and-skills).
