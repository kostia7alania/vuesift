# Quick wins

[Tracking issue](https://github.com/kostia7alania/vuetweak/issues/8) holds the acceptance checklist. All five items are implemented and passed the integration browser fixture; release status is tracked by the linked GitHub issues.

| Priority | Issue | Owner | Status |
| --- | --- | --- | --- |
| P1 | [#3 Filter keys, paths and values](https://github.com/kostia7alania/vuetweak/issues/3) | State UI | Implemented |
| P1 | [#4 Copy value and path](https://github.com/kostia7alania/vuetweak/issues/4) | State UI | Implemented |
| P2 | [#5 Pin fields for the session](https://github.com/kostia7alania/vuetweak/issues/5) | State UI | Implemented |
| P2 | [#6 Highlight component DOM](https://github.com/kostia7alania/vuetweak/issues/6) | Runtime | Implemented |
| P2 | [#7 Expose selected component for manual Console use](https://github.com/kostia7alania/vuetweak/issues/7) | Runtime | Implemented |

State UI owns the three related features on `codex/state-tools` (gpt-6.2-sol, medium). Runtime owns the two runtime features on `codex/runtime-tools` (gpt-6.2-sol, high). Independent review uses gpt-6.2-astra, high. Git and documentation use gpt-6-luna, low. Integration and browser verification belong to `codex/quick-wins`.

An issue tracks scope and acceptance, a branch holds commits, a worktree isolates checkout files, and a pull request reviews the resulting changes. Keep commits focused and integrate only reviewed work. Preserve existing permissions and persistence boundaries without new dependencies. Manual Console exposure must be explicit, scoped to the selected document and component, and releasable. Never expose state automatically.
