# Design system

[Technical blueprint](../SPEC.md) · [Execution lifecycle](execution-lifecycle.md)

Use the Forest & Sand direction from the interactive prototype for the playground and console. PR #1 demonstrates layouts, accent comparisons and scripted interactions. The following describes the selected product direction and the checks for its implementation.

| Brand color | Role |
| --- | --- |
| Forest Green `#1F3D2B` | Main background, primary text on cards and control outlines. |
| Sand Beige `#E8DCC4` | Floating card surfaces and text on dark backgrounds. |
| Apricot `#FFA783` | Active controls, selected items and focus accents against green. Use green text on apricot controls. |

Use these three brand colors across the two surfaces. The ivory voice orb is a neutral illustration within the dark stage. Pair status color with a label and, where helpful, an icon. Verify contrast on each actual foreground and background combination, including focus against card surfaces. Use a clearly legible sans serif with a tested Devanagari fallback and allow for longer labels.

## Voice playground

- Center the ivory orb above the text composer, mic control and upload action. Give listening, processing, speaking and disconnected states explicit labels. Treat the orb and waveform as decorative unless they convey information unavailable elsewhere.
- Float cards for current work, saved progress and the next action. Give reconnect, failure and approval states one clear action each. On small screens, stack the next action and progress before auxiliary details. Keep mic and text controls reachable while the keyboard is open.
- Show when the mic is active, provide mute and playback stop controls, and offer clear Hindi and English settings. Display transcripts and meaningful progress milestones. Avoid announcing each transient token or animation frame.
- Show draft recipients, body and attachment names before the email approval decision. Indicate waiting, approved, denied, expired or outcome uncertain with text. Add a session setting for temporary memory and an accessible way to inspect or delete saved memory.

## Developer console

Use a compact layout with a run list, filters and a selected run timeline. Show durable checkpoints, attempts, elapsed times and error categories next to their events. Show the recorded revision and reuse source. Trace replay, evaluation comparisons and failure lab controls should clearly identify fixture and live runs. Expose fault controls only in test environments.

## UI acceptance checks

Check both surfaces at 320 px and desktop widths. Confirm keyboard access, visible focus, readable text, sensible screen-reader announcements, usable touch targets and reduced-motion behavior. Tab to an approval, inspect its payload and decline it. Interrupt speech without touching the screen and confirm the displayed state matches playback. Disconnect and reconnect and verify the progress card agrees with the durable run. Test the same actions in Hindi and English with fixtures before spending provider credits.
