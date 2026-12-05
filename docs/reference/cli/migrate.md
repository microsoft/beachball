---
tags:
  - cli
category: doc
---

# `migrate`

Checks your beachball config for any updates needed to [upgrade from v2 to v3](../../upgrading-to-v3), and logs them to the console.

```bash
beachball migrate
```

If your config is already compatible with v3, you will see:

```
No config updates are needed for v3.
```

Otherwise, the command will list specific config updates that are needed. The command doesn't attempt to make updates directly due to the variety of locations and file types where the config can be specified.

See the [upgrade guide](../../upgrading-to-v3) for full details of changes, including some that can't be detected by this command.
