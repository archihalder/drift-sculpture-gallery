# Agent instructions

## Writing

Before you write or edit docs, code comments, UI copy, tests, commit messages, or any other prose in this project, read `.agents/skills/unslop/SKILL.md` and follow it. Load the `unslop` skill by name if your agent supports skills. The skill lists the AI writing patterns to remove and asks you to write plainly, with specific detail and a human voice.

Apply the skill to new text and to text you change. Leave unrelated copy alone.

## Checks

Run `npm test` after changes to calibration, camera depth, or adaptive resolution. Run `npm run build` before you finish a change that affects the app.
