# Maestro flows — backlog features (Cápsula, reference look, auto-assign, Círculo)

Device tests for the cases in the backlog test list (C*, R*, A*, E*). They run
against the installed **debug** build on the Pixel 5, with Metro on 8081, and
never log in: the phone must already be signed in.

```bash
.maestro/run.sh                    # read-only flows, ambassador account
ACCOUNT=regular .maestro/run.sh    # read-only flows, non-ambassador account
ALLOW_SPEND=1 .maestro/run.sh      # + flows that spend gems (C4: 10, A5: 5)
ALLOW_WRITES=1 .maestro/run.sh     # + flows that write real data on preview
maestro test .maestro/flows/circle/e06-your-data.yaml -e FIELD=tiktok -e VALUE=x   # manual-only
```

Tags: `any-account` / `ambassador` / `regular` pick the account; `spends-gems`,
`writes-data` and `manual` are excluded unless asked for. Selectors are
`testID`s (`<area>.<element>[.<key>]`), and selected/checked/disabled states are
read from accessibility, so the flows work in any app language.

Not automated (checked by hand): anything needing the camera or a photo pick
(selfie, evidence upload, "Adjunta un look" pick), the clipboard contents, the
share sheet text, push notifications, and subjective checks (does the AI result
follow the palette, the look, the motive).

Gotchas: a USB reconnect drops `adb reverse` (run.sh restores it); the debug
LogBox banner is closed by `subflows/dismiss-logbox.yaml` with a Pixel-5 point.
