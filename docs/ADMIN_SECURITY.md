# Studio security

- Supabase Auth is the identity provider. The authenticated server role check reads `kidquill_private.admin_roles` using the current `auth.uid()`. Browser state only controls presentation; server RLS, write RPCs and owner binding enforce access. Editable user metadata grants nothing.
- The first role is created only by the owner through the [separately approved bootstrap](PHASE_4_1_HOSTED_READINESS.md#exact-approval-package). The migration itself grants no administrator role, and there is no endpoint for self-assignment. Revoke a role by a separately authorized SQL operation on `admin_roles`, not by altering application registrations.
- Studio tables grant authenticated SELECT only, with administrator RLS. Reports explicitly omit the reporter identity column from API grants. Only authenticated students may submit, with a server-side five-per-hour limit and retry-safe report IDs. Studio staff resolve reports through an audited RPC.
- New SECURITY DEFINER entry points have empty search paths, explicit grants, fully qualified references and authentication gates. Students cannot publish, manipulate grading keys, read drafts or other workspaces, or resolve reports. Client acceptance of learning records verifies their owner and stable identity.
- Author/reviewer IDs are private technical identifiers. Audit rows include operation, record identity, version, actor and server time; they omit payloads, secrets and passwords. Deleting an Auth account cascades its evidence and reports and removes its roles; approved content and audit records persist with the actor FK cleared.
- Only React text and the existing code highlighter render editor data. HTTPS reference URLs are validated before linking. No arbitrary scripts or submitted C programs run in the browser backend or production services.

The database trust boundary was tested in isolated PostgreSQL. Browser acceptance used explicitly provisioned local fixture identities, including a student with fabricated admin metadata that the server rejected. None of those identities exists on the hosted project.

The [hosted acceptance continuation](PHASE_5_HOSTED_ACCEPTANCE.md) records the six reviewed functions, signed-in acceptance still awaiting approval, and the distinction between current-role revocation and expiry of a previously issued access token.
