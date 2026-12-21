# Add a temporary, safe one-off Doctor provisioning script at server/scripts/create-doctor.js, reusing the existing User model, MongoDB configuration and bcrypt model hook; read credentials from environment, reject missing/duplicate values, never print the password, close MongoDB, and document exact PowerShell invocation without running it or creating an account.

Plan: `6b28c5ee1b66acaa64cfcb07`
Repositories: harshada-ingale/ClinicQueue

## Tasks

- [x] Adding the manual Doctor provisioning script

---

Written by code0 when the plan was approved. The plan itself lives outside this
repository — see `~/.code0/plans/` — because a plan can span repositories and is
not a source file. This note is the thread back to it.
